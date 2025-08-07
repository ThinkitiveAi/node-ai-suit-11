const request = require('supertest');
const app = require('../server');
const { sequelize } = require('../config/database');
const { Provider, Patient, ProviderAvailability, AppointmentSlot } = require('../models');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

describe('Provider Availability Management', () => {
  let providerToken, patientToken, providerId, patientId;

  beforeAll(async () => {
    // Sync database
    await sequelize.sync({ force: true });

    // Create test provider
    const provider = await Provider.create({
      first_name: 'Dr. John',
      last_name: 'Doe',
      email: 'john.doe@test.com',
      phone_number: '+1234567890',
      password: await bcrypt.hash('TestPass123!', 12),
      specialization: 'Cardiology',
      license_number: 'MD123456',
      clinic_address: '123 Medical Center Dr, New York, NY 10001',
      verification_status: 'verified',
      is_active: true
    });
    providerId = provider.id;

    // Create test patient
    const patient = await Patient.create({
      first_name: 'Alice',
      last_name: 'Johnson',
      email: 'alice.johnson@test.com',
      phone_number: '+15551234567',
      password: await bcrypt.hash('TestPass123!', 12),
      date_of_birth: '1985-05-15',
      gender: 'female',
      verification_status: 'verified',
      is_active: true
    });
    patientId = patient.id;

    // Generate tokens
    providerToken = jwt.sign(
      { id: providerId, email: provider.email, role: 'provider' },
      process.env.JWT_SECRET || 'test-secret',
      { expiresIn: '1h' }
    );

    patientToken = jwt.sign(
      { id: patientId, email: patient.email, role: 'patient' },
      process.env.JWT_SECRET || 'test-secret',
      { expiresIn: '1h' }
    );
  });

  afterAll(async () => {
    await sequelize.close();
  });

  beforeEach(async () => {
    // Clear availability and appointment data before each test
    await AppointmentSlot.destroy({ where: {} });
    await ProviderAvailability.destroy({ where: {} });
  });

  describe('POST /api/v1/provider/availability', () => {
    it('should create availability slots successfully', async () => {
      const availabilityData = {
        date: '2024-02-15',
        start_time: '09:00',
        end_time: '17:00',
        timezone: 'America/New_York',
        slot_duration: 30,
        break_duration: 15,
        appointment_type: 'consultation',
        location: {
          type: 'clinic',
          address: '123 Medical Center Dr, New York, NY 10001',
          room_number: 'Room 205'
        },
        pricing: {
          base_fee: 150.00,
          insurance_accepted: true,
          currency: 'USD'
        },
        special_requirements: ['bring_insurance_card'],
        notes: 'Standard consultation slots'
      };

      const response = await request(app)
        .post('/api/v1/provider/availability')
        .set('Authorization', `Bearer ${providerToken}`)
        .send(availabilityData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.slots_created).toBe(1);
      expect(response.body.data.total_appointments_available).toBeGreaterThan(0);
    });

    it('should create recurring availability slots', async () => {
      const availabilityData = {
        date: '2024-02-15',
        start_time: '09:00',
        end_time: '17:00',
        timezone: 'America/New_York',
        slot_duration: 30,
        break_duration: 15,
        is_recurring: true,
        recurrence_pattern: 'weekly',
        recurrence_end_date: '2024-03-15',
        appointment_type: 'consultation',
        location: {
          type: 'clinic',
          address: '123 Medical Center Dr, New York, NY 10001',
          room_number: 'Room 205'
        },
        pricing: {
          base_fee: 150.00,
          insurance_accepted: true,
          currency: 'USD'
        }
      };

      const response = await request(app)
        .post('/api/v1/provider/availability')
        .set('Authorization', `Bearer ${providerToken}`)
        .send(availabilityData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.slots_created).toBeGreaterThan(1);
    });

    it('should reject overlapping time slots', async () => {
      // Create first availability
      const availabilityData1 = {
        date: '2024-02-15',
        start_time: '09:00',
        end_time: '12:00',
        appointment_type: 'consultation',
        location: {
          type: 'clinic',
          address: '123 Medical Center Dr, New York, NY 10001'
        }
      };

      await request(app)
        .post('/api/v1/provider/availability')
        .set('Authorization', `Bearer ${providerToken}`)
        .send(availabilityData1);

      // Try to create overlapping availability
      const availabilityData2 = {
        date: '2024-02-15',
        start_time: '10:00',
        end_time: '14:00',
        appointment_type: 'consultation',
        location: {
          type: 'clinic',
          address: '123 Medical Center Dr, New York, NY 10001'
        }
      };

      const response = await request(app)
        .post('/api/v1/provider/availability')
        .set('Authorization', `Bearer ${providerToken}`)
        .send(availabilityData2);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should require authentication', async () => {
      const availabilityData = {
        date: '2024-02-15',
        start_time: '09:00',
        end_time: '17:00',
        appointment_type: 'consultation',
        location: {
          type: 'clinic',
          address: '123 Medical Center Dr, New York, NY 10001'
        }
      };

      const response = await request(app)
        .post('/api/v1/provider/availability')
        .send(availabilityData);

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/v1/provider/:provider_id/availability', () => {
    beforeEach(async () => {
      // Create test availability
      const availability = await ProviderAvailability.create({
        provider_id: providerId,
        date: '2024-02-15',
        start_time: '09:00',
        end_time: '17:00',
        timezone: 'America/New_York',
        slot_duration: 30,
        appointment_type: 'consultation',
        location: {
          type: 'clinic',
          address: '123 Medical Center Dr, New York, NY 10001'
        }
      });

      // Create appointment slots
      await AppointmentSlot.create({
        availability_id: availability.id,
        provider_id: providerId,
        slot_start_time: new Date('2024-02-15T09:00:00'),
        slot_end_time: new Date('2024-02-15T09:30:00'),
        appointment_type: 'consultation',
        status: 'available'
      });

      await AppointmentSlot.create({
        availability_id: availability.id,
        provider_id: providerId,
        slot_start_time: new Date('2024-02-15T09:30:00'),
        slot_end_time: new Date('2024-02-15T10:00:00'),
        appointment_type: 'consultation',
        status: 'booked',
        patient_id: patientId
      });
    });

    it('should get provider availability successfully', async () => {
      const response = await request(app)
        .get(`/api/v1/provider/${providerId}/availability`)
        .query({
          start_date: '2024-02-15',
          end_date: '2024-02-15'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.provider_id).toBe(providerId);
      expect(response.body.data.availability).toHaveLength(1);
      expect(response.body.data.availability[0].slots).toHaveLength(2);
    });

    it('should filter by status', async () => {
      const response = await request(app)
        .get(`/api/v1/provider/${providerId}/availability`)
        .query({
          start_date: '2024-02-15',
          end_date: '2024-02-15',
          status: 'available'
        });

      expect(response.status).toBe(200);
      expect(response.body.data.availability[0].slots).toHaveLength(1);
      expect(response.body.data.availability[0].slots[0].status).toBe('available');
    });

    it('should require start_date and end_date', async () => {
      const response = await request(app)
        .get(`/api/v1/provider/${providerId}/availability`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('PUT /api/v1/provider/availability/:slot_id', () => {
    let slotId;

    beforeEach(async () => {
      const availability = await ProviderAvailability.create({
        provider_id: providerId,
        date: '2024-02-15',
        start_time: '09:00',
        end_time: '10:00',
        appointment_type: 'consultation',
        location: {
          type: 'clinic',
          address: '123 Medical Center Dr, New York, NY 10001'
        }
      });

      const slot = await AppointmentSlot.create({
        availability_id: availability.id,
        provider_id: providerId,
        slot_start_time: new Date('2024-02-15T09:00:00'),
        slot_end_time: new Date('2024-02-15T09:30:00'),
        appointment_type: 'consultation',
        status: 'available'
      });

      slotId = slot.id;
    });

    it('should update slot successfully', async () => {
      const updateData = {
        start_time: '10:00',
        end_time: '10:30',
        status: 'blocked',
        notes: 'Updated slot'
      };

      const response = await request(app)
        .put(`/api/v1/provider/availability/${slotId}`)
        .set('Authorization', `Bearer ${providerToken}`)
        .send(updateData);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.start_time).toBe('10:00');
      expect(response.body.data.end_time).toBe('10:30');
    });

    it('should not update booked slots', async () => {
      // Book the slot first
      await AppointmentSlot.update(
        { status: 'booked', patient_id: patientId },
        { where: { id: slotId } }
      );

      const updateData = {
        start_time: '10:00',
        end_time: '10:30'
      };

      const response = await request(app)
        .put(`/api/v1/provider/availability/${slotId}`)
        .set('Authorization', `Bearer ${providerToken}`)
        .send(updateData);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('DELETE /api/v1/provider/availability/:slot_id', () => {
    let slotId;

    beforeEach(async () => {
      const availability = await ProviderAvailability.create({
        provider_id: providerId,
        date: '2024-02-15',
        start_time: '09:00',
        end_time: '10:00',
        appointment_type: 'consultation',
        location: {
          type: 'clinic',
          address: '123 Medical Center Dr, New York, NY 10001'
        }
      });

      const slot = await AppointmentSlot.create({
        availability_id: availability.id,
        provider_id: providerId,
        slot_start_time: new Date('2024-02-15T09:00:00'),
        slot_end_time: new Date('2024-02-15T09:30:00'),
        appointment_type: 'consultation',
        status: 'available'
      });

      slotId = slot.id;
    });

    it('should delete slot successfully', async () => {
      const response = await request(app)
        .delete(`/api/v1/provider/availability/${slotId}`)
        .set('Authorization', `Bearer ${providerToken}`)
        .query({ reason: 'Schedule change' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.deleted_count).toBe(1);
    });

    it('should not delete booked slots', async () => {
      // Book the slot first
      await AppointmentSlot.update(
        { status: 'booked', patient_id: patientId },
        { where: { id: slotId } }
      );

      const response = await request(app)
        .delete(`/api/v1/provider/availability/${slotId}`)
        .set('Authorization', `Bearer ${providerToken}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/availability/search', () => {
    beforeEach(async () => {
      const availability = await ProviderAvailability.create({
        provider_id: providerId,
        date: '2024-02-15',
        start_time: '09:00',
        end_time: '17:00',
        appointment_type: 'consultation',
        location: {
          type: 'clinic',
          address: '123 Medical Center Dr, New York, NY 10001'
        },
        pricing: {
          base_fee: 150.00,
          insurance_accepted: true,
          currency: 'USD'
        }
      });

      await AppointmentSlot.create({
        availability_id: availability.id,
        provider_id: providerId,
        slot_start_time: new Date('2024-02-15T09:00:00'),
        slot_end_time: new Date('2024-02-15T09:30:00'),
        appointment_type: 'consultation',
        status: 'available'
      });
    });

    it('should search available slots successfully', async () => {
      const response = await request(app)
        .get('/api/v1/availability/search')
        .query({
          date: '2024-02-15',
          specialization: 'Cardiology'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.total_results).toBeGreaterThan(0);
      expect(response.body.data.results[0].provider.specialization).toBe('Cardiology');
    });

    it('should filter by price', async () => {
      const response = await request(app)
        .get('/api/v1/availability/search')
        .query({
          date: '2024-02-15',
          max_price: 100.00
        });

      expect(response.status).toBe(200);
      expect(response.body.data.total_results).toBe(0); // No results since price is 150
    });

    it('should filter by insurance acceptance', async () => {
      const response = await request(app)
        .get('/api/v1/availability/search')
        .query({
          date: '2024-02-15',
          insurance_accepted: true
        });

      expect(response.status).toBe(200);
      expect(response.body.data.total_results).toBeGreaterThan(0);
    });
  });

  describe('POST /api/v1/appointments/:slot_id/book', () => {
    let slotId;

    beforeEach(async () => {
      const availability = await ProviderAvailability.create({
        provider_id: providerId,
        date: '2024-02-15',
        start_time: '09:00',
        end_time: '10:00',
        appointment_type: 'consultation',
        location: {
          type: 'clinic',
          address: '123 Medical Center Dr, New York, NY 10001'
        }
      });

      const slot = await AppointmentSlot.create({
        availability_id: availability.id,
        provider_id: providerId,
        slot_start_time: new Date('2024-02-15T09:00:00'),
        slot_end_time: new Date('2024-02-15T09:30:00'),
        appointment_type: 'consultation',
        status: 'available'
      });

      slotId = slot.id;
    });

    it('should book appointment successfully', async () => {
      const bookingData = {
        appointment_type: 'consultation'
      };

      const response = await request(app)
        .post(`/api/v1/appointments/${slotId}/book`)
        .set('Authorization', `Bearer ${patientToken}`)
        .send(bookingData);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.booking_reference).toBeDefined();
      expect(response.body.data.slot_id).toBe(slotId);
    });

    it('should not book already booked slot', async () => {
      // Book the slot first
      await AppointmentSlot.update(
        { status: 'booked', patient_id: patientId },
        { where: { id: slotId } }
      );

      const bookingData = {
        appointment_type: 'consultation'
      };

      const response = await request(app)
        .post(`/api/v1/appointments/${slotId}/book`)
        .set('Authorization', `Bearer ${patientToken}`)
        .send(bookingData);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should require patient authentication', async () => {
      const bookingData = {
        appointment_type: 'consultation'
      };

      const response = await request(app)
        .post(`/api/v1/appointments/${slotId}/book`)
        .send(bookingData);

      expect(response.status).toBe(401);
    });
  });

  describe('POST /api/v1/appointments/:slot_id/cancel', () => {
    let slotId;

    beforeEach(async () => {
      const availability = await ProviderAvailability.create({
        provider_id: providerId,
        date: '2024-02-15',
        start_time: '09:00',
        end_time: '10:00',
        appointment_type: 'consultation',
        location: {
          type: 'clinic',
          address: '123 Medical Center Dr, New York, NY 10001'
        }
      });

      const slot = await AppointmentSlot.create({
        availability_id: availability.id,
        provider_id: providerId,
        slot_start_time: new Date('2024-02-15T09:00:00'),
        slot_end_time: new Date('2024-02-15T09:30:00'),
        appointment_type: 'consultation',
        status: 'booked',
        patient_id: patientId
      });

      slotId = slot.id;
    });

    it('should cancel appointment successfully', async () => {
      const cancelData = {
        reason: 'Schedule conflict'
      };

      const response = await request(app)
        .post(`/api/v1/appointments/${slotId}/cancel`)
        .set('Authorization', `Bearer ${patientToken}`)
        .send(cancelData);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.cancellation_reason).toBe('Schedule conflict');
    });

    it('should not cancel appointment booked by different patient', async () => {
      // Create another patient
      const otherPatient = await Patient.create({
        first_name: 'Bob',
        last_name: 'Smith',
        email: 'bob.smith@test.com',
        phone_number: '+15551234568',
        password: await bcrypt.hash('TestPass123!', 12),
        date_of_birth: '1980-01-01',
        gender: 'male',
        verification_status: 'verified',
        is_active: true
      });

      const otherPatientToken = jwt.sign(
        { id: otherPatient.id, email: otherPatient.email, role: 'patient' },
        process.env.JWT_SECRET || 'test-secret',
        { expiresIn: '1h' }
      );

      const cancelData = {
        reason: 'Schedule conflict'
      };

      const response = await request(app)
        .post(`/api/v1/appointments/${slotId}/cancel`)
        .set('Authorization', `Bearer ${otherPatientToken}`)
        .send(cancelData);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/patient/appointments', () => {
    beforeEach(async () => {
      const availability = await ProviderAvailability.create({
        provider_id: providerId,
        date: '2024-02-15',
        start_time: '09:00',
        end_time: '10:00',
        appointment_type: 'consultation',
        location: {
          type: 'clinic',
          address: '123 Medical Center Dr, New York, NY 10001'
        }
      });

      await AppointmentSlot.create({
        availability_id: availability.id,
        provider_id: providerId,
        slot_start_time: new Date('2024-02-15T09:00:00'),
        slot_end_time: new Date('2024-02-15T09:30:00'),
        appointment_type: 'consultation',
        status: 'booked',
        patient_id: patientId
      });
    });

    it('should get patient appointments successfully', async () => {
      const response = await request(app)
        .get('/api/v1/patient/appointments')
        .set('Authorization', `Bearer ${patientToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.appointments).toHaveLength(1);
      expect(response.body.data.total).toBe(1);
    });

    it('should filter by status', async () => {
      const response = await request(app)
        .get('/api/v1/patient/appointments')
        .set('Authorization', `Bearer ${patientToken}`)
        .query({ status: 'booked' });

      expect(response.status).toBe(200);
      expect(response.body.data.appointments).toHaveLength(1);
    });
  });

  describe('GET /api/v1/provider/appointments', () => {
    beforeEach(async () => {
      const availability = await ProviderAvailability.create({
        provider_id: providerId,
        date: '2024-02-15',
        start_time: '09:00',
        end_time: '10:00',
        appointment_type: 'consultation',
        location: {
          type: 'clinic',
          address: '123 Medical Center Dr, New York, NY 10001'
        }
      });

      await AppointmentSlot.create({
        availability_id: availability.id,
        provider_id: providerId,
        slot_start_time: new Date('2024-02-15T09:00:00'),
        slot_end_time: new Date('2024-02-15T09:30:00'),
        appointment_type: 'consultation',
        status: 'booked',
        patient_id: patientId
      });
    });

    it('should get provider appointments successfully', async () => {
      const response = await request(app)
        .get('/api/v1/provider/appointments')
        .set('Authorization', `Bearer ${providerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.appointments).toHaveLength(1);
      expect(response.body.data.total).toBe(1);
    });

    it('should filter by status', async () => {
      const response = await request(app)
        .get('/api/v1/provider/appointments')
        .set('Authorization', `Bearer ${providerToken}`)
        .query({ status: 'booked' });

      expect(response.status).toBe(200);
      expect(response.body.data.appointments).toHaveLength(1);
    });
  });
}); 