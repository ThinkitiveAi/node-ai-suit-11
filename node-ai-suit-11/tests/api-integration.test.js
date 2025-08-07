const request = require('supertest');
const app = require('../server');
const { getProviderModel } = require('../models/Provider');
const { getPatientModel } = require('../models/Patient');
const { getRefreshTokenModel } = require('../models/RefreshToken');

describe('API Integration Tests - Patient and Provider Registration & Login', () => {
  let testProvider;
  let testPatient;
  let providerAccessToken;
  let patientAccessToken;
  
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
    license_number: `LIC${timestamp}`,
    years_of_experience: 5,
    clinic_address: {
      street: '123 Medical Center Dr',
      city: 'Healthcare City',
      state: 'HC',
      zip: '12345'
    }
  };

  const testPatientData = {
    first_name: 'Test',
    last_name: 'Patient',
    email: `test.patient.${timestamp}@email.com`,
    phone_number: `+1987654${timestamp.toString().slice(-4)}`,
    password: 'TestPassword123!',
    confirm_password: 'TestPassword123!',
    date_of_birth: '1990-01-01',
    gender: 'male',
    blood_type: 'O+',
    emergency_contact: {
      name: 'Emergency Contact',
      relationship: 'Spouse',
      phone: '+15551234567'
    },
    address: {
      street: '456 Patient Ave',
      city: 'Patient City',
      state: 'PC',
      zip: '54321'
    },
    allergies: ['Penicillin'],
    medical_conditions: ['Hypertension'],
    medications: ['Lisinopril'],
    insurance_provider: 'Test Insurance',
    insurance_policy_number: 'POL123456',
    insurance_group_number: 'GRP789'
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
    it('should successfully register a new provider', async () => {
      const response = await request(app)
        .post('/api/v1/provider/register')
        .send(testProviderData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('Provider registered successfully');
      expect(response.body.data.provider_id).toBeDefined();
      expect(response.body.data.email).toBe(testProviderData.email);
      expect(response.body.data.verification_status).toBe('pending');

      // Store provider data for later tests
      testProvider = {
        id: response.body.data.provider_id,
        email: response.body.data.email
      };
    });

    it('should fail login for unverified provider', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          identifier: testProviderData.email,
          password: testProviderData.password
        })
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('not verified');
    });

    it('should successfully login verified provider', async () => {
      // First, we need to verify the provider by updating the database
      const Provider = getProviderModel();
      await Provider.update(
        { verification_status: 'verified' },
        { where: { id: testProvider.id } }
      );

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
      expect(response.body.data.user).toBeDefined();

      providerAccessToken = response.body.data.access_token;

      // Verify refresh token in database
      const RefreshToken = getRefreshTokenModel();
      const dbRefreshToken = await RefreshToken.findOne({
        where: { provider_id: testProvider.id }
      });
      expect(dbRefreshToken).toBeDefined();
      expect(dbRefreshToken.is_revoked).toBe(false);
    });

    it('should get provider by ID with valid token', async () => {
      const response = await request(app)
        .get(`/api/v1/provider/${testProvider.id}`)
        .set('Authorization', `Bearer ${providerAccessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.email).toBe(testProviderData.email);
    });
  });

  describe('Patient Registration and Login', () => {
    it('should successfully register a new patient', async () => {
      const response = await request(app)
        .post('/api/v1/patient/register')
        .send(testPatientData)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('Patient registered successfully');
      expect(response.body.data.patient_id).toBeDefined();
      expect(response.body.data.email).toBe(testPatientData.email);
      expect(response.body.data.verification_status).toBe('pending');

      // Store patient data for later tests
      testPatient = {
        id: response.body.data.patient_id,
        email: response.body.data.email
      };
    });

    it('should fail login for unverified patient', async () => {
      const response = await request(app)
        .post('/api/v1/auth/patient/login')
        .send({
          identifier: testPatientData.email,
          password: testPatientData.password
        })
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('not verified');
    });

    it('should successfully login verified patient', async () => {
      // First, we need to verify the patient by updating the database
      const Patient = getPatientModel();
      await Patient.update(
        { verification_status: 'verified' },
        { where: { id: testPatient.id } }
      );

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
      expect(response.body.data.user).toBeDefined();

      patientAccessToken = response.body.data.access_token;
    });

    it('should get patient by ID with valid token', async () => {
      const response = await request(app)
        .get(`/api/v1/patient/${testPatient.id}`)
        .set('Authorization', `Bearer ${patientAccessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.email).toBe(testPatientData.email);
    });
  });

  describe('Health Check Endpoints', () => {
    it('should check server health', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.body.status).toBe('ok');
      expect(response.body.timestamp).toBeDefined();
    });

    it('should check provider service health', async () => {
      const response = await request(app)
        .get('/api/v1/provider/health')
        .expect(200);

      expect(response.body.status).toBe('ok');
      expect(response.body.service).toBe('provider-service');
    });

    it('should check patient service health', async () => {
      const response = await request(app)
        .get('/api/v1/patient/health')
        .expect(200);

      expect(response.body.status).toBe('ok');
      expect(response.body.service).toBe('patient-service');
    });
  });

  describe('Data Retrieval', () => {
    it('should get provider specializations', async () => {
      const response = await request(app)
        .get('/api/v1/provider/specializations')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should get all providers with authentication', async () => {
      const response = await request(app)
        .get('/api/v1/provider')
        .set('Authorization', `Bearer ${providerAccessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should get all patients with authentication', async () => {
      const response = await request(app)
        .get('/api/v1/patient')
        .set('Authorization', `Bearer ${patientAccessToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });

  describe('Database Verification', () => {
    it('should verify provider data in database', async () => {
      const Provider = getProviderModel();
      const dbProvider = await Provider.findOne({
        where: { id: testProvider.id }
      });
      
      expect(dbProvider).toBeDefined();
      expect(dbProvider.email).toBe(testProviderData.email);
      expect(dbProvider.first_name).toBe(testProviderData.first_name);
      expect(dbProvider.last_name).toBe(testProviderData.last_name);
      expect(dbProvider.phone_number).toBe(testProviderData.phone_number);
      expect(dbProvider.verification_status).toBe('verified');
      expect(dbProvider.is_active).toBe(true);
    });

    it('should verify patient data in database', async () => {
      const Patient = getPatientModel();
      const dbPatient = await Patient.findOne({
        where: { id: testPatient.id }
      });
      
      expect(dbPatient).toBeDefined();
      expect(dbPatient.email).toBe(testPatientData.email);
      expect(dbPatient.first_name).toBe(testPatientData.first_name);
      expect(dbPatient.last_name).toBe(testPatientData.last_name);
      expect(dbPatient.phone_number).toBe(testPatientData.phone_number);
      expect(dbPatient.verification_status).toBe('verified');
      expect(dbPatient.is_active).toBe(true);
    });

    it('should verify refresh tokens in database', async () => {
      const RefreshToken = getRefreshTokenModel();
      
      // Check provider refresh token
      const providerRefreshToken = await RefreshToken.findOne({
        where: { provider_id: testProvider.id }
      });
      expect(providerRefreshToken).toBeDefined();
      expect(providerRefreshToken.is_revoked).toBe(false);

      // Check patient refresh token
      const patientRefreshToken = await RefreshToken.findOne({
        where: { patient_id: testPatient.id }
      });
      expect(patientRefreshToken).toBeDefined();
      expect(patientRefreshToken.is_revoked).toBe(false);
    });
  });
}); 