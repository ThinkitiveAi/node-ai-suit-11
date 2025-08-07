const { getProviderAvailabilityModel } = require('../models/ProviderAvailability');
const { getAppointmentSlotModel } = require('../models/AppointmentSlot');
const { getProviderModel } = require('../models/Provider');
const { getPatientModel } = require('../models/Patient');
const { logger } = require('../utils/logger');
const { Op } = require('sequelize');

/**
 * Create availability slots for a provider
 * @param {string} providerId - Provider ID
 * @param {Object} availabilityData - Availability data
 * @returns {Promise<Object>} - Created availability result
 */
const createAvailability = async (providerId, availabilityData) => {
  try {
    const ProviderAvailability = getProviderAvailabilityModel();
    const AppointmentSlot = getAppointmentSlotModel();
    const Provider = getProviderModel();

    const {
      date,
      start_time,
      end_time,
      timezone = 'America/New_York',
      slot_duration = 30,
      break_duration = 0,
      is_recurring = false,
      recurrence_pattern,
      recurrence_end_date,
      appointment_type = 'consultation',
      location,
      pricing,
      special_requirements,
      notes
    } = availabilityData;

    // Validate provider exists
    const provider = await Provider.findByPk(providerId);
    if (!provider) {
      throw new Error('Provider not found');
    }

    // Generate recurring dates if needed
    const dates = is_recurring ? 
      generateRecurringDates(date, recurrence_end_date, recurrence_pattern) : 
      [date];

    const createdSlots = [];
    let totalAppointmentsAvailable = 0;

    for (const slotDate of dates) {
      // Create availability record
      const availability = await ProviderAvailability.create({
        provider_id: providerId,
        date: slotDate,
        start_time,
        end_time,
        timezone,
        slot_duration,
        break_duration,
        is_recurring,
        recurrence_pattern,
        recurrence_end_date,
        appointment_type,
        location,
        pricing,
        special_requirements,
        notes
      });

      // Generate appointment slots
      const slots = availability.generateSlots();
      const appointmentSlots = [];

      for (const slot of slots) {
        const slotStartTime = new Date(`${slotDate}T${slot.start_time}`);
        const slotEndTime = new Date(`${slotDate}T${slot.end_time}`);

        const appointmentSlot = await AppointmentSlot.create({
          availability_id: availability.id,
          provider_id: providerId,
          slot_start_time: slotStartTime,
          slot_end_time: slotEndTime,
          appointment_type
        });

        appointmentSlots.push(appointmentSlot);
      }

      createdSlots.push({
        availability_id: availability.id,
        date: slotDate,
        slots_created: appointmentSlots.length
      });

      totalAppointmentsAvailable += appointmentSlots.length;
    }

    logger.info('Availability slots created successfully', {
      providerId,
      slotsCreated: createdSlots.length,
      totalAppointments: totalAppointmentsAvailable
    });

    return {
      success: true,
      statusCode: 201,
      message: 'Availability slots created successfully',
      data: {
        availability_id: createdSlots[0]?.availability_id,
        slots_created: createdSlots.length,
        date_range: {
          start: date,
          end: is_recurring ? recurrence_end_date : date
        },
        total_appointments_available: totalAppointmentsAvailable
      }
    };

  } catch (error) {
    logger.error('Error creating availability slots:', error);
    throw error;
  }
};

/**
 * Get provider availability for a date range
 * @param {string} providerId - Provider ID
 * @param {string} startDate - Start date (YYYY-MM-DD)
 * @param {string} endDate - End date (YYYY-MM-DD)
 * @param {Object} options - Additional options
 * @returns {Promise<Object>} - Availability data
 */
const getProviderAvailability = async (providerId, startDate, endDate, options = {}) => {
  try {
    const ProviderAvailability = getProviderAvailabilityModel();
    const AppointmentSlot = getAppointmentSlotModel();
    const Patient = getPatientModel();
    const Provider = getProviderModel();

    // Validate provider exists
    const provider = await Provider.findByPk(providerId);
    if (!provider) {
      throw new Error('Provider not found');
    }

    // Get availability records
    const availability = await ProviderAvailability.findByProviderAndDateRange(
      providerId,
      startDate,
      endDate,
      options
    );

    // Get appointment slots
    const appointmentSlots = await AppointmentSlot.findByProvider(providerId, {
      start_date: startDate,
      end_date: endDate,
      include: [{
        model: Patient,
        as: 'patient',
        attributes: ['id', 'first_name', 'last_name', 'email']
      }]
    });

    // Group slots by date
    const availabilityByDate = {};
    const slotSummary = {
      total_slots: 0,
      available_slots: 0,
      booked_slots: 0,
      cancelled_slots: 0
    };

    for (const slot of appointmentSlots) {
      const dateKey = slot.slot_start_time.toISOString().split('T')[0];
      
      if (!availabilityByDate[dateKey]) {
        availabilityByDate[dateKey] = {
          date: dateKey,
          slots: []
        };
      }

      const slotData = {
        slot_id: slot.id,
        start_time: slot.slot_start_time.toTimeString().substring(0, 5),
        end_time: slot.slot_end_time.toTimeString().substring(0, 5),
        status: slot.status,
        appointment_type: slot.appointment_type,
        patient: slot.patient ? {
          id: slot.patient.id,
          name: `${slot.patient.first_name} ${slot.patient.last_name}`,
          email: slot.patient.email
        } : null,
        booking_reference: slot.booking_reference
      };

      // Get availability details for this slot
      const availabilityRecord = availability.find(av => 
        av.date === dateKey && 
        av.start_time <= slotData.start_time && 
        av.end_time >= slotData.end_time
      );

      if (availabilityRecord) {
        slotData.location = availabilityRecord.location;
        slotData.pricing = availabilityRecord.pricing;
        slotData.special_requirements = availabilityRecord.special_requirements;
      }

      availabilityByDate[dateKey].slots.push(slotData);

      // Update summary
      slotSummary.total_slots++;
      slotSummary[`${slot.status}_slots`]++;
    }

    return {
      success: true,
      statusCode: 200,
      data: {
        provider_id: providerId,
        provider_name: `${provider.first_name} ${provider.last_name}`,
        availability_summary: slotSummary,
        availability: Object.values(availabilityByDate)
      }
    };

  } catch (error) {
    logger.error('Error getting provider availability:', error);
    throw error;
  }
};

/**
 * Update specific availability slot
 * @param {string} slotId - Slot ID
 * @param {string} providerId - Provider ID
 * @param {Object} updateData - Update data
 * @returns {Promise<Object>} - Update result
 */
const updateAvailabilitySlot = async (slotId, providerId, updateData) => {
  try {
    const AppointmentSlot = getAppointmentSlotModel();
    const ProviderAvailability = getProviderAvailabilityModel();

    // Find the slot
    const slot = await AppointmentSlot.findOne({
      where: {
        id: slotId,
        provider_id: providerId
      },
      include: [{
        model: ProviderAvailability,
        as: 'availability'
      }]
    });

    if (!slot) {
      throw new Error('Slot not found');
    }

    // Check if slot is already booked
    if (slot.status === 'booked' && slot.patient_id) {
      throw new Error('Cannot update booked slot');
    }

    // Update slot
    const allowedUpdates = ['start_time', 'end_time', 'status', 'notes'];
    const updates = {};

    for (const field of allowedUpdates) {
      if (updateData[field] !== undefined) {
        updates[field] = updateData[field];
      }
    }

    // Update slot times if provided
    if (updateData.start_time || updateData.end_time) {
      const date = slot.slot_start_time.toISOString().split('T')[0];
      const newStartTime = updateData.start_time || slot.slot_start_time.toTimeString().substring(0, 5);
      const newEndTime = updateData.end_time || slot.slot_end_time.toTimeString().substring(0, 5);

      updates.slot_start_time = new Date(`${date}T${newStartTime}`);
      updates.slot_end_time = new Date(`${date}T${newEndTime}`);
    }

    await slot.update(updates);

    logger.info('Availability slot updated successfully', {
      slotId,
      providerId,
      updates
    });

    return {
      success: true,
      statusCode: 200,
      message: 'Availability slot updated successfully',
      data: {
        slot_id: slot.id,
        status: slot.status,
        start_time: slot.slot_start_time.toTimeString().substring(0, 5),
        end_time: slot.slot_end_time.toTimeString().substring(0, 5)
      }
    };

  } catch (error) {
    logger.error('Error updating availability slot:', error);
    throw error;
  }
};

/**
 * Delete availability slot
 * @param {string} slotId - Slot ID
 * @param {string} providerId - Provider ID
 * @param {Object} options - Delete options
 * @returns {Promise<Object>} - Delete result
 */
const deleteAvailabilitySlot = async (slotId, providerId, options = {}) => {
  try {
    const AppointmentSlot = getAppointmentSlotModel();
    const ProviderAvailability = getProviderAvailabilityModel();

    const { delete_recurring = false, reason = null } = options;

    // Find the slot
    const slot = await AppointmentSlot.findOne({
      where: {
        id: slotId,
        provider_id: providerId
      },
      include: [{
        model: ProviderAvailability,
        as: 'availability'
      }]
    });

    if (!slot) {
      throw new Error('Slot not found');
    }

    // Check if slot is booked
    if (slot.status === 'booked' && slot.patient_id) {
      throw new Error('Cannot delete booked slot');
    }

    let deletedCount = 1;

    if (delete_recurring && slot.availability.is_recurring) {
      // Delete all recurring slots
      const deletedSlots = await AppointmentSlot.destroy({
        where: {
          availability_id: slot.availability_id,
          status: { [Op.ne]: 'booked' }
        }
      });
      deletedCount = deletedSlots;
    } else {
      // Delete single slot
      await slot.destroy();
    }

    logger.info('Availability slot(s) deleted successfully', {
      slotId,
      providerId,
      deletedCount,
      reason
    });

    return {
      success: true,
      statusCode: 200,
      message: 'Availability slot(s) deleted successfully',
      data: {
        deleted_count: deletedCount,
        reason
      }
    };

  } catch (error) {
    logger.error('Error deleting availability slot:', error);
    throw error;
  }
};

/**
 * Search for available slots
 * @param {Object} searchCriteria - Search criteria
 * @returns {Promise<Object>} - Search results
 */
const searchAvailableSlots = async (searchCriteria) => {
  try {
    const AppointmentSlot = getAppointmentSlotModel();
    const ProviderAvailability = getProviderAvailabilityModel();
    const Provider = getProviderModel();

    const {
      date,
      start_date,
      end_date,
      specialization,
      location,
      appointment_type,
      insurance_accepted,
      max_price,
      timezone = 'America/New_York',
      available_only = true
    } = searchCriteria;

    // Build search criteria for AppointmentSlot
    const slotCriteria = {
      appointment_type
    };

    if (date) {
      slotCriteria.start_date = date;
      slotCriteria.end_date = date;
    } else if (start_date && end_date) {
      slotCriteria.start_date = start_date;
      slotCriteria.end_date = end_date;
    }

    // Get available slots
    const availableSlots = await AppointmentSlot.findAvailableSlots(slotCriteria);

    // Group by provider
    const providersMap = new Map();

    for (const slot of availableSlots) {
      const providerId = slot.provider_id;
      
      if (!providersMap.has(providerId)) {
        providersMap.set(providerId, {
          provider: {
            id: slot.provider.id,
            name: `${slot.provider.first_name} ${slot.provider.last_name}`,
            specialization: slot.provider.specialization,
            years_of_experience: slot.provider.years_of_experience,
            clinic_address: slot.provider.clinic_address
          },
          available_slots: []
        });
      }

      const providerData = providersMap.get(providerId);

      // Apply additional filters
      if (specialization && slot.provider.specialization !== specialization) {
        continue;
      }

      if (location) {
        const clinicAddress = `${slot.provider.clinic_city} ${slot.provider.clinic_state} ${slot.provider.clinic_zip}`;
        if (!clinicAddress.toLowerCase().includes(location.toLowerCase())) {
          continue;
        }
      }

      if (max_price && slot.availability.pricing?.base_fee > max_price) {
        continue;
      }

      if (insurance_accepted !== undefined && 
          slot.availability.pricing?.insurance_accepted !== insurance_accepted) {
        continue;
      }

      const slotData = {
        slot_id: slot.id,
        date: slot.slot_start_time.toISOString().split('T')[0],
        start_time: slot.slot_start_time.toTimeString().substring(0, 5),
        end_time: slot.slot_end_time.toTimeString().substring(0, 5),
        appointment_type: slot.appointment_type,
        location: slot.availability.location,
        pricing: slot.availability.pricing,
        special_requirements: slot.availability.special_requirements
      };

      providerData.available_slots.push(slotData);
    }

    const results = Array.from(providersMap.values());

    return {
      success: true,
      statusCode: 200,
      data: {
        search_criteria: searchCriteria,
        total_results: results.length,
        results
      }
    };

  } catch (error) {
    logger.error('Error searching available slots:', error);
    throw error;
  }
};

/**
 * Generate recurring dates based on pattern
 * @param {string} startDate - Start date
 * @param {string} endDate - End date
 * @param {string} pattern - Recurrence pattern
 * @returns {Array<string>} - Array of dates
 */
const generateRecurringDates = (startDate, endDate, pattern) => {
  const dates = [];
  const currentDate = new Date(startDate);
  const end = new Date(endDate);

  while (currentDate <= end) {
    dates.push(currentDate.toISOString().split('T')[0]);

    switch (pattern) {
      case 'daily':
        currentDate.setDate(currentDate.getDate() + 1);
        break;
      case 'weekly':
        currentDate.setDate(currentDate.getDate() + 7);
        break;
      case 'monthly':
        currentDate.setMonth(currentDate.getMonth() + 1);
        break;
      default:
        currentDate.setDate(currentDate.getDate() + 1);
    }
  }

  return dates;
};

/**
 * Book an appointment slot
 * @param {string} slotId - Slot ID
 * @param {string} patientId - Patient ID
 * @param {Object} bookingData - Booking data
 * @returns {Promise<Object>} - Booking result
 */
const bookAppointmentSlot = async (slotId, patientId, bookingData = {}) => {
  try {
    const AppointmentSlot = getAppointmentSlotModel();
    const Patient = getPatientModel();
    const ProviderAvailability = getProviderAvailabilityModel();

    // Validate patient exists
    const patient = await Patient.findByPk(patientId);
    if (!patient) {
      throw new Error('Patient not found');
    }

    // Find and book the slot
    const slot = await AppointmentSlot.findByPk(slotId);
    if (!slot) {
      throw new Error('Slot not found');
    }

    if (!slot.isAvailable()) {
      throw new Error('Slot is not available for booking');
    }

    // Book the slot
    await slot.book(patientId, bookingData.appointment_type);

    // Update availability current_appointments count
    const availability = await ProviderAvailability.findByPk(slot.availability_id);
    if (availability) {
      await availability.increment('current_appointments');
    }

    logger.info('Appointment slot booked successfully', {
      slotId,
      patientId,
      bookingReference: slot.booking_reference
    });

    return {
      success: true,
      statusCode: 200,
      message: 'Appointment booked successfully',
      data: {
        booking_reference: slot.booking_reference,
        slot_id: slot.id,
        appointment_type: slot.appointment_type,
        start_time: slot.slot_start_time,
        end_time: slot.slot_end_time
      }
    };

  } catch (error) {
    logger.error('Error booking appointment slot:', error);
    throw error;
  }
};

/**
 * Cancel an appointment
 * @param {string} slotId - Slot ID
 * @param {string} patientId - Patient ID
 * @param {string} reason - Cancellation reason
 * @returns {Promise<Object>} - Cancellation result
 */
const cancelAppointment = async (slotId, patientId, reason = null) => {
  try {
    const AppointmentSlot = getAppointmentSlotModel();
    const ProviderAvailability = getProviderAvailabilityModel();

    // Find the slot
    const slot = await AppointmentSlot.findOne({
      where: {
        id: slotId,
        patient_id: patientId,
        status: 'booked'
      }
    });

    if (!slot) {
      throw new Error('Appointment not found or not booked by this patient');
    }

    // Cancel the appointment
    await slot.cancel(reason);

    // Update availability current_appointments count
    const availability = await ProviderAvailability.findByPk(slot.availability_id);
    if (availability) {
      await availability.decrement('current_appointments');
    }

    logger.info('Appointment cancelled successfully', {
      slotId,
      patientId,
      reason
    });

    return {
      success: true,
      statusCode: 200,
      message: 'Appointment cancelled successfully',
      data: {
        slot_id: slot.id,
        cancellation_reason: reason
      }
    };

  } catch (error) {
    logger.error('Error cancelling appointment:', error);
    throw error;
  }
};

module.exports = {
  createAvailability,
  getProviderAvailability,
  updateAvailabilitySlot,
  deleteAvailabilitySlot,
  searchAvailableSlots,
  bookAppointmentSlot,
  cancelAppointment
}; 