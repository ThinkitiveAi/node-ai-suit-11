const { logger } = require('../utils/logger');
const { registerProvider, getProviderById, getAllProviders } = require('../services/providerService');
const { getValidSpecializations } = require('../services/validationService');
const { asyncHandler } = require('../middlewares/errorHandler');

/**
 * Register a new healthcare provider
 * POST /api/v1/provider/register
 */
const registerProviderController = asyncHandler(async (req, res) => {
  const { ip, body } = req;

  // Log registration attempt
  logger.info('Provider registration attempt', {
    ip,
    email: body.email,
    userAgent: req.get('User-Agent')
  });

  // Call service to register provider
  const result = await registerProvider(body);

  // Send response based on result
  res.status(result.statusCode).json({
    success: result.success,
    message: result.message,
    ...(result.data && { data: result.data }),
    ...(result.errors && { errors: result.errors })
  });
});

/**
 * Get provider by ID
 * GET /api/v1/provider/:id
 */
const getProviderByIdController = asyncHandler(async (req, res) => {
  const { id } = req.params;

  logger.debug('Getting provider by ID', { providerId: id });

  const provider = await getProviderById(id);

  if (!provider) {
    return res.status(404).json({
      success: false,
      message: 'Provider not found',
      errors: [{ field: 'id', message: 'Provider with this ID does not exist' }]
    });
  }

  res.status(200).json({
    success: true,
    message: 'Provider retrieved successfully',
    data: provider
  });
});

/**
 * Get all providers with pagination and filters
 * GET /api/v1/provider
 */
const getAllProvidersController = asyncHandler(async (req, res) => {
  const { page, limit, status, specialization, search } = req.query;

  logger.debug('Getting all providers', {
    page,
    limit,
    status,
    specialization,
    search
  });

  const options = {
    page: parseInt(page) || 1,
    limit: parseInt(limit) || 10,
    status,
    specialization,
    search
  };

  const result = await getAllProviders(options);

  res.status(200).json({
    success: true,
    message: 'Providers retrieved successfully',
    data: result.providers,
    pagination: result.pagination
  });
});

/**
 * Get valid specializations
 * GET /api/v1/provider/specializations
 */
const getSpecializationsController = asyncHandler(async (req, res) => {
  logger.debug('Getting valid specializations');

  const specializations = getValidSpecializations();

  res.status(200).json({
    success: true,
    message: 'Specializations retrieved successfully',
    data: specializations
  });
});

/**
 * Verify email token
 * POST /api/v1/provider/verify-email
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

    const { updateVerificationStatus, getProviderById } = require('../services/providerService');
    const { sendWelcomeEmail } = require('../utils/emailUtils');

    // Update verification status
    const updated = await updateVerificationStatus(decoded.providerId, 'verified');

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Provider not found',
        errors: [{ field: 'token', message: 'Invalid verification token' }]
      });
    }

    // Get provider details for welcome email
    const provider = await getProviderById(decoded.providerId);
    
    if (provider) {
      // Send welcome email
      await sendWelcomeEmail(provider.email, provider.first_name);
    }

    logger.info('Email verified successfully', {
      providerId: decoded.providerId,
      email: decoded.email
    });

    res.status(200).json({
      success: true,
      message: 'Email verified successfully. Welcome to Health First!',
      data: {
        provider_id: decoded.providerId,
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
 * POST /api/v1/provider/resend-verification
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

  const { getProviderByEmail } = require('../services/providerService');
  const { generateVerificationToken, sendVerificationEmail } = require('../utils/emailUtils');

  // Get provider by email
  const provider = await getProviderByEmail(email);

  if (!provider) {
    return res.status(404).json({
      success: false,
      message: 'Provider not found',
      errors: [{ field: 'email', message: 'No provider found with this email' }]
    });
  }

  if (provider.verification_status === 'verified') {
    return res.status(400).json({
      success: false,
      message: 'Email already verified',
      errors: [{ field: 'email', message: 'This email is already verified' }]
    });
  }

  // Generate new verification token
  const verificationToken = generateVerificationToken(provider.email, provider._id || provider.id);

  // Send verification email
  const emailSent = await sendVerificationEmail(
    provider.email,
    provider.first_name,
    verificationToken
  );

  if (!emailSent) {
    return res.status(500).json({
      success: false,
      message: 'Failed to send verification email',
      errors: [{ field: 'email', message: 'Failed to send verification email. Please try again later.' }]
    });
  }

  logger.info('Verification email resent', {
    providerId: provider._id || provider.id,
    email: provider.email
  });

  res.status(200).json({
    success: true,
    message: 'Verification email sent successfully',
    data: {
      email: provider.email
    }
  });
});

/**
 * Health check for provider endpoints
 * GET /api/v1/provider/health
 */
const providerHealthController = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Provider service is healthy',
    data: {
      timestamp: new Date().toISOString(),
      service: 'provider-registration',
      version: '1.0.0'
    }
  });
});

module.exports = {
  registerProviderController,
  getProviderByIdController,
  getAllProvidersController,
  getSpecializationsController,
  verifyEmailController,
  resendVerificationController,
  providerHealthController
}; 