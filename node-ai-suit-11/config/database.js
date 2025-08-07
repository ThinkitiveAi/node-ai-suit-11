const mongoose = require('mongoose');
const { Sequelize } = require('sequelize');
const { logger } = require('../utils/logger');

let mongoConnection = null;
let sequelize = null;

const connectDatabase = async () => {
  const dbType = process.env.DB_TYPE || 'mongodb';
  
  try {
    if (dbType === 'mongodb') {
      await connectMongoDB();
    } else {
      await connectRelationalDB();
    }
  } catch (error) {
    logger.error('Database connection failed:', error);
    throw error;
  }
};

const connectMongoDB = async () => {
  const mongoUri = `mongodb://${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`;
  
  const options = {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  };

  mongoConnection = await mongoose.connect(mongoUri, options);
  logger.info('MongoDB connected successfully');
};

const connectRelationalDB = async () => {
  const dialect = process.env.DB_TYPE;
  const host = process.env.DB_HOST;
  const port = process.env.DB_PORT;
  const database = process.env.DB_NAME;
  const username = process.env.DB_USERNAME;
  const password = process.env.DB_PASSWORD;

  logger.info('Connecting to relational database', {
    dialect,
    host,
    port,
    database,
    username
  });

  sequelize = new Sequelize(database, username, password, {
    host,
    port,
    dialect,
    logging: (msg) => logger.debug(msg),
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000
    },
    define: {
      timestamps: true,
      underscored: true
    }
  });

  await sequelize.authenticate();
  logger.info(`${dialect.toUpperCase()} connected successfully`);
  
  // Auto-sync tables for development and test environments
  if (process.env.NODE_ENV !== 'production') {
    logger.info('Auto-syncing database tables...');
    try {
      await sequelize.sync({ force: false, alter: true });
      logger.info('Database tables synced successfully');
    } catch (syncError) {
      logger.error('Error syncing database tables:', syncError);
      // Try to create tables individually if sync fails
      await createTablesIndividually();
    }
  }
};

const createTablesIndividually = async () => {
  try {
    logger.info('Attempting to create tables individually...');
    
    // Create providers table manually
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS providers (
        id VARCHAR(36) PRIMARY KEY,
        first_name VARCHAR(50) NOT NULL,
        last_name VARCHAR(50) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        phone_number VARCHAR(20) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        specialization VARCHAR(100) NOT NULL,
        license_number VARCHAR(50) NOT NULL UNIQUE,
        years_of_experience INT,
        clinic_street VARCHAR(200) NOT NULL,
        clinic_city VARCHAR(100) NOT NULL,
        clinic_state VARCHAR(50) NOT NULL,
        clinic_zip VARCHAR(10) NOT NULL,
        verification_status ENUM('pending', 'verified', 'rejected') DEFAULT 'pending',
        license_document_url TEXT,
        is_active BOOLEAN DEFAULT true,
        last_login TIMESTAMP NULL,
        failed_login_attempts INT DEFAULT 0,
        locked_until TIMESTAMP NULL,
        login_count INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_email (email),
        INDEX idx_phone (phone_number),
        INDEX idx_license (license_number),
        INDEX idx_status (verification_status),
        INDEX idx_active (is_active),
        INDEX idx_locked_until (locked_until)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    
    // Create patients table manually
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS patients (
        id VARCHAR(36) PRIMARY KEY,
        first_name VARCHAR(50) NOT NULL,
        last_name VARCHAR(50) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        phone_number VARCHAR(20) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        date_of_birth DATE NOT NULL,
        gender ENUM('male', 'female', 'other', 'prefer_not_to_say') NOT NULL,
        blood_type ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown') DEFAULT 'unknown',
        emergency_contact_name VARCHAR(100) NOT NULL,
        emergency_contact_relationship VARCHAR(50) NOT NULL,
        emergency_contact_phone VARCHAR(20) NOT NULL,
        address_street VARCHAR(200) NOT NULL,
        address_city VARCHAR(100) NOT NULL,
        address_state VARCHAR(50) NOT NULL,
        address_zip VARCHAR(10) NOT NULL,
        allergies TEXT,
        medical_conditions TEXT,
        medications TEXT,
        insurance_provider VARCHAR(100),
        insurance_policy_number VARCHAR(50),
        insurance_group_number VARCHAR(50),
        verification_status ENUM('pending', 'verified', 'rejected') DEFAULT 'pending',
        is_active BOOLEAN DEFAULT true,
        last_login TIMESTAMP NULL,
        failed_login_attempts INT DEFAULT 0,
        locked_until TIMESTAMP NULL,
        login_count INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_email (email),
        INDEX idx_phone (phone_number),
        INDEX idx_status (verification_status),
        INDEX idx_active (is_active),
        INDEX idx_locked_until (locked_until),
        INDEX idx_date_of_birth (date_of_birth),
        INDEX idx_gender (gender),
        INDEX idx_blood_type (blood_type)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    
    // Create refresh_tokens table manually (updated to support both providers and patients)
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS refresh_tokens (
        id VARCHAR(36) PRIMARY KEY,
        provider_id VARCHAR(36),
        patient_id VARCHAR(36),
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TIMESTAMP NOT NULL,
        is_revoked BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        last_used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        user_agent VARCHAR(500),
        ip_address VARCHAR(45),
        FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE ON UPDATE CASCADE,
        FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE ON UPDATE CASCADE,
        INDEX idx_provider_id (provider_id),
        INDEX idx_patient_id (patient_id),
        INDEX idx_token_hash (token_hash),
        INDEX idx_is_revoked (is_revoked),
        INDEX idx_expires_at (expires_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    
    logger.info('Providers, patients and refresh_tokens tables created successfully');
  } catch (error) {
    logger.error('Error creating tables individually:', error);
    throw error;
  }
};

const getDatabaseConnection = () => {
  const dbType = process.env.DB_TYPE || 'mongodb';
  
  if (dbType === 'mongodb') {
    return mongoConnection;
  } else {
    return sequelize;
  }
};

const closeDatabaseConnection = async () => {
  const dbType = process.env.DB_TYPE || 'mongodb';
  
  try {
    if (dbType === 'mongodb' && mongoConnection) {
      await mongoose.connection.close();
      logger.info('MongoDB connection closed');
    } else if (sequelize) {
      await sequelize.close();
      logger.info('Relational database connection closed');
    }
  } catch (error) {
    logger.error('Error closing database connection:', error);
  }
};

module.exports = {
  connectDatabase,
  getDatabaseConnection,
  closeDatabaseConnection,
  sequelize: () => sequelize,
  mongoose: () => mongoose
}; 