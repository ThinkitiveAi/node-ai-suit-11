const mongoose = require('mongoose');
const { DataTypes } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const { sequelize: getSequelize } = require('../config/database');

// MongoDB Schema (Mongoose)
const refreshTokenMongoSchema = new mongoose.Schema({
  _id: {
    type: String,
    default: uuidv4
  },
  provider_id: {
    type: String,
    ref: 'Provider'
  },
  patient_id: {
    type: String,
    ref: 'Patient'
  },
  token_hash: {
    type: String,
    required: [true, 'Token hash is required'],
    unique: true
  },
  expires_at: {
    type: Date,
    required: [true, 'Expiry date is required'],
    index: { expireAfterSeconds: 0 } // TTL index
  },
  is_revoked: {
    type: Boolean,
    default: false
  },
  created_at: {
    type: Date,
    default: Date.now
  },
  last_used_at: {
    type: Date,
    default: Date.now
  },
  user_agent: {
    type: String,
    trim: true
  },
  ip_address: {
    type: String,
    trim: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Validation to ensure either provider_id or patient_id is provided
refreshTokenMongoSchema.pre('save', async function(next) {
  if (!this.provider_id && !this.patient_id) {
    return next(new Error('Either provider_id or patient_id is required'));
  }
  if (this.provider_id && this.patient_id) {
    return next(new Error('Cannot have both provider_id and patient_id'));
  }
  next();
});

// Indexes for better query performance
refreshTokenMongoSchema.index({ provider_id: 1 });
refreshTokenMongoSchema.index({ patient_id: 1 });
refreshTokenMongoSchema.index({ token_hash: 1 });
refreshTokenMongoSchema.index({ is_revoked: 1 });
refreshTokenMongoSchema.index({ expires_at: 1 });

// Pre-save middleware to hash token
refreshTokenMongoSchema.pre('save', async function(next) {
  if (this.isModified('token_hash')) {
    const saltRounds = 12;
    this.token_hash = await bcrypt.hash(this.token_hash, saltRounds);
  }
  next();
});

// Method to compare token hash
refreshTokenMongoSchema.methods.compareToken = async function(token) {
  return bcrypt.compare(token, this.token_hash);
};

// Method to revoke token
refreshTokenMongoSchema.methods.revoke = function() {
  this.is_revoked = true;
  return this.save();
};

// Method to update last used
refreshTokenMongoSchema.methods.updateLastUsed = function() {
  this.last_used_at = new Date();
  return this.save();
};

// Sequelize Model (for MySQL/PostgreSQL)
let RefreshTokenSequelize = null;

const initializeRefreshTokenModel = (sequelize) => {
  if (!sequelize || typeof sequelize.define !== 'function') {
    return null;
  }

  if (RefreshTokenSequelize) {
    return RefreshTokenSequelize; // Already initialized
  }

  RefreshTokenSequelize = sequelize.define('RefreshToken', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    provider_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'providers',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    },
    patient_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'patients',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    },
    token_hash: {
      type: DataTypes.TEXT,
      allowNull: false,
      unique: true
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: false
    },
    is_revoked: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    },
    last_used_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    },
    user_agent: {
      type: DataTypes.STRING(500)
    },
    ip_address: {
      type: DataTypes.STRING(45) // IPv6 compatible
    }
  }, {
    tableName: 'refresh_tokens',
    timestamps: true,
    hooks: {
      beforeCreate: (refreshToken) => {
        // Validation to ensure either provider_id or patient_id is provided
        if (!refreshToken.provider_id && !refreshToken.patient_id) {
          throw new Error('Either provider_id or patient_id is required');
        }
        if (refreshToken.provider_id && refreshToken.patient_id) {
          throw new Error('Cannot have both provider_id and patient_id');
        }
      }
    }
  });

  // Instance methods
  RefreshTokenSequelize.prototype.compareToken = async function(token) {
    return bcrypt.compare(token, this.token_hash);
  };

  RefreshTokenSequelize.prototype.revoke = async function() {
    this.is_revoked = true;
    return this.save();
  };

  RefreshTokenSequelize.prototype.updateLastUsed = async function() {
    this.last_used_at = new Date();
    return this.save();
  };

  return RefreshTokenSequelize;
};

// Helper function to get the appropriate model based on database type
const getRefreshTokenModel = () => {
  const dbType = process.env.DB_TYPE || 'mongodb';
  
  if (dbType === 'mongodb') {
    return mongoose.model('RefreshToken', refreshTokenMongoSchema);
  } else {
    // For relational databases, we need to get the sequelize instance
    const { sequelize: getSequelize } = require('../config/database');
    const sequelize = getSequelize();
    
    if (!sequelize) {
      throw new Error('Sequelize not initialized. Please ensure database connection is established.');
    }
    
    return initializeRefreshTokenModel(sequelize);
  }
};

module.exports = {
  getRefreshTokenModel
}; 