const mongoose = require('mongoose');
const { DataTypes } = require('sequelize');
const { v4: uuidv4 } = require('uuid');

// MongoDB Schema (Mongoose)
const patientMongoSchema = new mongoose.Schema({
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
  date_of_birth: {
    type: Date,
    required: [true, 'Date of birth is required'],
    validate: {
      validator: function(value) {
        return value <= new Date();
      },
      message: 'Date of birth cannot be in the future'
    }
  },
  gender: {
    type: String,
    enum: ['male', 'female', 'other', 'prefer_not_to_say'],
    required: [true, 'Gender is required']
  },
  blood_type: {
    type: String,
    enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'],
    default: 'unknown'
  },
  emergency_contact: {
    name: {
      type: String,
      required: [true, 'Emergency contact name is required'],
      trim: true,
      maxlength: [100, 'Emergency contact name cannot exceed 100 characters']
    },
    relationship: {
      type: String,
      required: [true, 'Emergency contact relationship is required'],
      trim: true,
      maxlength: [50, 'Relationship cannot exceed 50 characters']
    },
    phone: {
      type: String,
      required: [true, 'Emergency contact phone is required'],
      trim: true,
      match: [
        /^\+?[1-9]\d{1,14}$/,
        'Please provide a valid international phone number'
      ]
    }
  },
  address: {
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
  medical_history: {
    allergies: [{
      type: String,
      trim: true,
      maxlength: [100, 'Allergy description cannot exceed 100 characters']
    }],
    conditions: [{
      type: String,
      trim: true,
      maxlength: [200, 'Medical condition description cannot exceed 200 characters']
    }],
    medications: [{
      name: {
        type: String,
        trim: true,
        maxlength: [100, 'Medication name cannot exceed 100 characters']
      },
      dosage: {
        type: String,
        trim: true,
        maxlength: [50, 'Dosage cannot exceed 50 characters']
      },
      frequency: {
        type: String,
        trim: true,
        maxlength: [50, 'Frequency cannot exceed 50 characters']
      }
    }]
  },
  insurance_info: {
    provider: {
      type: String,
      trim: true,
      maxlength: [100, 'Insurance provider name cannot exceed 100 characters']
    },
    policy_number: {
      type: String,
      trim: true,
      maxlength: [50, 'Policy number cannot exceed 50 characters']
    },
    group_number: {
      type: String,
      trim: true,
      maxlength: [50, 'Group number cannot exceed 50 characters']
    }
  },
  verification_status: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'pending'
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
patientMongoSchema.virtual('full_name').get(function() {
  return `${this.first_name} ${this.last_name}`;
});

// Virtual to calculate age
patientMongoSchema.virtual('age').get(function() {
  if (!this.date_of_birth) return null;
  const today = new Date();
  const birthDate = new Date(this.date_of_birth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  
  return age;
});

// Virtual to check if account is locked
patientMongoSchema.virtual('is_locked').get(function() {
  return this.locked_until && this.locked_until > new Date();
});

// Indexes for better query performance
patientMongoSchema.index({ email: 1 });
patientMongoSchema.index({ phone_number: 1 });
patientMongoSchema.index({ verification_status: 1 });
patientMongoSchema.index({ is_active: 1 });
patientMongoSchema.index({ locked_until: 1 });
patientMongoSchema.index({ date_of_birth: 1 });

// Pre-save middleware to sanitize data
patientMongoSchema.pre('save', function(next) {
  // Trim string fields
  if (this.first_name) this.first_name = this.first_name.trim();
  if (this.last_name) this.last_name = this.last_name.trim();
  if (this.email) this.email = this.email.toLowerCase().trim();
  if (this.phone_number) this.phone_number = this.phone_number.trim();
  
  // Sanitize address fields
  if (this.address) {
    if (this.address.street) this.address.street = this.address.street.trim();
    if (this.address.city) this.address.city = this.address.city.trim();
    if (this.address.state) this.address.state = this.address.state.trim();
    if (this.address.zip) this.address.zip = this.address.zip.trim();
  }
  
  // Sanitize emergency contact fields
  if (this.emergency_contact) {
    if (this.emergency_contact.name) this.emergency_contact.name = this.emergency_contact.name.trim();
    if (this.emergency_contact.relationship) this.emergency_contact.relationship = this.emergency_contact.relationship.trim();
    if (this.emergency_contact.phone) this.emergency_contact.phone = this.emergency_contact.phone.trim();
  }
  
  // Sanitize insurance fields
  if (this.insurance_info) {
    if (this.insurance_info.provider) this.insurance_info.provider = this.insurance_info.provider.trim();
    if (this.insurance_info.policy_number) this.insurance_info.policy_number = this.insurance_info.policy_number.trim();
    if (this.insurance_info.group_number) this.insurance_info.group_number = this.insurance_info.group_number.trim();
  }
  
  next();
});

// Instance methods for login tracking
patientMongoSchema.methods.recordSuccessfulLogin = function() {
  this.last_login = new Date();
  this.failed_login_attempts = 0;
  this.locked_until = null;
  this.login_count += 1;
  return this.save();
};

patientMongoSchema.methods.recordFailedLogin = function() {
  this.failed_login_attempts += 1;
  
  // Lock account after 5 failed attempts for 30 minutes
  if (this.failed_login_attempts >= 5) {
    this.locked_until = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
  }
  
  return this.save();
};

patientMongoSchema.methods.resetFailedAttempts = function() {
  this.failed_login_attempts = 0;
  this.locked_until = null;
  return this.save();
};

patientMongoSchema.methods.isAccountLocked = function() {
  return this.locked_until && this.locked_until > new Date();
};

// Sequelize Model (for MySQL/PostgreSQL) - will be initialized dynamically
let PatientSequelize = null;

// Function to initialize Sequelize model
const initializeSequelizeModel = (sequelize) => {
  if (!sequelize || typeof sequelize.define !== 'function') {
    return null;
  }

  if (PatientSequelize) {
    return PatientSequelize; // Already initialized
  }

  PatientSequelize = sequelize.define('Patient', {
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
    date_of_birth: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      validate: {
        notEmpty: true,
        isDate: true,
        isPast(value) {
          if (new Date(value) > new Date()) {
            throw new Error('Date of birth cannot be in the future');
          }
        }
      }
    },
    gender: {
      type: DataTypes.ENUM('male', 'female', 'other', 'prefer_not_to_say'),
      allowNull: false
    },
    blood_type: {
      type: DataTypes.ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'),
      defaultValue: 'unknown'
    },
    emergency_contact_name: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        len: [1, 100],
        notEmpty: true
      }
    },
    emergency_contact_relationship: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: {
        len: [1, 50],
        notEmpty: true
      }
    },
    emergency_contact_phone: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: true
      }
    },
    address_street: {
      type: DataTypes.STRING(200),
      allowNull: false,
      validate: {
        len: [1, 200],
        notEmpty: true
      }
    },
    address_city: {
      type: DataTypes.STRING(100),
      allowNull: false,
      validate: {
        len: [1, 100],
        notEmpty: true
      }
    },
    address_state: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: {
        len: [1, 50],
        notEmpty: true
      }
    },
    address_zip: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: true
      }
    },
    allergies: {
      type: DataTypes.TEXT,
      get() {
        const value = this.getDataValue('allergies');
        return value ? JSON.parse(value) : [];
      },
      set(value) {
        this.setDataValue('allergies', JSON.stringify(value));
      }
    },
    medical_conditions: {
      type: DataTypes.TEXT,
      get() {
        const value = this.getDataValue('medical_conditions');
        return value ? JSON.parse(value) : [];
      },
      set(value) {
        this.setDataValue('medical_conditions', JSON.stringify(value));
      }
    },
    medications: {
      type: DataTypes.TEXT,
      get() {
        const value = this.getDataValue('medications');
        return value ? JSON.parse(value) : [];
      },
      set(value) {
        this.setDataValue('medications', JSON.stringify(value));
      }
    },
    insurance_provider: {
      type: DataTypes.STRING(100),
      validate: {
        len: [0, 100]
      }
    },
    insurance_policy_number: {
      type: DataTypes.STRING(50),
      validate: {
        len: [0, 50]
      }
    },
    insurance_group_number: {
      type: DataTypes.STRING(50),
      validate: {
        len: [0, 50]
      }
    },
    verification_status: {
      type: DataTypes.ENUM('pending', 'verified', 'rejected'),
      defaultValue: 'pending'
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
    tableName: 'patients',
    timestamps: true,
    hooks: {
      beforeCreate: (patient) => {
        // Sanitize data before creation
        if (patient.first_name) patient.first_name = patient.first_name.trim();
        if (patient.last_name) patient.last_name = patient.last_name.trim();
        if (patient.email) patient.email = patient.email.toLowerCase().trim();
        if (patient.phone_number) patient.phone_number = patient.phone_number.trim();
        if (patient.emergency_contact_name) patient.emergency_contact_name = patient.emergency_contact_name.trim();
        if (patient.emergency_contact_relationship) patient.emergency_contact_relationship = patient.emergency_contact_relationship.trim();
        if (patient.emergency_contact_phone) patient.emergency_contact_phone = patient.emergency_contact_phone.trim();
        if (patient.address_street) patient.address_street = patient.address_street.trim();
        if (patient.address_city) patient.address_city = patient.address_city.trim();
        if (patient.address_state) patient.address_state = patient.address_state.trim();
        if (patient.address_zip) patient.address_zip = patient.address_zip.trim();
        if (patient.insurance_provider) patient.insurance_provider = patient.insurance_provider.trim();
        if (patient.insurance_policy_number) patient.insurance_policy_number = patient.insurance_policy_number.trim();
        if (patient.insurance_group_number) patient.insurance_group_number = patient.insurance_group_number.trim();
      },
      beforeUpdate: (patient) => {
        // Sanitize data before update
        if (patient.first_name) patient.first_name = patient.first_name.trim();
        if (patient.last_name) patient.last_name = patient.last_name.trim();
        if (patient.email) patient.email = patient.email.toLowerCase().trim();
        if (patient.phone_number) patient.phone_number = patient.phone_number.trim();
        if (patient.emergency_contact_name) patient.emergency_contact_name = patient.emergency_contact_name.trim();
        if (patient.emergency_contact_relationship) patient.emergency_contact_relationship = patient.emergency_contact_relationship.trim();
        if (patient.emergency_contact_phone) patient.emergency_contact_phone = patient.emergency_contact_phone.trim();
        if (patient.address_street) patient.address_street = patient.address_street.trim();
        if (patient.address_city) patient.address_city = patient.address_city.trim();
        if (patient.address_state) patient.address_state = patient.address_state.trim();
        if (patient.address_zip) patient.address_zip = patient.address_zip.trim();
        if (patient.insurance_provider) patient.insurance_provider = patient.insurance_provider.trim();
        if (patient.insurance_policy_number) patient.insurance_policy_number = patient.insurance_policy_number.trim();
        if (patient.insurance_group_number) patient.insurance_group_number = patient.insurance_group_number.trim();
      }
    }
  });

  // Instance methods for login tracking
  PatientSequelize.prototype.recordSuccessfulLogin = async function() {
    this.last_login = new Date();
    this.failed_login_attempts = 0;
    this.locked_until = null;
    this.login_count += 1;
    return this.save();
  };

  PatientSequelize.prototype.recordFailedLogin = async function() {
    this.failed_login_attempts += 1;
    
    // Lock account after 5 failed attempts for 30 minutes
    if (this.failed_login_attempts >= 5) {
      this.locked_until = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
    }
    
    return this.save();
  };

  PatientSequelize.prototype.resetFailedAttempts = async function() {
    this.failed_login_attempts = 0;
    this.locked_until = null;
    return this.save();
  };

  PatientSequelize.prototype.isAccountLocked = function() {
    return this.locked_until && this.locked_until > new Date();
  };

  return PatientSequelize;
};

// Helper function to get the appropriate model based on database type
const getPatientModel = () => {
  const dbType = process.env.DB_TYPE || 'mongodb';
  
  if (dbType === 'mongodb') {
    return mongoose.model('Patient', patientMongoSchema);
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
const transformPatientData = (data, toMongo = true) => {
  if (toMongo) {
    // Transform Sequelize format to MongoDB format
    return {
      _id: data.id,
      first_name: data.first_name,
      last_name: data.last_name,
      email: data.email,
      phone_number: data.phone_number,
      password_hash: data.password_hash,
      date_of_birth: data.date_of_birth,
      gender: data.gender,
      blood_type: data.blood_type,
      emergency_contact: {
        name: data.emergency_contact_name,
        relationship: data.emergency_contact_relationship,
        phone: data.emergency_contact_phone
      },
      address: {
        street: data.address_street,
        city: data.address_city,
        state: data.address_state,
        zip: data.address_zip
      },
      medical_history: {
        allergies: data.allergies || [],
        conditions: data.medical_conditions || [],
        medications: data.medications || []
      },
      insurance_info: {
        provider: data.insurance_provider,
        policy_number: data.insurance_policy_number,
        group_number: data.insurance_group_number
      },
      verification_status: data.verification_status,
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
      date_of_birth: data.date_of_birth,
      gender: data.gender,
      blood_type: data.blood_type,
      emergency_contact_name: data.emergency_contact?.name,
      emergency_contact_relationship: data.emergency_contact?.relationship,
      emergency_contact_phone: data.emergency_contact?.phone,
      address_street: data.address?.street,
      address_city: data.address?.city,
      address_state: data.address?.state,
      address_zip: data.address?.zip,
      allergies: data.medical_history?.allergies || [],
      medical_conditions: data.medical_history?.conditions || [],
      medications: data.medical_history?.medications || [],
      insurance_provider: data.insurance_info?.provider,
      insurance_policy_number: data.insurance_info?.policy_number,
      insurance_group_number: data.insurance_info?.group_number,
      verification_status: data.verification_status,
      is_active: data.is_active,
      created_at: data.created_at,
      updated_at: data.updated_at
    };
  }
};

module.exports = {
  PatientMongo: mongoose.model('Patient', patientMongoSchema),
  PatientSequelize,
  getPatientModel,
  transformPatientData
}; 