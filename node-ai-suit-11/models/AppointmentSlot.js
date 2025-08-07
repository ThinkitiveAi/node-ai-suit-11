const { DataTypes } = require('sequelize');
const { getDatabaseConnection } = require('../config/database');

let AppointmentSlot = null;

const initializeSequelizeModel = (sequelize) => {
  AppointmentSlot = sequelize.define('AppointmentSlot', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    availability_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'provider_availability',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'CASCADE'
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
    slot_start_time: {
      type: DataTypes.DATE,
      allowNull: false
    },
    slot_end_time: {
      type: DataTypes.DATE,
      allowNull: false,
      validate: {
        isAfterStartTime(value) {
          if (this.slot_start_time && value <= this.slot_start_time) {
            throw new Error('Slot end time must be after start time');
          }
        }
      }
    },
    status: {
      type: DataTypes.ENUM('available', 'booked', 'cancelled', 'blocked'),
      defaultValue: 'available'
    },
    patient_id: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'patients',
        key: 'id'
      },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL'
    },
    appointment_type: {
      type: DataTypes.STRING,
      allowNull: false
    },
    booking_reference: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: true,
      validate: {
        len: [0, 50]
      }
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true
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
    tableName: 'appointment_slots',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    indexes: [
      {
        fields: ['provider_id', 'slot_start_time']
      },
      {
        fields: ['patient_id']
      },
      {
        fields: ['status']
      },
      {
        fields: ['booking_reference']
      },
      {
        fields: ['availability_id']
      }
    ],
    hooks: {
      beforeCreate: (slot) => {
        // Generate booking reference if not provided
        if (!slot.booking_reference) {
          slot.booking_reference = `APT-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        }
      }
    }
  });

  // Instance methods
  AppointmentSlot.prototype.isAvailable = function() {
    return this.status === 'available' && !this.patient_id;
  };

  AppointmentSlot.prototype.book = async function(patientId, appointmentType = null) {
    if (!this.isAvailable()) {
      throw new Error('Slot is not available for booking');
    }
    
    this.patient_id = patientId;
    this.status = 'booked';
    if (appointmentType) {
      this.appointment_type = appointmentType;
    }
    
    return await this.save();
  };

  AppointmentSlot.prototype.cancel = async function(reason = null) {
    if (this.status === 'cancelled') {
      throw new Error('Slot is already cancelled');
    }
    
    this.status = 'cancelled';
    this.patient_id = null;
    if (reason) {
      this.notes = reason;
    }
    
    return await this.save();
  };

  // Class methods
  AppointmentSlot.findAvailableSlots = async function(criteria) {
    const { Op } = require('sequelize');
    const { getProviderModel } = require('./Provider');
    const { getProviderAvailabilityModel } = require('./ProviderAvailability');
    
    const Provider = getProviderModel();
    const ProviderAvailability = getProviderAvailabilityModel();
    
    const whereClause = {
      status: 'available',
      slot_start_time: {
        [Op.gte]: new Date()
      }
    };

    if (criteria.start_date && criteria.end_date) {
      whereClause.slot_start_time = {
        [Op.between]: [new Date(criteria.start_date), new Date(criteria.end_date)]
      };
    }

    if (criteria.appointment_type) {
      whereClause.appointment_type = criteria.appointment_type;
    }

    const includeClause = [
      {
        model: Provider,
        as: 'provider',
        attributes: ['id', 'first_name', 'last_name', 'specialization', 'years_of_experience', 'clinic_street', 'clinic_city', 'clinic_state', 'clinic_zip']
      },
      {
        model: ProviderAvailability,
        as: 'availability',
        attributes: ['location', 'pricing', 'special_requirements', 'notes']
      }
    ];

    if (criteria.specialization) {
      includeClause[0].where = {
        specialization: criteria.specialization
      };
    }

    if (criteria.location) {
      includeClause[0].where = {
        ...includeClause[0].where,
        [Op.or]: [
          { clinic_city: { [Op.like]: `%${criteria.location}%` } },
          { clinic_state: { [Op.like]: `%${criteria.location}%` } },
          { clinic_zip: { [Op.like]: `%${criteria.location}%` } }
        ]
      };
    }

    return await this.findAll({
      where: whereClause,
      include: includeClause,
      order: [['slot_start_time', 'ASC']]
    });
  };

  AppointmentSlot.findByPatient = async function(patientId, options = {}) {
    const whereClause = {
      patient_id: patientId
    };

    if (options.status) {
      whereClause.status = options.status;
    }

    if (options.start_date && options.end_date) {
      whereClause.slot_start_time = {
        [sequelize.Op.between]: [new Date(options.start_date), new Date(options.end_date)]
      };
    }

    return await this.findAll({
      where: whereClause,
      include: options.include || [],
      order: [['slot_start_time', 'ASC']]
    });
  };

  AppointmentSlot.findByProvider = async function(providerId, options = {}) {
    const { Op } = require('sequelize');
    const whereClause = {
      provider_id: providerId
    };

    if (options.status) {
      whereClause.status = options.status;
    }

    if (options.start_date && options.end_date) {
      whereClause.slot_start_time = {
        [Op.between]: [new Date(options.start_date), new Date(options.end_date)]
      };
    }

    return await this.findAll({
      where: whereClause,
      include: options.include || [],
      order: [['slot_start_time', 'ASC']]
    });
  };

  return AppointmentSlot;
};

const getAppointmentSlotModel = () => {
  if (!AppointmentSlot) {
    const sequelize = getDatabaseConnection();
    initializeSequelizeModel(sequelize);
  }
  return AppointmentSlot;
};

module.exports = {
  initializeSequelizeModel,
  getAppointmentSlotModel
}; 