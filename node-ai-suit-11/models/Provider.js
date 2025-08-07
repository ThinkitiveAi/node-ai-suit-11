const mongoose = require('mongoose');
const { DataTypes } = require('sequelize');
const { v4: uuidv4 } = require('uuid');

// MongoDB Schema (Mongoose)
const providerMongoSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: uuidv4
  },
  first_name: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    minlength: [2, 'First name must be at least 2 characters long'],
    maxlength: [50, 'First name cannot exceed 50 characters']
  },
  last_name: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    minlength: [2, 'Last name must be at least 2 characters long'],
    maxlength: [50, 'Last name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      'Please provide a valid email address'
    ]
  },
  phone_number: {
    type: String,
    required: [true, 'Phone number is required'],
    unique: true,
    trim: true,
    match: [
      /^\+?[1-9]\d{1,14}$/,
      'Please provide a valid international phone number'
    ]
  },
  password_hash: {
    type: String,
    required: [true, 'Password hash is required']
  },
  specialization: {
    type: String,
    required: [true, 'Specialization is required'],
    trim: true,
    minlength: [3, 'Specialization must be at least 3 characters long'],
    maxlength: [100, 'Specialization cannot exceed 100 characters']
  },
  license_number: {
    type: String,
    required: [true, 'License number is required'],
    unique: true,
    trim: true,
    match: [
      /^[A-Za-z0-9]+$/,
      'License number must contain only alphanumeric characters'
    ]
  },
  years_of_experience: {
    type: Number,
    min: [0, 'Years of experience cannot be negative'],
    max: [50, 'Years of experience cannot exceed 50']
  },
  clinic_address: {
    street: {
      type: String,
      required: [true, 'Street address is required'],
      trim: true,
      maxlength: [200, 'Street address cannot exceed 200 characters']
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      maxlength: [100, 'City name cannot exceed 100 characters']
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true,
      maxlength: [50, 'State name cannot exceed 50 characters']
    },
    zip: {
      type: String,
      required: [true, 'ZIP code is required'],
      trim: true,
      match: [
        /^\d{5}(-\d{4})?$/,
        'Please provide a valid ZIP code'
      ]
    }
  },
  verification_status: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'pending'
  },
  license_document_url: {
    type: String,
    trim: true
  },
  is_active: {
    type: Boolean,
    default: true
  },
  // Login tracking fields
  last_login: {
    type: Date,
    default: null
  },
  failed_login_attempts: {
    type: Number,
    default: 0,
    min: [0, 'Failed login attempts cannot be negative']
  },
  locked_until: {
    type: Date,
    default: null
  },
  login_count: {
    type: Number,
    default: 0,
    min: [0, 'Login count cannot be negative']
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full name
providerMongoSchema.virtual('full_name').get(function() {
  return `${this.first_name} ${this.last_name}`;
});

// Virtual to check if account is locked
providerMongoSchema.virtual('is_locked').get(function() {
  return this.locked_until && this.locked_until > new Date();
});

// Indexes for better query performance
providerMongoSchema.index({ email: 1 });
providerMongoSchema.index({ phone_number: 1 });
providerMongoSchema.index({ license_number: 1 });
providerMongoSchema.index({ verification_status: 1 });
providerMongoSchema.index({ is_active: 1 });
providerMongoSchema.index({ locked_until: 1 });

// Pre-save middleware to sanitize data
providerMongoSchema.pre('save', function(next) {
  // Trim string fields
  if (this.first_name) this.first_name = this.first_name.trim();
  if (this.last_name) this.last_name = this.last_name.trim();
  if (this.email) this.email = this.email.toLowerCase().trim();
  if (this.phone_number) this.phone_number = this.phone_number.trim();
  if (this.specialization) this.specialization = this.specialization.trim();
  if (this.license_number) this.license_number = this.license_number.trim();
  
  // Sanitize address fields
  if (this.clinic_address) {
    if (this.clinic_address.street) this.clinic_address.street = this.clinic_address.street.trim();
    if (this.clinic_address.city) this.clinic_address.city = this.clinic_address.city.trim();
    if (this.clinic_address.state) this.clinic_address.state = this.clinic_address.state.trim();
    if (this.clinic_address.zip) this.clinic_address.zip = this.clinic_address.zip.trim();
  }
  
  next();
});

// Instance methods for login tracking
providerMongoSchema.methods.recordSuccessfulLogin = function() {
  this.last_login = new Date();
  this.failed_login_attempts = 0;
  this.locked_until = null;
  this.login_count += 1;
  return this.save();
};

providerMongoSchema.methods.recordFailedLogin = function() {
  this.failed_login_attempts += 1;
  
  // Lock account after 5 failed attempts for 30 minutes
  if (this.failed_login_attempts >= 5) {
    this.locked_until = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
  }
  
  return this.save();
};

providerMongoSchema.methods.resetFailedAttempts = function() {
  this.failed_login_attempts = 0;
  this.locked_until = null;
  return this.save();
};

providerMongoSchema.methods.isAccountLocked = function() {
  return this.locked_until && this.locked_until > new Date();
};

// Sequelize Model (for MySQL/PostgreSQL) - will be initialized dynamically
let ProviderSequelize = null;

// Function to initialize Sequelize model
const initializeSequelizeModel = (sequelize) => {
  if (!sequelize || typeof sequelize.define !== 'function') {
    return null;
  }

  if (ProviderSequelize) {
    return ProviderSequelize; // Already initialized
  }

  ProviderSequelize = sequelize.define('Provider', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    first_name: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: {
        len: [2, 50],
        notEmpty: true
      }
    },
    last_name: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: {
        len: [2, 50],
        notEmpty: true
      }
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true,
        notEmpty: true
      }
    },
    phone_number: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        notEmpty: true
      }
    },
    password_hash: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    specialization: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        len: [3, 100],
        notEmpty: true
      }
    },
    license_number: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        notEmpty: true
      }
    },
    years_of_experience: {
      type: DataTypes.INTEGER,
      validate: {
        min: 0,
        max: 50
      }
    },
    clinic_street: {
      type: DataTypes.STRING(200),
      allowNull: false,
      validate: {
        len: [1, 200],
        notEmpty: true
      }
    },
    clinic_city: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        len: [1, 100],
        notEmpty: true
      }
    },
    clinic_state: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: {
        len: [1, 50],
        notEmpty: true
      }
    },
    clinic_zip: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: true
      }
    },
    verification_status: {
      type: DataTypes.ENUM('pending', 'verified', 'rejected'),
      defaultValue: 'pending'
    },
    license_document_url: {
      type: DataTypes.TEXT
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    },
    // Login tracking fields
    last_login: {
      type: DataTypes.DATE,
      allowNull: true
    },
    failed_login_attempts: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      validate: {
        min: 0
      }
    },
    locked_until: {
      type: DataTypes.DATE,
      allowNull: true
    },
    login_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      validate: {
        min: 0
      }
    }
  }, {
    tableName: 'providers',
    timestamps: true,
    hooks: {
      beforeCreate: (provider) => {
        // Sanitize data before creation
        if (provider.first_name) provider.first_name = provider.first_name.trim();
        if (provider.last_name) provider.last_name = provider.last_name.trim();
        if (provider.email) provider.email = provider.email.toLowerCase().trim();
        if (provider.phone_number) provider.phone_number = provider.phone_number.trim();
        if (provider.specialization) provider.specialization = provider.specialization.trim();
        if (provider.license_number) provider.license_number = provider.license_number.trim();
        if (provider.clinic_street) provider.clinic_street = provider.clinic_street.trim();
        if (provider.clinic_city) provider.clinic_city = provider.clinic_city.trim();
        if (provider.clinic_state) provider.clinic_state = provider.clinic_state.trim();
        if (provider.clinic_zip) provider.clinic_zip = provider.clinic_zip.trim();
      },
      beforeUpdate: (provider) => {
        // Sanitize data before update
        if (provider.first_name) provider.first_name = provider.first_name.trim();
        if (provider.last_name) provider.last_name = provider.last_name.trim();
        if (provider.email) provider.email = provider.email.toLowerCase().trim();
        if (provider.phone_number) provider.phone_number = provider.phone_number.trim();
        if (provider.specialization) provider.specialization = provider.specialization.trim();
        if (provider.license_number) provider.license_number = provider.license_number.trim();
        if (provider.clinic_street) provider.clinic_street = provider.clinic_street.trim();
        if (provider.clinic_city) provider.clinic_city = provider.clinic_city.trim();
        if (provider.clinic_state) provider.clinic_state = provider.clinic_state.trim();
        if (provider.clinic_zip) provider.clinic_zip = provider.clinic_zip.trim();
      }
    }
  });

  // Instance methods for login tracking
  ProviderSequelize.prototype.recordSuccessfulLogin = async function() {
    this.last_login = new Date();
    this.failed_login_attempts = 0;
    this.locked_until = null;
    this.login_count += 1;
    return this.save();
  };

  ProviderSequelize.prototype.recordFailedLogin = async function() {
    this.failed_login_attempts += 1;
    
    // Lock account after 5 failed attempts for 30 minutes
    if (this.failed_login_attempts >= 5) {
      this.locked_until = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
    }
    
    return this.save();
  };

  ProviderSequelize.prototype.resetFailedAttempts = async function() {
    this.failed_login_attempts = 0;
    this.locked_until = null;
    return this.save();
  };

  ProviderSequelize.prototype.isAccountLocked = function() {
    return this.locked_until && this.locked_until > new Date();
  };

  return ProviderSequelize;
};

// Helper function to get the appropriate model based on database type
const getProviderModel = () => {
  const dbType = process.env.DB_TYPE || 'mongodb';
  
  if (dbType === 'mongodb') {
    return mongoose.model('Provider', providerMongoSchema);
  } else {
    // For relational databases, we need to get the sequelize instance
    const { sequelize: getSequelize } = require('../config/database');
    const sequelize = getSequelize();
    
    if (!sequelize) {
      throw new Error('Sequelize not initialized. Please ensure database connection is established.');
    }
    
    return initializeSequelizeModel(sequelize);
  }
};

// Helper function to transform data between MongoDB and Sequelize formats
const transformProviderData = (data, toMongo = true) => {
  if (toMongo) {
    // Transform Sequelize format to MongoDB format
    return {
      _id: data.id,
      first_name: data.first_name,
      last_name: data.last_name,
      email: data.email,
      phone_number: data.phone_number,
      password_hash: data.password_hash,
      specialization: data.specialization,
      license_number: data.license_number,
      years_of_experience: data.years_of_experience,
      clinic_address: {
        street: data.clinic_street,
        city: data.clinic_city,
        state: data.clinic_state,
        zip: data.clinic_zip
      },
      verification_status: data.verification_status,
      license_document_url: data.license_document_url,
      is_active: data.is_active,
      created_at: data.created_at,
      updated_at: data.updated_at
    };
  } else {
    // Transform MongoDB format to Sequelize format
    return {
      id: data._id,
      first_name: data.first_name,
      last_name: data.last_name,
      email: data.email,
      phone_number: data.phone_number,
      password_hash: data.password_hash,
      specialization: data.specialization,
      license_number: data.license_number,
      years_of_experience: data.years_of_experience,
      clinic_street: data.clinic_address?.street,
      clinic_city: data.clinic_address?.city,
      clinic_state: data.clinic_address?.state,
      clinic_zip: data.clinic_address?.zip,
      verification_status: data.verification_status,
      license_document_url: data.license_document_url,
      is_active: data.is_active,
      created_at: data.created_at,
      updated_at: data.updated_at
    };
  }
};

module.exports = {
  ProviderMongo: mongoose.model('Provider', providerMongoSchema),
  ProviderSequelize,
  getProviderModel,
  transformProviderData
}; 