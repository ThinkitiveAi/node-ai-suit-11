const request = require('supertest');
const app = require('../server');
const { getProviderModel } = require('../models/Provider');
const { getPatientModel } = require('../models/Patient');
const { getRefreshTokenModel } = require('../models/RefreshToken');
const bcrypt = require('bcryptjs');

// Helper function to add delay
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

describe('Comprehensive API Tests - Patient and Provider Registration & Login', () => {
  let testProvider;
  let testPatient;
  let providerAccessToken;
  let providerRefreshToken;
  let patientAccessToken;
  let patientRefreshToken;
  
  // Generate unique identifiers for this test run
  const timestamp = Date.now();
  
  const testProviderData = {
    first_name: 'Test',
    last_name: 'Provider',
    email: `test.provider.${timestamp}@clinic.com`,
    phone_number: `+1234567${timestamp.toString().slice(-4)}`,
    password: 'TestPassword123!',
    confirm_password: 'TestPassword123!',
    specialization: 'Cardiology',
    license_number: `TEST123456${timestamp.toString().slice(-4)}`,
    years_of_experience: 5,
    clinic_address: {
      street: '123 Test St',
      city: 'Test City',
      state: 'TS',
      zip: '12345'
    }
  };

  const testPatientData = {
    first_name: 'Test',
    last_name: 'Patient',
    email: `test.patient.${timestamp}@email.com`,
    phone_number: `+1234568${timestamp.toString().slice(-4)}`,
    password: 'TestPassword123!',
    confirm_password: 'TestPassword123!',
    date_of_birth: '1990-01-01',
    gender: 'male',
    blood_type: 'A+',
    emergency_contact_name: 'Emergency Contact',
    emergency_contact_relationship: 'Spouse',
    emergency_contact_phone: '+1234567890',
    address_street: '456 Patient St',
    address_city: 'Patient City',
    address_state: 'PC',
    address_zip: '54321'
  };

  afterAll(async () => {
    try {
      // Clean up test data
      const Provider = getProviderModel();
      const Patient = getPatientModel();
      const RefreshToken = getRefreshTokenModel();
      
      if (testProvider) {
        await RefreshToken.destroy({ where: { provider_id: testProvider.id } });
        await Provider.destroy({ where: { id: testProvider.id } });
      }
      
      if (testPatient) {
        await RefreshToken.destroy({ where: { patient_id: testPatient.id } });
        await Patient.destroy({ where: { id: testPatient.id } });
      }
    } catch (error) {
      console.error('Error cleaning up test data:', error);
    }
  });

  describe('Provider Registration and Login', () => {
    describe('POST /api/v1/provider/register', () => {
      it('should successfully register a new provider', async () => {
        const response = await request(app)
          .post('/api/v1/provider/register')
          .send(testProviderData)
          .expect(201);

        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe('Provider registered successfully');
        expect(response.body.data.provider).toBeDefined();
        expect(response.body.data.provider.email).toBe(testProviderData.email);
        expect(response.body.data.provider.verification_status).toBe('pending');
        expect(response.body.data.provider.is_active).toBe(true);

        // Verify data is inserted in database
        const Provider = getProviderModel();
        const dbProvider = await Provider.findOne({ where: { email: testProviderData.email } });
        expect(dbProvider).toBeDefined();
        expect(dbProvider.first_name).toBe(testProviderData.first_name);
        expect(dbProvider.last_name).toBe(testProviderData.last_name);
        expect(dbProvider.phone_number).toBe(testProviderData.phone_number);
        expect(dbProvider.specialization).toBe(testProviderData.specialization);
        expect(dbProvider.license_number).toBe(testProviderData.license_number);
        expect(dbProvider.years_of_experience).toBe(testProviderData.years_of_experience);
        expect(dbProvider.clinic_street).toBe(testProviderData.clinic_address.street);
        expect(dbProvider.clinic_city).toBe(testProviderData.clinic_address.city);
        expect(dbProvider.clinic_state).toBe(testProviderData.clinic_address.state);
        expect(dbProvider.clinic_zip).toBe(testProviderData.clinic_address.zip);

        testProvider = dbProvider;
      });

      it('should fail registration with duplicate email', async () => {
        await delay(1000); // Wait to avoid rate limiting
        
        const response = await request(app)
          .post('/api/v1/provider/register')
          .send(testProviderData)
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toContain('already exists');
      });

      it('should fail registration with invalid data', async () => {
        await delay(1000); // Wait to avoid rate limiting
        
        const invalidData = {
          ...testProviderData,
          email: 'invalid-email',
          phone_number: 'invalid-phone',
          password: 'weak'
        };

        const response = await request(app)
          .post('/api/v1/provider/register')
          .send(invalidData)
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.errors).toBeDefined();
        expect(response.body.errors.length).toBeGreaterThan(0);
      });
    });

    describe('POST /api/v1/auth/login (Provider)', () => {
      it('should fail login for unverified provider', async () => {
        const response = await request(app)
          .post('/api/v1/auth/login')
          .send({
            identifier: testProviderData.email,
            password: testProviderData.password
          })
          .expect(403);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toContain('unverified');
      });

      it('should fail login with wrong password', async () => {
        // First verify the provider
        const Provider = getProviderModel();
        await Provider.update(
          { verification_status: 'verified' },
          { where: { email: testProviderData.email } }
        );

        const response = await request(app)
          .post('/api/v1/auth/login')
          .send({
            identifier: testProviderData.email,
            password: 'WrongPassword123!'
          })
          .expect(401);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toContain('Invalid credentials');
      });

      it('should successfully login verified provider', async () => {
        const response = await request(app)
          .post('/api/v1/auth/login')
          .send({
            identifier: testProviderData.email,
            password: testProviderData.password
          })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe('Login successful');
        expect(response.body.data.access_token).toBeDefined();
        expect(response.body.data.refresh_token).toBeDefined();
        expect(response.body.data.provider).toBeDefined();
        expect(response.body.data.provider.email).toBe(testProviderData.email);

        providerAccessToken = response.body.data.access_token;
        providerRefreshToken = response.body.data.refresh_token;

        // Verify refresh token is stored in database
        const RefreshToken = getRefreshTokenModel();
        const dbRefreshToken = await RefreshToken.findOne({
          where: { provider_id: testProvider.id }
        });
        expect(dbRefreshToken).toBeDefined();
        expect(dbRefreshToken.is_revoked).toBe(false);
      });

      it('should login with phone number', async () => {
        const response = await request(app)
          .post('/api/v1/auth/login')
          .send({
            identifier: testProviderData.phone_number,
            password: testProviderData.password
          })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.access_token).toBeDefined();
      });
    });

    describe('GET /api/v1/provider/:id', () => {
      it('should get provider by ID with valid token', async () => {
        const response = await request(app)
          .get(`/api/v1/provider/${testProvider.id}`)
          .set('Authorization', `Bearer ${providerAccessToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.provider).toBeDefined();
        expect(response.body.data.provider.id).toBe(testProvider.id);
        expect(response.body.data.provider.email).toBe(testProviderData.email);
      });

      it('should fail without authentication', async () => {
        const response = await request(app)
          .get(`/api/v1/provider/${testProvider.id}`)
          .expect(401);

        expect(response.body.success).toBe(false);
      });
    });
  });

  describe('Patient Registration and Login', () => {
    describe('POST /api/v1/patient/register', () => {
      it('should successfully register a new patient', async () => {
        await delay(2000); // Wait to avoid rate limiting
        
        const response = await request(app)
          .post('/api/v1/patient/register')
          .send(testPatientData)
          .expect(201);

        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe('Patient registered successfully');
        expect(response.body.data.patient).toBeDefined();
        expect(response.body.data.patient.email).toBe(testPatientData.email);
        expect(response.body.data.patient.verification_status).toBe('pending');
        expect(response.body.data.patient.is_active).toBe(true);

        // Verify data is inserted in database
        const Patient = getPatientModel();
        const dbPatient = await Patient.findOne({ where: { email: testPatientData.email } });
        expect(dbPatient).toBeDefined();
        expect(dbPatient.first_name).toBe(testPatientData.first_name);
        expect(dbPatient.last_name).toBe(testPatientData.last_name);
        expect(dbPatient.phone_number).toBe(testPatientData.phone_number);
        expect(dbPatient.date_of_birth).toBe(testPatientData.date_of_birth);
        expect(dbPatient.gender).toBe(testPatientData.gender);
        expect(dbPatient.blood_type).toBe(testPatientData.blood_type);
        expect(dbPatient.emergency_contact_name).toBe(testPatientData.emergency_contact_name);
        expect(dbPatient.emergency_contact_relationship).toBe(testPatientData.emergency_contact_relationship);
        expect(dbPatient.emergency_contact_phone).toBe(testPatientData.emergency_contact_phone);
        expect(dbPatient.address_street).toBe(testPatientData.address_street);
        expect(dbPatient.address_city).toBe(testPatientData.address_city);
        expect(dbPatient.address_state).toBe(testPatientData.address_state);
        expect(dbPatient.address_zip).toBe(testPatientData.address_zip);

        testPatient = dbPatient;
      });

      it('should fail registration with duplicate email', async () => {
        await delay(1000); // Wait to avoid rate limiting
        
        const response = await request(app)
          .post('/api/v1/patient/register')
          .send(testPatientData)
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toContain('already exists');
      });

      it('should fail registration with invalid data', async () => {
        await delay(1000); // Wait to avoid rate limiting
        
        const invalidData = {
          ...testPatientData,
          email: 'invalid-email',
          phone_number: 'invalid-phone',
          password: 'weak',
          date_of_birth: '2025-01-01' // Future date
        };

        const response = await request(app)
          .post('/api/v1/patient/register')
          .send(invalidData)
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.errors).toBeDefined();
        expect(response.body.errors.length).toBeGreaterThan(0);
      });
    });

    describe('POST /api/v1/auth/patient/login', () => {
      it('should fail login for unverified patient', async () => {
        const response = await request(app)
          .post('/api/v1/auth/patient/login')
          .send({
            identifier: testPatientData.email,
            password: testPatientData.password
          })
          .expect(403);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toContain('unverified');
      });

      it('should fail login with wrong password', async () => {
        // First verify the patient
        const Patient = getPatientModel();
        await Patient.update(
          { verification_status: 'verified' },
          { where: { email: testPatientData.email } }
        );

        const response = await request(app)
          .post('/api/v1/auth/patient/login')
          .send({
            identifier: testPatientData.email,
            password: 'WrongPassword123!'
          })
          .expect(401);

        expect(response.body.success).toBe(false);
        expect(response.body.message).toContain('Invalid credentials');
      });

      it('should successfully login verified patient', async () => {
        const response = await request(app)
          .post('/api/v1/auth/patient/login')
          .send({
            identifier: testPatientData.email,
            password: testPatientData.password
          })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe('Login successful');
        expect(response.body.data.access_token).toBeDefined();
        expect(response.body.data.refresh_token).toBeDefined();
        expect(response.body.data.patient).toBeDefined();
        expect(response.body.data.patient.email).toBe(testPatientData.email);

        patientAccessToken = response.body.data.access_token;
        patientRefreshToken = response.body.data.refresh_token;

        // Verify refresh token is stored in database
        const RefreshToken = getRefreshTokenModel();
        const dbRefreshToken = await RefreshToken.findOne({
          where: { patient_id: testPatient.id }
        });
        expect(dbRefreshToken).toBeDefined();
        expect(dbRefreshToken.is_revoked).toBe(false);
      });

      it('should login with phone number', async () => {
        const response = await request(app)
          .post('/api/v1/auth/patient/login')
          .send({
            identifier: testPatientData.phone_number,
            password: testPatientData.password
          })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.access_token).toBeDefined();
      });
    });

    describe('GET /api/v1/patient/:id', () => {
      it('should get patient by ID with valid token', async () => {
        const response = await request(app)
          .get(`/api/v1/patient/${testPatient.id}`)
          .set('Authorization', `Bearer ${patientAccessToken}`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.patient).toBeDefined();
        expect(response.body.data.patient.id).toBe(testPatient.id);
        expect(response.body.data.patient.email).toBe(testPatientData.email);
      });

      it('should fail without authentication', async () => {
        const response = await request(app)
          .get(`/api/v1/patient/${testPatient.id}`)
          .expect(401);

        expect(response.body.success).toBe(false);
      });
    });
  });

  describe('Token Management', () => {
    describe('POST /api/v1/auth/refresh', () => {
      it('should refresh provider access token', async () => {
        const response = await request(app)
          .post('/api/v1/auth/refresh')
          .send({
            refresh_token: providerRefreshToken
          })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe('Token refreshed successfully');
        expect(response.body.data.access_token).toBeDefined();
        expect(response.body.data.refresh_token).toBeDefined();
        expect(response.body.data.access_token).not.toBe(providerAccessToken);
        expect(response.body.data.refresh_token).not.toBe(providerRefreshToken);

        providerAccessToken = response.body.data.access_token;
        providerRefreshToken = response.body.data.refresh_token;
      });

      it('should refresh patient access token', async () => {
        const response = await request(app)
          .post('/api/v1/auth/refresh')
          .send({
            refresh_token: patientRefreshToken
          })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.access_token).toBeDefined();
        expect(response.body.data.refresh_token).toBeDefined();

        patientAccessToken = response.body.data.access_token;
        patientRefreshToken = response.body.data.refresh_token;
      });
    });

    describe('POST /api/v1/auth/logout', () => {
      it('should logout provider', async () => {
        const response = await request(app)
          .post('/api/v1/auth/logout')
          .send({
            refresh_token: providerRefreshToken
          })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe('Logout successful');

        // Verify refresh token is revoked in database
        const RefreshToken = getRefreshTokenModel();
        const dbRefreshToken = await RefreshToken.findOne({
          where: { provider_id: testProvider.id }
        });
        expect(dbRefreshToken.is_revoked).toBe(true);
      });

      it('should logout patient', async () => {
        const response = await request(app)
          .post('/api/v1/auth/logout')
          .send({
            refresh_token: patientRefreshToken
          })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.message).toBe('Logout successful');

        // Verify refresh token is revoked in database
        const RefreshToken = getRefreshTokenModel();
        const dbRefreshToken = await RefreshToken.findOne({
          where: { patient_id: testPatient.id }
        });
        expect(dbRefreshToken.is_revoked).toBe(true);
      });
    });
  });

  describe('Health Check Endpoints', () => {
    it('should check server health', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body.status).toBe('OK');
      expect(response.body.timestamp).toBeDefined();
      expect(response.body.uptime).toBeDefined();
    });

    it('should check provider service health', async () => {
      const response = await request(app)
        .get('/api/v1/provider/health')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Provider service is healthy');
      expect(response.body.data.service).toBe('provider-registration');
    });

    it('should check patient service health', async () => {
      const response = await request(app)
        .get('/api/v1/patient/health')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Patient service is healthy');
      expect(response.body.data.service).toBe('patient-registration');
    });
  });

  describe('Data Retrieval', () => {
    it('should get all providers', async () => {
      const response = await request(app)
        .get('/api/v1/provider')
        .set('Authorization', `Bearer ${providerAccessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.providers).toBeDefined();
      expect(Array.isArray(response.body.data.providers)).toBe(true);
      expect(response.body.data.pagination).toBeDefined();
    });

    it('should get all patients', async () => {
      const response = await request(app)
        .get('/api/v1/patient')
        .set('Authorization', `Bearer ${patientAccessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.patients).toBeDefined();
      expect(Array.isArray(response.body.data.patients)).toBe(true);
      expect(response.body.data.pagination).toBeDefined();
    });

    it('should get provider specializations', async () => {
      const response = await request(app)
        .get('/api/v1/provider/specializations')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data.length).toBeGreaterThan(0);
    });
  });
}); 