const asyncHandler = require('../utils/asyncHandler');
const {
  createAvailability,
  getProviderAvailability,
  updateAvailabilitySlot,
  deleteAvailabilitySlot,
  searchAvailableSlots,
  bookAppointmentSlot,
  cancelAppointment
} = require('../services/availabilityService');
const { logger } = require('../utils/logger');

/**
 * Create availability slots for a provider
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const createAvailabilityController = asyncHandler(async (req, res) => {
  const providerId = req.user.id; // From JWT token
  const availabilityData = req.body;

  logger.info('Creating availability slots', {
    providerId,
    availabilityData: {
      date: availabilityData.date,
      start_time: availabilityData.start_time,
      end_time: availabilityData.end_time,
      is_recurring: availabilityData.is_recurring
    }
  });

  const result = await createAvailability(providerId, availabilityData);

  res.status(result.statusCode).json(result);
});

/**
 * Get provider availability for a date range
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getProviderAvailabilityController = asyncHandler(async (req, res) => {
  const { provider_id } = req.params;
  const { start_date, end_date, status, appointment_type } = req.query;

  // Validate required parameters
  if (!start_date || !end_date) {
    return res.status(400).json({
      success: false,
      message: 'start_date and end_date are required',
      error_code: 'MISSING_PARAMETERS'
    });
  }

  // Validate date format
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(start_date) || !dateRegex.test(end_date)) {
    return res.status(400).json({
      success: false,
      message: 'Date format must be YYYY-MM-DD',
      error_code: 'INVALID_DATE_FORMAT'
    });
  }

  const options = {};
  if (status) options.status = status;
  if (appointment_type) options.appointment_type = appointment_type;

  const result = await getProviderAvailability(provider_id, start_date, end_date, options);

  res.status(result.statusCode).json(result);
});

/**
 * Update specific availability slot
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const updateAvailabilitySlotController = asyncHandler(async (req, res) => {
  const { slot_id } = req.params;
  const providerId = req.user.id; // From JWT token
  const updateData = req.body;

  logger.info('Updating availability slot', {
    slotId: slot_id,
    providerId,
    updateData
  });

  const result = await updateAvailabilitySlot(slot_id, providerId, updateData);

  res.status(result.statusCode).json(result);
});

/**
 * Delete availability slot
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const deleteAvailabilitySlotController = asyncHandler(async (req, res) => {
  const { slot_id } = req.params;
  const providerId = req.user.id; // From JWT token
  const { delete_recurring, reason } = req.query;

  logger.info('Deleting availability slot', {
    slotId: slot_id,
    providerId,
    deleteRecurring: delete_recurring,
    reason
  });

  const options = {
    delete_recurring: delete_recurring === 'true',
    reason
  };

  const result = await deleteAvailabilitySlot(slot_id, providerId, options);

  res.status(result.statusCode).json(result);
});

/**
 * Search for available slots
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const searchAvailableSlotsController = asyncHandler(async (req, res) => {
  const {
    date,
    start_date,
    end_date,
    specialization,
    location,
    appointment_type,
    insurance_accepted,
    max_price,
    timezone,
    available_only
  } = req.query;

  // Validate date parameters
  if (date) {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(date)) {
      return res.status(400).json({
        success: false,
        message: 'Date format must be YYYY-MM-DD',
        error_code: 'INVALID_DATE_FORMAT'
      });
    }
  }

  if (start_date && end_date) {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(start_date) || !dateRegex.test(end_date)) {
      return res.status(400).json({
        success: false,
        message: 'Date format must be YYYY-MM-DD',
        error_code: 'INVALID_DATE_FORMAT'
      });
    }
  }

  // Validate max_price if provided
  if (max_price && (isNaN(max_price) || parseFloat(max_price) < 0)) {
    return res.status(400).json({
      success: false,
      message: 'max_price must be a positive number',
      error_code: 'INVALID_PRICE'
    });
  }

  const searchCriteria = {
    date,
    start_date,
    end_date,
    specialization,
    location,
    appointment_type,
    insurance_accepted: insurance_accepted === 'true',
    max_price: max_price ? parseFloat(max_price) : undefined,
    timezone: timezone || 'America/New_York',
    available_only: available_only !== 'false'
  };

  logger.info('Searching available slots', { searchCriteria });

  const result = await searchAvailableSlots(searchCriteria);

  res.status(result.statusCode).json(result);
});

/**
 * Book an appointment slot
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const bookAppointmentSlotController = asyncHandler(async (req, res) => {
  const { slot_id } = req.params;
  const patientId = req.user.id; // From JWT token (patient)
  const bookingData = req.body;

  logger.info('Booking appointment slot', {
    slotId: slot_id,
    patientId,
    bookingData
  });

  const result = await bookAppointmentSlot(slot_id, patientId, bookingData);

  res.status(result.statusCode).json(result);
});

/**
 * Cancel an appointment
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const cancelAppointmentController = asyncHandler(async (req, res) => {
  const { slot_id } = req.params;
  const patientId = req.user.id; // From JWT token (patient)
  const { reason } = req.body;

  logger.info('Cancelling appointment', {
    slotId: slot_id,
    patientId,
    reason
  });

  const result = await cancelAppointment(slot_id, patientId, reason);

  res.status(result.statusCode).json(result);
});

/**
 * Get patient's appointments
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getPatientAppointmentsController = asyncHandler(async (req, res) => {
  const patientId = req.user.id; // From JWT token
  const { status, start_date, end_date } = req.query;

  const { getAppointmentSlotModel } = require('../models/AppointmentSlot');
  const { getProviderModel } = require('../models/Provider');

  const AppointmentSlot = getAppointmentSlotModel();
  const Provider = getProviderModel();

  const whereClause = {
    patient_id: patientId
  };

  if (status) {
    whereClause.status = status;
  }

  if (start_date && end_date) {
    whereClause.slot_start_time = {
      [require('sequelize').Op.between]: [new Date(start_date), new Date(end_date)]
    };
  }

  const appointments = await AppointmentSlot.findAll({
    where: whereClause,
    include: [{
      model: Provider,
      as: 'provider',
      attributes: ['id', 'first_name', 'last_name', 'specialization', 'clinic_street', 'clinic_city', 'clinic_state', 'clinic_zip']
    }],
    order: [['slot_start_time', 'ASC']]
  });

  const formattedAppointments = appointments.map(appointment => ({
    slot_id: appointment.id,
    booking_reference: appointment.booking_reference,
    appointment_type: appointment.appointment_type,
    status: appointment.status,
    start_time: appointment.slot_start_time,
    end_time: appointment.slot_end_time,
    provider: {
      id: appointment.provider.id,
      name: `${appointment.provider.first_name} ${appointment.provider.last_name}`,
      specialization: appointment.provider.specialization,
      clinic_address: `${appointment.provider.clinic_street}, ${appointment.provider.clinic_city}, ${appointment.provider.clinic_state} ${appointment.provider.clinic_zip}`
    },
    notes: appointment.notes
  }));

  res.status(200).json({
    success: true,
    message: 'Patient appointments retrieved successfully',
    data: {
      appointments: formattedAppointments,
      total: formattedAppointments.length
    }
  });
});

/**
 * Get provider's appointments
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getProviderAppointmentsController = asyncHandler(async (req, res) => {
  const providerId = req.user.id; // From JWT token
  const { status, start_date, end_date } = req.query;

  const { AppointmentSlot } = require('../models/AppointmentSlot');
  const { Patient } = require('../models/Patient');

  const whereClause = {
    provider_id: providerId
  };

  if (status) {
    whereClause.status = status;
  }

  if (start_date && end_date) {
    whereClause.slot_start_time = {
      [require('sequelize').Op.between]: [new Date(start_date), new Date(end_date)]
    };
  }

  const appointments = await AppointmentSlot.findAll({
    where: whereClause,
    include: [{
      model: Patient,
      as: 'patient',
      attributes: ['id', 'first_name', 'last_name', 'email', 'phone_number']
    }],
    order: [['slot_start_time', 'ASC']]
  });

  const formattedAppointments = appointments.map(appointment => ({
    slot_id: appointment.id,
    booking_reference: appointment.booking_reference,
    appointment_type: appointment.appointment_type,
    status: appointment.status,
    start_time: appointment.slot_start_time,
    end_time: appointment.slot_end_time,
    patient: appointment.patient ? {
      id: appointment.patient.id,
      name: `${appointment.patient.first_name} ${appointment.patient.last_name}`,
      email: appointment.patient.email,
      phone_number: appointment.patient.phone_number
    } : null,
    notes: appointment.notes
  }));

  res.status(200).json({
    success: true,
    message: 'Provider appointments retrieved successfully',
    data: {
      appointments: formattedAppointments,
      total: formattedAppointments.length
    }
  });
});

/**
 * Get available slots for a specific provider (for patients)
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getProviderSlotsController = asyncHandler(async (req, res) => {
  const { provider_id } = req.params;
  const { date, appointment_type, limit = 20 } = req.query;

  logger.info('Getting provider slots for patient', {
    providerId: provider_id,
    patientId: req.user.id,
    date,
    appointment_type
  });

  try {
    const { getAppointmentSlotModel } = require('../models/AppointmentSlot');
    const { getProviderModel } = require('../models/Provider');

    const AppointmentSlot = getAppointmentSlotModel();
    const Provider = getProviderModel();

    // Verify provider exists
    const provider = await Provider.findByPk(provider_id);
    if (!provider) {
      return res.status(404).json({
        success: false,
        message: 'Provider not found',
        error_code: 'PROVIDER_NOT_FOUND'
      });
    }

    // Build where clause for slots
    const whereClause = {
      provider_id: provider_id,
      status: 'available'
    };

    // Add date filter if provided
    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      
      whereClause.slot_start_time = {
        [require('sequelize').Op.between]: [startOfDay, endOfDay]
      };
    } else {
      // If no date specified, get future slots
      whereClause.slot_start_time = {
        [require('sequelize').Op.gte]: new Date()
      };
    }

    // Add appointment type filter if provided
    if (appointment_type) {
      whereClause.appointment_type = appointment_type;
    }

    // Get available slots
    const slots = await AppointmentSlot.findAll({
      where: whereClause,
      include: [{
        model: Provider,
        as: 'provider',
        attributes: ['id', 'first_name', 'last_name', 'specialization', 'years_of_experience', 'clinic_street', 'clinic_city', 'clinic_state', 'clinic_zip']
      }],
      order: [['slot_start_time', 'ASC']],
      limit: parseInt(limit)
    });

    // Format the response
    const formattedSlots = slots.map(slot => ({
      slot_id: slot.id,
      date: slot.slot_start_time.toISOString().split('T')[0],
      start_time: slot.slot_start_time.toTimeString().substring(0, 5),
      end_time: slot.slot_end_time.toTimeString().substring(0, 5),
      appointment_type: slot.appointment_type,
      provider: {
        id: slot.provider.id,
        name: `${slot.provider.first_name} ${slot.provider.last_name}`,
        specialization: slot.provider.specialization,
        years_of_experience: slot.provider.years_of_experience,
        clinic_address: `${slot.provider.clinic_street}, ${slot.provider.clinic_city}, ${slot.provider.clinic_state} ${slot.provider.clinic_zip}`
      }
    }));

    res.status(200).json({
      success: true,
      message: 'Provider slots retrieved successfully',
      data: {
        provider: {
          id: provider.id,
          name: `${provider.first_name} ${provider.last_name}`,
          specialization: provider.specialization,
          years_of_experience: provider.years_of_experience,
          clinic_address: `${provider.clinic_street}, ${provider.clinic_city}, ${provider.clinic_state} ${provider.clinic_zip}`
        },
        slots: formattedSlots,
        total_slots: formattedSlots.length
      }
    });

  } catch (error) {
    logger.error('Error getting provider slots:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error_code: 'INTERNAL_ERROR'
    });
  }
});

module.exports = {
  createAvailabilityController,
  getProviderAvailabilityController,
  updateAvailabilitySlotController,
  deleteAvailabilitySlotController,
  searchAvailableSlotsController,
  bookAppointmentSlotController,
  cancelAppointmentController,
  getPatientAppointmentsController,
  getProviderAppointmentsController,
  getProviderSlotsController
}; 