const { DataTypes, Op } = require('sequelize');
const { getDatabaseConnection } = require('../config/database');

let ProviderAvailability = null;

const initializeSequelizeModel = (sequelize) => {
  ProviderAvailability = sequelize.define('ProviderAvailability', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    provider_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'providers',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      validate: {
        isNotPast(value) {
          if (new Date(value) < new Date().setHours(0, 0, 0, 0)) {
            throw new Error('Date cannot be in the past');
          }
        }
      }
    },
    start_time: {
      type: DataTypes.TIME,
      allowNull: false,
      validate: {
        isTimeFormat(value) {
          if (!/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(value)) {
            throw new Error('Start time must be in HH:mm format');
          }
        }
      }
    },
    end_time: {
      type: DataTypes.TIME,
      allowNull: false,
      validate: {
        isTimeFormat(value) {
          if (!/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(value)) {
            throw new Error('End time must be in HH:mm format');
          }
        },
        isAfterStartTime(value) {
          if (this.start_time && value <= this.start_time) {
            throw new Error('End time must be after start time');
          }
        }
      }
    },
    timezone: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'America/New_York',
      validate: {
        isValidTimezone(value) {
          const validTimezones = [
            'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
            'Europe/London', 'Europe/Paris', 'Asia/Tokyo', 'Asia/Shanghai', 'Australia/Sydney'
          ];
          if (!validTimezones.includes(value)) {
            throw new Error('Invalid timezone');
          }
        }
      }
    },
    is_recurring: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    recurrence_pattern: {
      type: DataTypes.ENUM('daily', 'weekly', 'monthly'),
      allowNull: true,
      validate: {
        requiredIfRecurring(value) {
          if (this.is_recurring && !value) {
            throw new Error('Recurrence pattern is required when is_recurring is true');
          }
        }
      }
    },
    recurrence_end_date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
      validate: {
        isAfterStartDate(value) {
          if (this.date && value && new Date(value) <= new Date(this.date)) {
            throw new Error('Recurrence end date must be after start date');
          }
        }
      }
    },
    slot_duration: {
      type: DataTypes.INTEGER,
      defaultValue: 30,
      validate: {
        isDivisibleBy(value) {
          if (value % 5 !== 0) {
            throw new Error('Slot duration must be divisible by 5 minutes');
          }
        },
        min: {
          args: [5],
          msg: 'Slot duration must be at least 5 minutes'
        },
        max: {
          args: [480],
          msg: 'Slot duration cannot exceed 8 hours'
        }
      }
    },
    break_duration: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      validate: {
        min: {
          args: [0],
          msg: 'Break duration cannot be negative'
        },
        max: {
          args: [60],
          msg: 'Break duration cannot exceed 60 minutes'
        }
      }
    },
    status: {
      type: DataTypes.ENUM('available', 'booked', 'cancelled', 'blocked', 'maintenance'),
      defaultValue: 'available'
    },
    max_appointments_per_slot: {
      type: DataTypes.INTEGER,
      defaultValue: 1,
      validate: {
        min: {
          args: [1],
          msg: 'Max appointments per slot must be at least 1'
        },
        max: {
          args: [10],
          msg: 'Max appointments per slot cannot exceed 10'
        }
      }
    },
    current_appointments: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      validate: {
        maxValue(value) {
          if (value > this.max_appointments_per_slot) {
            throw new Error('Current appointments cannot exceed max appointments per slot');
          }
        }
      }
    },
    appointment_type: {
      type: DataTypes.ENUM('consultation', 'follow_up', 'emergency', 'telemedicine'),
      defaultValue: 'consultation'
    },
    location: {
      type: DataTypes.JSON,
      allowNull: true,
      validate: {
        isValidLocation(value) {
          if (value && typeof value === 'object') {
            if (!value.type || !['clinic', 'hospital', 'telemedicine', 'home_visit'].includes(value.type)) {
              throw new Error('Invalid location type');
            }
            if (value.type !== 'telemedicine' && !value.address) {
              throw new Error('Address is required for non-telemedicine locations');
            }
          }
        }
      }
    },
    pricing: {
      type: DataTypes.JSON,
      allowNull: true,
      validate: {
        isValidPricing(value) {
          if (value && typeof value === 'object') {
            if (value.base_fee && (typeof value.base_fee !== 'number' || value.base_fee < 0)) {
              throw new Error('Base fee must be a positive number');
            }
            if (value.currency && typeof value.currency !== 'string') {
              throw new Error('Currency must be a string');
            }
          }
        }
      }
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
      validate: {
        len: [0, 500]
      }
    },
    special_requirements: {
      type: DataTypes.JSON,
      allowNull: true,
      validate: {
        isArray(value) {
          if (value && !Array.isArray(value)) {
            throw new Error('Special requirements must be an array');
          }
        }
      }
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    },
    updated_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    }
  }, {
    tableName: 'provider_availability',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['provider_id', 'date']
      },
      {
        fields: ['status']
      },
      {
        fields: ['appointment_type']
      },
      {
        fields: ['date', 'start_time']
      }
    ],
    hooks: {
      beforeCreate: async (availability) => {
        await availability.checkForOverlaps();
      },
      beforeUpdate: async (availability) => {
        await availability.checkForOverlaps();
      }
    }
  });

  // Instance methods
  ProviderAvailability.prototype.checkForOverlaps = async function() {
    try {
      const overlapping = await ProviderAvailability.findOne({
        where: {
          provider_id: this.provider_id,
          date: this.date,
          id: { [Op.ne]: this.id || null },
          status: { [Op.in]: ['available', 'booked'] }
        }
      });

      if (overlapping) {
        const start1 = new Date(`2000-01-01 ${this.start_time}`);
        const end1 = new Date(`2000-01-01 ${this.end_time}`);
        const start2 = new Date(`2000-01-01 ${overlapping.start_time}`);
        const end2 = new Date(`2000-01-01 ${overlapping.end_time}`);

        if ((start1 < end2) && (end1 > start2)) {
          throw new Error('Time slot overlaps with existing availability');
        }
      }
    } catch (error) {
      // If table doesn't exist yet, skip overlap check
      if (error.name === 'SequelizeDatabaseError' && error.parent && error.parent.code === 'ER_NO_SUCH_TABLE') {
        return; // Skip overlap check for first record
      }
      throw error; // Re-throw other errors
    }
  };

  ProviderAvailability.prototype.generateSlots = function() {
    const slots = [];
    const startTime = new Date(`2000-01-01 ${this.start_time}`);
    const endTime = new Date(`2000-01-01 ${this.end_time}`);
    
    let currentTime = new Date(startTime);
    
    while (currentTime < endTime) {
      const slotStart = new Date(currentTime);
      const slotEnd = new Date(currentTime.getTime() + this.slot_duration * 60000);
      
      if (slotEnd <= endTime) {
        slots.push({
          start_time: slotStart.toTimeString().substring(0, 5),
          end_time: slotEnd.toTimeString().substring(0, 5)
        });
      }
      
      // Add break duration
      currentTime = new Date(slotEnd.getTime() + this.break_duration * 60000);
    }
    
    return slots;
  };

  ProviderAvailability.prototype.isAvailable = function() {
    return this.status === 'available' && this.current_appointments < this.max_appointments_per_slot;
  };

  // Class methods
  ProviderAvailability.findByProviderAndDateRange = async function(providerId, startDate, endDate, options = {}) {
    const whereClause = {
      provider_id: providerId,
      date: {
        [Op.between]: [startDate, endDate]
      }
    };

    if (options.status) {
      whereClause.status = options.status;
    }

    if (options.appointment_type) {
      whereClause.appointment_type = options.appointment_type;
    }

    return await this.findAll({
      where: whereClause,
      order: [['date', 'ASC'], ['start_time', 'ASC']],
      include: options.include || []
    });
  };

  ProviderAvailability.searchAvailable = async function(searchCriteria) {
    const { Provider } = require('./Provider');
    
    const whereClause = {
      status: 'available',
      current_appointments: {
        [Op.lt]: sequelize.col('max_appointments_per_slot')
      }
    };

    if (searchCriteria.date) {
      whereClause.date = searchCriteria.date;
    } else if (searchCriteria.start_date && searchCriteria.end_date) {
      whereClause.date = {
        [Op.between]: [searchCriteria.start_date, searchCriteria.end_date]
      };
    }

    if (searchCriteria.appointment_type) {
      whereClause.appointment_type = searchCriteria.appointment_type;
    }

    if (searchCriteria.max_price) {
      whereClause['$pricing.base_fee$'] = {
        [Op.lte]: searchCriteria.max_price
      };
    }

    if (searchCriteria.insurance_accepted !== undefined) {
      whereClause['$pricing.insurance_accepted$'] = searchCriteria.insurance_accepted;
    }

    const includeClause = [{
      model: Provider,
      as: 'provider',
      where: {},
      attributes: ['id', 'first_name', 'last_name', 'specialization', 'years_of_experience', 'clinic_address']
    }];

    if (searchCriteria.specialization) {
      includeClause[0].where.specialization = searchCriteria.specialization;
    }

    if (searchCriteria.location) {
      includeClause[0].where.clinic_address = {
        [Op.like]: `%${searchCriteria.location}%`
      };
    }

    return await this.findAll({
      where: whereClause,
      include: includeClause,
      order: [['date', 'ASC'], ['start_time', 'ASC']]
    });
  };

  return ProviderAvailability;
};

// Function to get the appropriate model based on database type
const getProviderAvailabilityModel = () => {
  const dbType = process.env.DB_TYPE || 'mongodb';
  
  if (dbType === 'mysql' || dbType === 'postgresql') {
    const sequelize = getDatabaseConnection();
    return initializeSequelizeModel(sequelize);
  }
  
  // For MongoDB, return null or implement MongoDB schema
  return null;
};

module.exports = {
  initializeSequelizeModel,
  getProviderAvailabilityModel
}; 