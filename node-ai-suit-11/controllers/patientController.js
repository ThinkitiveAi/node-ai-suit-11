const { logger } = require('../utils/logger');
const { registerPatient, getPatientById, getAllPatients } = require('../services/patientService');
const { asyncHandler } = require('../middlewares/errorHandler');

/**
 * Register a new patient
 * POST /api/v1/patient/register
 */
const registerPatientController = asyncHandler(async (req, res) => {
  const { ip, body } = req;

  // Log registration attempt
  logger.info('Patient registration attempt', {
    ip,
    email: body.email,
    userAgent: req.get('User-Agent')
  });

  // Call service to register patient
  const result = await registerPatient(body);

  // Send response based on result
  res.status(result.statusCode).json({
    success: result.success,
    message: result.message,
    ...(result.data && { data: result.data }),
    ...(result.errors && { errors: result.errors })
  });
});

/**
 * Get patient by ID
 * GET /api/v1/patient/:id
 */
const getPatientByIdController = asyncHandler(async (req, res) => {
  const { id } = req.params;

  logger.debug('Getting patient by ID', { patientId: id });

  const patient = await getPatientById(id);

  if (!patient) {
    return res.status(404).json({
      success: false,
      message: 'Patient not found',
      errors: [{ field: 'id', message: 'Patient with this ID does not exist' }]
    });
  }

  res.status(200).json({
    success: true,
    message: 'Patient retrieved successfully',
    data: patient
  });
});

/**
 * Get all patients with pagination and filters
 * GET /api/v1/patient
 */
const getAllPatientsController = asyncHandler(async (req, res) => {
  const { page, limit, status, search, gender, blood_type } = req.query;

  logger.debug('Getting all patients', {
    page,
    limit,
    status,
    search,
    gender,
    blood_type
  });

  const options = {
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 10,
    status,
    search,
    gender,
    blood_type
  };

  const result = await getAllPatients(options);

  res.status(200).json({
    success: true,
    message: 'Patients retrieved successfully',
    data: result.patients,
    pagination: result.pagination
  });
});

/**
 * Verify email token
 * POST /api/v1/patient/verify-email
 */
const verifyEmailController = asyncHandler(async (req, res) => {
  const { token } = req.body;

  if (!token) {
    return res.status(400).json({
      success: false,
      message: 'Verification token is required',
      errors: [{ field: 'token', message: 'Verification token is required' }]
    });
  }

  try {
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.type !== 'email_verification') {
      return res.status(400).json({
        success: false,
        message: 'Invalid token type',
        errors: [{ field: 'token', message: 'Invalid verification token' }]
      });
    }

    const { updateVerificationStatus, getPatientById } = require('../services/patientService');
    const { sendWelcomeEmail } = require('../utils/emailUtils');

    // Get the patient ID from the token (handle both providerId and patientId field names)
    const patientId = decoded.patientId || decoded.providerId;

    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification token',
        errors: [{ field: 'token', message: 'Invalid verification token' }]
      });
    }

    // Update verification status
    const updated = await updateVerificationStatus(patientId, 'verified');

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found',
        errors: [{ field: 'token', message: 'Invalid verification token' }]
      });
    }

    // Get patient details for welcome email
    const patient = await getPatientById(patientId);
    
    if (patient) {
      // Send welcome email
      await sendWelcomeEmail(patient.email, patient.first_name, 'patient');
    }

    logger.info('Email verified successfully', {
      patientId: patientId,
      email: decoded.email
    });

    res.status(200).json({
      success: true,
      message: 'Email verified successfully. Welcome to Health First!',
      data: {
        patient_id: patientId,
        email: decoded.email,
        verification_status: 'verified'
      }
    });

  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(400).json({
        success: false,
        message: 'Verification token has expired',
        errors: [{ field: 'token', message: 'Verification token has expired. Please request a new one.' }]
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification token',
        errors: [{ field: 'token', message: 'Invalid verification token' }]
      });
    }

    logger.error('Error verifying email:', error);
    
    res.status(500).json({
      success: false,
      message: 'Error verifying email',
      errors: [{ field: 'server', message: 'An error occurred during verification' }]
    });
  }
});

/**
 * Resend verification email
 * POST /api/v1/patient/resend-verification
 */
const resendVerificationController = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return res.status(400).json({
      success: false,
      message: 'Email is required',
      errors: [{ field: 'email', message: 'Email is required' }]
    });
  }

  const { getPatientByEmail } = require('../services/patientService');
  const { generateVerificationToken, sendVerificationEmail } = require('../utils/emailUtils');

  // Get patient by email
  const patient = await getPatientByEmail(email);

  if (!patient) {
    return res.status(404).json({
      success: false,
      message: 'Patient not found',
      errors: [{ field: 'email', message: 'No patient found with this email' }]
    });
  }

  if (patient.verification_status === 'verified') {
    return res.status(400).json({
      success: false,
      message: 'Email already verified',
      errors: [{ field: 'email', message: 'This email is already verified' }]
    });
  }

  // Generate new verification token
  const verificationToken = generateVerificationToken(patient.email, patient.id || patient._id);

  // Send verification email
  const emailSent = await sendVerificationEmail(
    patient.email,
    patient.first_name,
    verificationToken,
    'patient'
  );

  if (!emailSent) {
    return res.status(500).json({
      success: false,
      message: 'Failed to send verification email',
      errors: [{ field: 'email', message: 'Failed to send verification email. Please try again later.' }]
    });
  }

  logger.info('Verification email resent', {
    patientId: patient.id || patient._id,
    email: patient.email
  });

  res.status(200).json({
    success: true,
    message: 'Verification email sent successfully',
    data: {
      email: patient.email
    }
  });
});

/**
 * Health check for patient endpoints
 * GET /api/v1/patient/health
 */
const patientHealthController = asyncHandler(async (req, res) => {
  const { patientHealthCheck } = require('../services/patientService');
  
  const healthStatus = await patientHealthCheck();
  
  res.status(healthStatus.success ? 200 : 503).json({
    success: healthStatus.success,
    message: healthStatus.message,
    data: healthStatus.data
  });
});

module.exports = {
  registerPatientController,
  getPatientByIdController,
  getAllPatientsController,
  verifyEmailController,
  resendVerificationController,
  patientHealthController
}; 