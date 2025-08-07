const express = require('express');
const router = express.Router();
const { authenticateToken, authenticatePatient } = require('../middlewares/auth');
const {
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
} = require('../controllers/availabilityController');

/**
 * @swagger
 * /api/v1/provider/availability:
 *   post:
 *     summary: Create provider availability slots
 *     description: |
 *       Create availability slots for a healthcare provider. Supports both single and recurring availability.
 *       
 *       **Features:**
 *       - Single or recurring availability slots
 *       - Configurable slot duration and breaks
 *       - Pricing and special requirements
 *       - Automatic slot generation for recurring patterns
 *       
 *       **Recurrence Patterns:**
 *       - daily: Every day from start to end date
 *       - weekly: Every week on the same day
 *       - monthly: Every month on the same date
 *     tags: [Provider Availability]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ProviderAvailability'
 *     responses:
 *       201:
 *         description: Availability slots created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Availability slots created successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     availability_id:
 *                       type: string
 *                       description: ID of the created availability
 *                     slots_created:
 *                       type: integer
 *                       description: Number of availability records created
 *                     total_appointments_available:
 *                       type: integer
 *                       description: Total appointment slots generated
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/provider/availability', authenticateToken, createAvailabilityController);

/**
 * @swagger
 * /api/v1/provider/{provider_id}/availability:
 *   get:
 *     summary: Get provider availability for a date range
 *     description: |
 *       Retrieve provider availability for a specific date range. Requires start_date and end_date parameters.
 *       
 *       **Usage:**
 *       - Used by providers to view their own availability
 *       - Used by administrators to view provider schedules
 *       - Returns detailed availability information with appointment slots
 *     tags: [Provider Availability]
 *     parameters:
 *       - in: path
 *         name: provider_id
 *         required: true
 *         schema:
 *           type: string
 *         description: Provider ID
 *       - in: query
 *         name: start_date
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date (YYYY-MM-DD)
 *       - in: query
 *         name: end_date
 *         required: true
 *         schema:
 *           type: string
 *           format: date
 *         description: End date (YYYY-MM-DD)
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [available, booked, cancelled]
 *         description: Filter by slot status
 *       - in: query
 *         name: appointment_type
 *         schema:
 *           type: string
 *         description: Filter by appointment type
 *     responses:
 *       200:
 *         description: Provider availability retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     provider:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         name:
 *                           type: string
 *                         specialization:
 *                           type: string
 *                     availability:
 *                       type: array
 *                       items:
 *                         type: object
 *       400:
 *         description: Missing or invalid parameters
 *       404:
 *         description: Provider not found
 *       500:
 *         description: Internal server error
 */
router.get('/provider/:provider_id/availability', getProviderAvailabilityController);

/**
 * @swagger
 * /api/v1/provider/availability/{slot_id}:
 *   put:
 *     summary: Update availability slot
 *     description: |
 *       Update a specific availability slot. Only the slot owner can update their availability.
 *       
 *       **Updateable Fields:**
 *       - start_time, end_time
 *       - appointment_type, location
 *       - pricing, special_requirements
 *       - notes
 *     tags: [Provider Availability]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slot_id
 *         required: true
 *         schema:
 *           type: string
 *         description: Availability slot ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               start_time:
 *                 type: string
 *                 pattern: '^([01]?[0-9]|2[0-3]):[0-5][0-9]$'
 *               end_time:
 *                 type: string
 *                 pattern: '^([01]?[0-9]|2[0-3]):[0-5][0-9]$'
 *               appointment_type:
 *                 type: string
 *               location:
 *                 type: string
 *               pricing:
 *                 type: object
 *               special_requirements:
 *                 type: array
 *                 items:
 *                   type: string
 *               notes:
 *                 type: string
 *     responses:
 *       200:
 *         description: Availability slot updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - not the slot owner
 *       404:
 *         description: Slot not found
 *       500:
 *         description: Internal server error
 */
router.put('/provider/availability/:slot_id', authenticateToken, updateAvailabilitySlotController);

/**
 * @swagger
 * /api/v1/provider/availability/{slot_id}:
 *   delete:
 *     summary: Delete availability slot
 *     description: |
 *       Delete a specific availability slot. Only the slot owner can delete their availability.
 *       
 *       **Options:**
 *       - delete_recurring: If true, deletes all recurring slots in the series
 *       - reason: Optional reason for deletion
 *     tags: [Provider Availability]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slot_id
 *         required: true
 *         schema:
 *           type: string
 *         description: Availability slot ID
 *       - in: query
 *         name: delete_recurring
 *         schema:
 *           type: boolean
 *         description: Delete all recurring slots in the series
 *       - in: query
 *         name: reason
 *         schema:
 *           type: string
 *         description: Reason for deletion
 *     responses:
 *       200:
 *         description: Availability slot deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - not the slot owner
 *       404:
 *         description: Slot not found
 *       500:
 *         description: Internal server error
 */
router.delete('/provider/availability/:slot_id', authenticateToken, deleteAvailabilitySlotController);

/**
 * @swagger
 * /api/v1/availability/search:
 *   get:
 *     summary: Search for available appointment slots
 *     description: |
 *       Search for available appointment slots based on various criteria.
 *       
 *       **Search Criteria:**
 *       - specialization: Medical specialization
 *       - location: Provider location (city, state, zip)
 *       - appointment_type: Type of appointment
 *       - date range: Start and end dates
 *       - insurance_accepted: Whether insurance is accepted
 *       - max_price: Maximum appointment fee
 *       
 *       **Features:**
 *       - Advanced filtering and search
 *       - Provider information included
 *       - Slot availability status
 *       - Pricing information
 *     tags: [Appointment Booking]
 *     parameters:
 *       - in: query
 *         name: specialization
 *         schema:
 *           type: string
 *         description: Medical specialization
 *       - in: query
 *         name: location
 *         schema:
 *           type: string
 *         description: Provider location (city, state, zip)
 *       - in: query
 *         name: appointment_type
 *         schema:
 *           type: string
 *         description: Type of appointment
 *       - in: query
 *         name: start_date
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date for search
 *       - in: query
 *         name: end_date
 *         schema:
 *           type: string
 *           format: date
 *         description: End date for search
 *       - in: query
 *         name: insurance_accepted
 *         schema:
 *           type: boolean
 *         description: Whether insurance is accepted
 *       - in: query
 *         name: max_price
 *         schema:
 *           type: number
 *         description: Maximum appointment fee
 *       - in: query
 *         name: timezone
 *         schema:
 *           type: string
 *         description: Timezone for date/time calculations
 *       - in: query
 *         name: available_only
 *         schema:
 *           type: boolean
 *           default: true
 *         description: Return only available slots
 *     responses:
 *       200:
 *         description: Search results retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     search_criteria:
 *                       type: object
 *                     total_results:
 *                       type: integer
 *                     results:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           provider:
 *                             type: object
 *                           available_slots:
 *                             type: array
 *                             items:
 *                               $ref: '#/components/schemas/AppointmentSlot'
 *       400:
 *         description: Invalid search parameters
 *       500:
 *         description: Internal server error
 */
router.get('/availability/search', searchAvailableSlotsController);

/**
 * @swagger
 * /api/v1/provider/{provider_id}/slots:
 *   get:
 *     summary: Get available slots for a specific provider
 *     description: |
 *       Get available appointment slots for a specific provider. This endpoint is designed for patients
 *       to view available slots for a particular provider they want to book with.
 *       
 *       **Features:**
 *       - Filter by date (optional)
 *       - Filter by appointment type (optional)
 *       - Limit number of results
 *       - Provider information included
 *       - Only returns available slots
 *       
 *       **Usage:**
 *       - Patients can use this to see what slots are available for a specific provider
 *       - Can be used to build a provider-specific booking interface
 *       - Returns slots ordered by start time
 *     tags: [Appointment Booking]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: provider_id
 *         required: true
 *         schema:
 *           type: string
 *         description: Provider ID
 *       - in: query
 *         name: date
 *         schema:
 *           type: string
 *           format: date
 *         description: Specific date to filter slots (YYYY-MM-DD)
 *       - in: query
 *         name: appointment_type
 *         schema:
 *           type: string
 *         description: Filter by appointment type
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *           maximum: 100
 *         description: Maximum number of slots to return
 *     responses:
 *       200:
 *         description: Provider slots retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Provider slots retrieved successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     provider:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         name:
 *                           type: string
 *                         specialization:
 *                           type: string
 *                         years_of_experience:
 *                           type: integer
 *                         clinic_address:
 *                           type: string
 *                     slots:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           slot_id:
 *                             type: string
 *                           date:
 *                             type: string
 *                             format: date
 *                           start_time:
 *                             type: string
 *                           end_time:
 *                             type: string
 *                           appointment_type:
 *                             type: string
 *                           provider:
 *                             type: object
 *                     total_slots:
 *                       type: integer
 *       404:
 *         description: Provider not found
 *       500:
 *         description: Internal server error
 */
router.get('/provider/:provider_id/slots', authenticatePatient, getProviderSlotsController);

/**
 * @swagger
 * /api/v1/appointments/{slot_id}/book:
 *   post:
 *     summary: Book an appointment slot
 *     description: |
 *       Book an available appointment slot with a provider. Only patients can book appointments.
 *       
 *       **Features:**
 *       - Automatic booking reference generation
 *       - Slot status update to 'booked'
 *       - Patient information linked to slot
 *       - Appointment notes support
 *       
 *       **Process:**
 *       1. Validates slot is available
 *       2. Updates slot status to 'booked'
 *       3. Links patient to the slot
 *       4. Generates unique booking reference
 *       5. Returns booking confirmation
 *     tags: [Appointment Booking]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slot_id
 *         required: true
 *         schema:
 *           type: string
 *         description: Appointment slot ID to book
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/BookingRequest'
 *     responses:
 *       200:
 *         description: Appointment booked successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/BookingResponse'
 *       400:
 *         description: Invalid booking data
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Slot not found
 *       409:
 *         description: Slot already booked
 *       500:
 *         description: Internal server error
 */
router.post('/appointments/:slot_id/book', authenticatePatient, bookAppointmentSlotController);

/**
 * @swagger
 * /api/v1/appointments/{slot_id}/cancel:
 *   post:
 *     summary: Cancel an appointment
 *     description: |
 *       Cancel a booked appointment. Only the patient who booked the appointment can cancel it.
 *       
 *       **Features:**
 *       - Cancellation reason tracking
 *       - Slot status update to 'cancelled'
 *       - Patient information removed from slot
 *       - Booking reference preserved for audit
 *       
 *       **Process:**
 *       1. Validates appointment exists and is booked
 *       2. Verifies patient owns the appointment
 *       3. Updates slot status to 'cancelled'
 *       4. Removes patient link from slot
 *       5. Stores cancellation reason
 *     tags: [Appointment Management]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slot_id
 *         required: true
 *         schema:
 *           type: string
 *         description: Appointment slot ID to cancel
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason:
 *                 type: string
 *                 description: Reason for cancellation
 *                 example: Schedule conflict
 *     responses:
 *       200:
 *         description: Appointment cancelled successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Appointment cancelled successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     slot_id:
 *                       type: string
 *                     cancellation_reason:
 *                       type: string
 *       400:
 *         description: Invalid cancellation data
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - not the appointment owner
 *       404:
 *         description: Appointment not found
 *       500:
 *         description: Internal server error
 */
router.post('/appointments/:slot_id/cancel', authenticatePatient, cancelAppointmentController);

/**
 * @swagger
 * /api/v1/patient/appointments:
 *   get:
 *     summary: Get patient's appointments
 *     description: |
 *       Retrieve all appointments for the authenticated patient.
 *       
 *       **Features:**
 *       - Filter by appointment status
 *       - Filter by date range
 *       - Provider information included
 *       - Appointment details and notes
 *       
 *       **Usage:**
 *       - Patients can view their appointment history
 *       - Track upcoming appointments
 *       - View appointment details and provider information
 *     tags: [Appointment Management]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [booked, cancelled]
 *         description: Filter by appointment status
 *       - in: query
 *         name: start_date
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date for filtering
 *       - in: query
 *         name: end_date
 *         schema:
 *           type: string
 *           format: date
 *         description: End date for filtering
 *     responses:
 *       200:
 *         description: Patient appointments retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Patient appointments retrieved successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     appointments:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           slot_id:
 *                             type: string
 *                           booking_reference:
 *                             type: string
 *                           appointment_type:
 *                             type: string
 *                           status:
 *                             type: string
 *                           start_time:
 *                             type: string
 *                           end_time:
 *                             type: string
 *                           provider:
 *                             type: object
 *                           notes:
 *                             type: string
 *                     total:
 *                       type: integer
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/patient/appointments', authenticatePatient, getPatientAppointmentsController);

/**
 * @swagger
 * /api/v1/provider/appointments:
 *   get:
 *     summary: Get provider's appointments
 *     description: |
 *       Retrieve all appointments for the authenticated provider.
 *       
 *       **Features:**
 *       - Filter by appointment status
 *       - Filter by date range
 *       - Patient information included
 *       - Appointment details and notes
 *       
 *       **Usage:**
 *       - Providers can view their appointment schedule
 *       - Track patient appointments
 *       - View appointment details and patient information
 *     tags: [Appointment Management]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [booked, cancelled]
 *         description: Filter by appointment status
 *       - in: query
 *         name: start_date
 *         schema:
 *           type: string
 *           format: date
 *         description: Start date for filtering
 *       - in: query
 *         name: end_date
 *         schema:
 *           type: string
 *           format: date
 *         description: End date for filtering
 *     responses:
 *       200:
 *         description: Provider appointments retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Provider appointments retrieved successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     appointments:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           slot_id:
 *                             type: string
 *                           booking_reference:
 *                             type: string
 *                           appointment_type:
 *                             type: string
 *                           status:
 *                             type: string
 *                           start_time:
 *                             type: string
 *                           end_time:
 *                             type: string
 *                           patient:
 *                             type: object
 *                           notes:
 *                             type: string
 *                     total:
 *                       type: integer
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/provider/appointments', authenticateToken, getProviderAppointmentsController);

module.exports = router; 