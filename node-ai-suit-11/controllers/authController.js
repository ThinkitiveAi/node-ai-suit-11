const { asyncHandler } = require('../middlewares/errorHandler');
const { logger } = require('../utils/logger');
const {
  authenticateProvider,
  authenticatePatient,
  refreshAccessToken,
  logoutProvider,
  logoutPatient,
  logoutAllSessions
} = require('../services/authService');

/**
 * Provider login controller
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const loginController = asyncHandler(async (req, res) => {
  const { identifier, password, remember_me = false } = req.body;
  const userAgent = req.get('User-Agent') || '';
  const ipAddress = req.ip || req.connection.remoteAddress || '';

  // Validate required fields
  if (!identifier || !password) {
    return res.status(400).json({
      success: false,
      message: 'Identifier and password are required',
      error_code: 'MISSING_CREDENTIALS',
      errors: [
        {
          field: !identifier ? 'identifier' : 'password',
          message: !identifier ? 'Identifier is required' : 'Password is required'
        }
      ]
    });
  }

  // Validate identifier format (email or phone)
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phoneRegex = /^\+?[1-9]\d{1,14}$/;
  
  if (!emailRegex.test(identifier) && !phoneRegex.test(identifier)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid identifier format',
      error_code: 'INVALID_IDENTIFIER',
      errors: [
        {
          field: 'identifier',
          message: 'Identifier must be a valid email address or phone number'
        }
      ]
    });
  }

  // Validate password
  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      message: 'Password must be at least 8 characters long',
      error_code: 'INVALID_PASSWORD',
      errors: [
        {
          field: 'password',
          message: 'Password must be at least 8 characters long'
        }
      ]
    });
  }

  // Authenticate provider
  const result = await authenticateProvider(identifier, password, remember_me, userAgent, ipAddress);

  // Set appropriate status code
  res.status(result.statusCode).json({
    success: result.success,
    message: result.message,
    ...(result.error_code && { error_code: result.error_code }),
    ...(result.data && { data: result.data })
  });
});

/**
 * Refresh access token controller
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const refreshTokenController = asyncHandler(async (req, res) => {
  const { refresh_token } = req.body;
  const userAgent = req.get('User-Agent') || '';
  const ipAddress = req.ip || req.connection.remoteAddress || '';

  // Validate refresh token
  if (!refresh_token) {
    return res.status(400).json({
      success: false,
      message: 'Refresh token is required',
      error_code: 'MISSING_REFRESH_TOKEN',
      errors: [
        {
          field: 'refresh_token',
          message: 'Refresh token is required'
        }
      ]
    });
  }

  // Refresh access token
  const result = await refreshAccessToken(refresh_token, userAgent, ipAddress);

  res.status(result.statusCode).json({
    success: result.success,
    message: result.message,
    ...(result.error_code && { error_code: result.error_code }),
    ...(result.data && { data: result.data })
  });
});

/**
 * Logout controller
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const logoutController = asyncHandler(async (req, res) => {
  const { refresh_token } = req.body;
  const ipAddress = req.ip || req.connection.remoteAddress || '';

  // Validate refresh token
  if (!refresh_token) {
    return res.status(400).json({
      success: false,
      message: 'Refresh token is required',
      error_code: 'MISSING_REFRESH_TOKEN',
      errors: [
        {
          field: 'refresh_token',
          message: 'Refresh token is required'
        }
      ]
    });
  }

  // Logout provider
  const result = await logoutProvider(refresh_token, ipAddress);

  res.status(result.statusCode).json({
    success: result.success,
    message: result.message,
    ...(result.error_code && { error_code: result.error_code })
  });
});

/**
 * Logout from all sessions controller
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const logoutAllController = asyncHandler(async (req, res) => {
  const providerId = req.provider?.id || req.provider?._id;
  const ipAddress = req.ip || req.connection.remoteAddress || '';

  if (!providerId) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
      error_code: 'UNAUTHORIZED'
    });
  }

  // Logout from all sessions
  const result = await logoutAllSessions(providerId, ipAddress);

  res.status(result.statusCode).json({
    success: result.success,
    message: result.message,
    ...(result.error_code && { error_code: result.error_code })
  });
});

/**
 * Get current provider profile controller
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getProfileController = asyncHandler(async (req, res) => {
  const provider = req.provider;

  if (!provider) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
      error_code: 'UNAUTHORIZED'
    });
  }

  // Handle clinic_address for different database types
  let clinicAddress;
  const dbType = process.env.DB_TYPE || 'mongodb';
  
  if (dbType === 'mongodb') {
    // MongoDB stores clinic_address as a nested object
    clinicAddress = provider.clinic_address;
  } else {
    // Sequelize stores clinic address as separate fields
    clinicAddress = {
      street: provider.clinic_street,
      city: provider.clinic_city,
      state: provider.clinic_state,
      zip: provider.clinic_zip
    };
  }

  // Return provider profile (excluding sensitive data)
  const profile = {
    id: provider.id || provider._id,
    first_name: provider.first_name,
    last_name: provider.last_name,
    email: provider.email,
    phone_number: provider.phone_number,
    specialization: provider.specialization,
    license_number: provider.license_number,
    years_of_experience: provider.years_of_experience,
    clinic_address: clinicAddress,
    verification_status: provider.verification_status,
    is_active: provider.is_active,
    last_login: provider.last_login,
    login_count: provider.login_count,
    created_at: provider.created_at,
    updated_at: provider.updated_at
  };

  res.status(200).json({
    success: true,
    message: 'Profile retrieved successfully',
    data: profile
  });
});

/**
 * Patient login controller
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const patientLoginController = asyncHandler(async (req, res) => {
  const { identifier, password, remember_me = false } = req.body;
  const userAgent = req.get('User-Agent') || '';
  const ipAddress = req.ip || req.connection.remoteAddress || '';

  // Validate required fields
  if (!identifier || !password) {
    return res.status(400).json({
      success: false,
      message: 'Identifier and password are required',
      error_code: 'MISSING_CREDENTIALS',
      errors: [
        {
          field: !identifier ? 'identifier' : 'password',
          message: !identifier ? 'Identifier is required' : 'Password is required'
        }
      ]
    });
  }

  // Validate identifier format (email or phone)
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phoneRegex = /^\+?[1-9]\d{1,14}$/;
  
  if (!emailRegex.test(identifier) && !phoneRegex.test(identifier)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid identifier format',
      error_code: 'INVALID_IDENTIFIER',
      errors: [
        {
          field: 'identifier',
          message: 'Identifier must be a valid email address or phone number'
        }
      ]
    });
  }

  // Validate password
  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      message: 'Password must be at least 8 characters long',
      error_code: 'INVALID_PASSWORD',
      errors: [
        {
          field: 'password',
          message: 'Password must be at least 8 characters long'
        }
      ]
    });
  }

  // Authenticate patient
  const result = await authenticatePatient(identifier, password, remember_me, userAgent, ipAddress);

  // Set appropriate status code
  res.status(result.statusCode).json({
    success: result.success,
    message: result.message,
    ...(result.error_code && { error_code: result.error_code }),
    ...(result.data && { data: result.data })
  });
});

/**
 * Patient logout controller
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const patientLogoutController = asyncHandler(async (req, res) => {
  const { refresh_token } = req.body;
  const ipAddress = req.ip || req.connection.remoteAddress || '';

  // Validate refresh token
  if (!refresh_token) {
    return res.status(400).json({
      success: false,
      message: 'Refresh token is required',
      error_code: 'MISSING_REFRESH_TOKEN',
      errors: [
        {
          field: 'refresh_token',
          message: 'Refresh token is required'
        }
      ]
    });
  }

  // Logout patient
  const result = await logoutPatient(refresh_token, ipAddress);

  res.status(result.statusCode).json({
    success: result.success,
    message: result.message,
    ...(result.error_code && { error_code: result.error_code })
  });
});

/**
 * Get current patient profile controller
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
const getPatientProfileController = asyncHandler(async (req, res) => {
  const patient = req.patient;

  if (!patient) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
      error_code: 'UNAUTHORIZED'
    });
  }

  // Handle address for different database types
  let address;
  const dbType = process.env.DB_TYPE || 'mysql';
  
  if (dbType === 'mongodb') {
    // MongoDB stores address as a nested object
    address = patient.address;
  } else {
    // Sequelize stores address as separate fields
    address = {
      street: patient.address_street,
      city: patient.address_city,
      state: patient.address_state,
      zip: patient.address_zip
    };
  }

  // Handle emergency contact for different database types
  let emergencyContact;
  if (dbType === 'mongodb') {
    emergencyContact = patient.emergency_contact;
  } else {
    emergencyContact = {
      name: patient.emergency_contact_name,
      relationship: patient.emergency_contact_relationship,
      phone: patient.emergency_contact_phone
    };
  }

  // Handle medical history for different database types
  let medicalHistory;
  if (dbType === 'mongodb') {
    medicalHistory = patient.medical_history;
  } else {
    medicalHistory = {
      allergies: patient.allergies || [],
      conditions: patient.medical_conditions || [],
      medications: patient.medications || []
    };
  }

  // Handle insurance info for different database types
  let insuranceInfo;
  if (dbType === 'mongodb') {
    insuranceInfo = patient.insurance_info;
  } else {
    insuranceInfo = {
      provider: patient.insurance_provider,
      policy_number: patient.insurance_policy_number,
      group_number: patient.insurance_group_number
    };
  }

  // Return patient profile (excluding sensitive data)
  const profile = {
    id: patient.id || patient._id,
    first_name: patient.first_name,
    last_name: patient.last_name,
    email: patient.email,
    phone_number: patient.phone_number,
    date_of_birth: patient.date_of_birth,
    gender: patient.gender,
    blood_type: patient.blood_type,
    emergency_contact: emergencyContact,
    address: address,
    medical_history: medicalHistory,
    insurance_info: insuranceInfo,
    verification_status: patient.verification_status,
    is_active: patient.is_active,
    last_login: patient.last_login,
    login_count: patient.login_count,
    created_at: patient.created_at,
    updated_at: patient.updated_at
  };

  res.status(200).json({
    success: true,
    message: 'Profile retrieved successfully',
    data: profile
  });
});

module.exports = {
  loginController,
  patientLoginController,
  refreshTokenController,
  logoutController,
  patientLogoutController,
  logoutAllController,
  getProfileController,
  getPatientProfileController
}; 