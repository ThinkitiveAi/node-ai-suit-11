const bcrypt = require('bcryptjs');
const { logger } = require('../utils/logger');
const { generateTokenPair, verifyRefreshToken } = require('../utils/jwtUtils');
const { verifyPassword } = require('../utils/passwordUtils');
const { getProviderModel } = require('../models/Provider');
const { getPatientModel } = require('../models/Patient');
const { getRefreshTokenModel } = require('../models/RefreshToken');
const { Op } = require('sequelize');

/**
 * Authenticate provider with email/phone and password
 * @param {string} identifier - Email or phone number
 * @param {string} password - Password
 * @param {boolean} rememberMe - Whether to extend token expiry
 * @param {string} userAgent - User agent string
 * @param {string} ipAddress - IP address
 * @returns {Promise<Object>} - Authentication result
 */
const authenticateProvider = async (identifier, password, rememberMe = false, userAgent = '', ipAddress = '') => {
  try {
    const dbType = process.env.DB_TYPE || 'mongodb';
    const Provider = getProviderModel();

    // Find provider by email or phone number
    let provider;
    if (dbType === 'mongodb') {
      provider = await Provider.findOne({
        $or: [
          { email: identifier.toLowerCase() },
          { phone_number: identifier }
        ]
      });
    } else {
      provider = await Provider.findOne({
        where: {
          [Op.or]: [
            { email: identifier.toLowerCase() },
            { phone_number: identifier }
          ]
        }
      });
    }

    if (!provider) {
      logger.warn('Login attempt with non-existent identifier', { identifier, ipAddress });
      return {
        success: false,
        statusCode: 401,
        message: 'Invalid credentials',
        error_code: 'INVALID_CREDENTIALS'
      };
    }

    // Check if account is active
    if (!provider.is_active) {
      logger.warn('Login attempt for inactive account', { 
        providerId: provider.id || provider._id, 
        identifier, 
        ipAddress 
      });
      return {
        success: false,
        statusCode: 403,
        message: 'Account is inactive',
        error_code: 'ACCOUNT_INACTIVE'
      };
    }

    // Check if account is verified
    if (provider.verification_status !== 'verified') {
      logger.warn('Login attempt for unverified account', { 
        providerId: provider.id || provider._id, 
        identifier, 
        verificationStatus: provider.verification_status,
        ipAddress 
      });
      return {
        success: false,
        statusCode: 403,
        message: 'Account not verified. Please verify your email first.',
        error_code: 'ACCOUNT_NOT_VERIFIED'
      };
    }

    // Verify password
    const isValidPassword = await verifyPassword(password, provider.password_hash);
    
    if (!isValidPassword) {
      logger.warn('Failed login attempt - invalid password', { 
        providerId: provider.id || provider._id, 
        identifier, 
        ipAddress 
      });
      
      return {
        success: false,
        statusCode: 401,
        message: 'Invalid credentials',
        error_code: 'INVALID_CREDENTIALS'
      };
    }

    // Generate token pair using direct JWT generation
    const jwt = require('jsonwebtoken');
    const jwtSecret = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';
    const refreshSecret = process.env.JWT_REFRESH_SECRET || jwtSecret;
    
    const providerData = {
      id: provider.id || provider._id,
      email: provider.email,
      first_name: provider.first_name,
      last_name: provider.last_name,
      specialization: provider.specialization,
      verification_status: provider.verification_status,
      role: 'provider',
      type: 'access_token',
      jti: Math.random().toString(36).substring(2) + Date.now().toString(36)
    };

    const accessToken = jwt.sign(providerData, jwtSecret, {
      expiresIn: rememberMe ? '24h' : '1h',
      algorithm: 'HS256'
    });

    const refreshToken = jwt.sign({
      providerId: provider.id || provider._id,
      type: 'refresh_token',
      jti: Math.random().toString(36).substring(2) + Date.now().toString(36)
    }, refreshSecret, {
      expiresIn: rememberMe ? '30d' : '7d',
      algorithm: 'HS256'
    });

    // Store refresh token in database
    const RefreshToken = getRefreshTokenModel();
    const bcrypt = require('bcryptjs');
    const tokenHash = await bcrypt.hash(refreshToken, 12);
    
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + (rememberMe ? 30 : 7));
    
    await RefreshToken.create({
      provider_id: provider.id || provider._id,
      token_hash: tokenHash,
      expires_at: expiresAt,
      is_revoked: false,
      user_agent: userAgent,
      ip_address: ipAddress
    });

    // Log successful login
    logger.info('Provider login successful', {
      providerId: provider.id || provider._id,
      email: provider.email,
      ipAddress,
      userAgent
    });

    return {
      success: true,
      statusCode: 200,
      message: 'Login successful',
      data: {
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: rememberMe ? 24 * 60 * 60 : 60 * 60,
        token_type: 'Bearer',
        provider: {
          id: provider.id || provider._id,
          first_name: provider.first_name,
          last_name: provider.last_name,
          email: provider.email,
          specialization: provider.specialization,
          verification_status: provider.verification_status,
          is_active: provider.is_active,
          last_login: provider.last_login
        }
      }
    };

  } catch (error) {
    logger.error('Authentication error:', error);
    return {
      success: false,
      statusCode: 500,
      message: 'Internal server error',
      error_code: 'INTERNAL_ERROR'
    };
  }
};

/**
 * Authenticate patient with email/phone and password
 * @param {string} identifier - Email or phone number
 * @param {string} password - Password
 * @param {boolean} rememberMe - Whether to extend token expiry
 * @param {string} userAgent - User agent string
 * @param {string} ipAddress - IP address
 * @returns {Promise<Object>} - Authentication result
 */
const authenticatePatient = async (identifier, password, rememberMe = false, userAgent = '', ipAddress = '') => {
  try {
    const dbType = process.env.DB_TYPE || 'mysql';
    const Patient = getPatientModel();

    // Find patient by email or phone number
    let patient;
    if (dbType === 'mongodb') {
      patient = await Patient.findOne({
        $or: [
          { email: identifier.toLowerCase() },
          { phone_number: identifier }
        ]
      });
    } else {
      patient = await Patient.findOne({
        where: {
          [Op.or]: [
            { email: identifier.toLowerCase() },
            { phone_number: identifier }
          ]
        }
      });
    }

    if (!patient) {
      logger.warn('Patient login attempt with non-existent identifier', { identifier, ipAddress });
      return {
        success: false,
        statusCode: 401,
        message: 'Invalid credentials',
        error_code: 'INVALID_CREDENTIALS'
      };
    }

    // Check if account is active
    if (!patient.is_active) {
      logger.warn('Patient login attempt for inactive account', { 
        patientId: patient.id || patient._id, 
        identifier, 
        ipAddress 
      });
      return {
        success: false,
        statusCode: 403,
        message: 'Account is inactive',
        error_code: 'ACCOUNT_INACTIVE'
      };
    }

    // Check if account is verified
    if (patient.verification_status !== 'verified') {
      logger.warn('Patient login attempt for unverified account', { 
        patientId: patient.id || patient._id, 
        identifier, 
        verificationStatus: patient.verification_status,
        ipAddress 
      });
      return {
        success: false,
        statusCode: 403,
        message: 'Account not verified. Please verify your email first.',
        error_code: 'ACCOUNT_NOT_VERIFIED'
      };
    }

    // Check if account is locked
    if (patient.isAccountLocked && patient.isAccountLocked()) {
      const lockedUntil = patient.locked_until;
      const remainingTime = Math.ceil((lockedUntil - new Date()) / (1000 * 60)); // minutes
      
      logger.warn('Patient login attempt for locked account', { 
        patientId: patient.id || patient._id, 
        identifier, 
        ipAddress,
        remainingTime 
      });
      
      return {
        success: false,
        statusCode: 423,
        message: `Account is locked due to multiple failed attempts. Please try again in ${remainingTime} minutes.`,
        error_code: 'ACCOUNT_LOCKED',
        data: { remainingTime }
      };
    }

    // Verify password
    const isValidPassword = await verifyPassword(password, patient.password_hash);
    
    if (!isValidPassword) {
      logger.warn('Failed patient login attempt - invalid password', { 
        patientId: patient.id || patient._id, 
        identifier, 
        ipAddress 
      });
      
      // Record failed login attempt
      await patient.recordFailedLogin();
      
      return {
        success: false,
        statusCode: 401,
        message: 'Invalid credentials',
        error_code: 'INVALID_CREDENTIALS'
      };
    }

    // Record successful login
    await patient.recordSuccessfulLogin();

    // Generate token pair using direct JWT generation (same as provider)
    const jwt = require('jsonwebtoken');
    const jwtSecret = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';
    const refreshSecret = process.env.JWT_REFRESH_SECRET || jwtSecret;
    
    const patientData = {
      id: patient.id || patient._id,
      email: patient.email,
      first_name: patient.first_name,
      last_name: patient.last_name,
      date_of_birth: patient.date_of_birth,
      gender: patient.gender,
      blood_type: patient.blood_type,
      verification_status: patient.verification_status,
      role: 'patient',
      type: 'access_token',
      jti: Math.random().toString(36).substring(2) + Date.now().toString(36)
    };

    const accessToken = jwt.sign(patientData, jwtSecret, {
      expiresIn: rememberMe ? '24h' : '1h',
      algorithm: 'HS256'
    });

    const refreshToken = jwt.sign({
      patientId: patient.id || patient._id,
      type: 'refresh_token',
      jti: Math.random().toString(36).substring(2) + Date.now().toString(36)
    }, refreshSecret, {
      expiresIn: rememberMe ? '30d' : '7d',
      algorithm: 'HS256'
    });

    // Store refresh token in database
    const RefreshToken = getRefreshTokenModel();
    const bcrypt = require('bcryptjs');
    const tokenHash = await bcrypt.hash(refreshToken, 12);
    
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + (rememberMe ? 30 : 7));
    
    await RefreshToken.create({
      patient_id: patient.id || patient._id,
      token_hash: tokenHash,
      expires_at: expiresAt,
      is_revoked: false,
      user_agent: userAgent,
      ip_address: ipAddress
    });

    logger.info('Patient login successful', {
      patientId: patient.id || patient._id,
      email: patient.email,
      ipAddress
    });

    return {
      success: true,
      statusCode: 200,
      message: 'Login successful',
      data: {
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: rememberMe ? 24 * 60 * 60 : 60 * 60,
        token_type: 'Bearer',
        patient: {
          id: patient.id || patient._id,
          first_name: patient.first_name,
          last_name: patient.last_name,
          email: patient.email,
          phone_number: patient.phone_number,
          date_of_birth: patient.date_of_birth,
          gender: patient.gender,
          blood_type: patient.blood_type,
          verification_status: patient.verification_status,
          is_active: patient.is_active,
          last_login: patient.last_login
        }
      }
    };

  } catch (error) {
    logger.error('Error during patient authentication:', error);
    return {
      success: false,
      statusCode: 500,
      message: 'Internal server error',
      error_code: 'INTERNAL_ERROR'
    };
  }
};

/**
 * Refresh access token using refresh token
 * @param {string} refreshToken - Refresh token
 * @param {string} userAgent - User agent string
 * @param {string} ipAddress - IP address
 * @returns {Promise<Object>} - Token refresh result
 */
const refreshAccessToken = async (refreshToken, userAgent = '', ipAddress = '') => {
  try {
    // Verify refresh token
    const decoded = verifyRefreshToken(refreshToken);
    
    const dbType = process.env.DB_TYPE || 'mysql';
    const RefreshToken = getRefreshTokenModel();
    const Provider = getProviderModel();
    const Patient = getPatientModel();

    // Determine if this is a provider or patient token
    const isProviderToken = decoded.providerId;
    const isPatientToken = decoded.patientId;
    const userId = isProviderToken || isPatientToken;

    if (!userId) {
      logger.warn('Invalid refresh token - no user ID found', { ipAddress });
      return {
        success: false,
        statusCode: 401,
        message: 'Invalid refresh token',
        error_code: 'INVALID_REFRESH_TOKEN'
      };
    }

    // Find refresh token in database
    let storedToken;
    if (dbType === 'mongodb') {
      const query = {
        is_revoked: false,
        expires_at: { $gt: new Date() }
      };
      
      if (isProviderToken) {
        query.provider_id = userId;
      } else if (isPatientToken) {
        query.patient_id = userId;
      }
      
      storedToken = await RefreshToken.findOne(query);
    } else {
      const whereClause = {
        is_revoked: false,
        expires_at: { [require('sequelize').Op.gt]: new Date() }
      };
      
      if (isProviderToken) {
        whereClause.provider_id = userId;
      } else if (isPatientToken) {
        whereClause.patient_id = userId;
      }
      
      storedToken = await RefreshToken.findOne({ where: whereClause });
    }

    if (!storedToken) {
      logger.warn('Invalid refresh token used', { 
        userId, 
        userType: isProviderToken ? 'provider' : 'patient',
        ipAddress 
      });
      return {
        success: false,
        statusCode: 401,
        message: 'Invalid refresh token',
        error_code: 'INVALID_REFRESH_TOKEN'
      };
    }

    // Verify token hash
    const bcrypt = require('bcryptjs');
    const isValidToken = await bcrypt.compare(refreshToken, storedToken.token_hash);
    if (!isValidToken) {
      logger.warn('Invalid refresh token hash', { 
        userId, 
        userType: isProviderToken ? 'provider' : 'patient',
        ipAddress 
      });
      return {
        success: false,
        statusCode: 401,
        message: 'Invalid refresh token',
        error_code: 'INVALID_REFRESH_TOKEN'
      };
    }

    // Get user data (provider or patient)
    let user;
    if (isProviderToken) {
      if (dbType === 'mongodb') {
        user = await Provider.findById(userId);
      } else {
        user = await Provider.findByPk(userId);
      }
    } else if (isPatientToken) {
      if (dbType === 'mongodb') {
        user = await Patient.findById(userId);
      } else {
        user = await Patient.findByPk(userId);
      }
    }

    if (!user || !user.is_active) {
      logger.warn('Refresh token for inactive user', { 
        userId, 
        userType: isProviderToken ? 'provider' : 'patient',
        ipAddress 
      });
      return {
        success: false,
        statusCode: 401,
        message: 'Invalid refresh token',
        error_code: 'INVALID_REFRESH_TOKEN'
      };
    }

    // Generate new access token
    const jwt = require('jsonwebtoken');
    const jwtSecret = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';
    
    let userData;
    if (isProviderToken) {
      userData = {
        id: user.id || user._id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        specialization: user.specialization,
        verification_status: user.verification_status,
        role: 'provider',
        type: 'access_token',
        jti: Math.random().toString(36).substring(2) + Date.now().toString(36)
      };
    } else {
      userData = {
        id: user.id || user._id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        date_of_birth: user.date_of_birth,
        gender: user.gender,
        blood_type: user.blood_type,
        verification_status: user.verification_status,
        role: 'patient',
        type: 'access_token',
        jti: Math.random().toString(36).substring(2) + Date.now().toString(36)
      };
    }

    const newAccessToken = jwt.sign(userData, jwtSecret, {
      expiresIn: '1h',
      algorithm: 'HS256'
    });

    // Update last used timestamp
    await storedToken.update({
      last_used_at: new Date()
    });

    logger.info('Token refreshed successfully', {
      userId,
      userType: isProviderToken ? 'provider' : 'patient',
      ipAddress
    });

    return {
      success: true,
      statusCode: 200,
      message: 'Token refreshed successfully',
      data: {
        access_token: newAccessToken,
        expires_in: 60 * 60,
        token_type: 'Bearer'
      }
    };

  } catch (error) {
    logger.error('Token refresh error:', error);
    return {
      success: false,
      statusCode: 500,
      message: 'Internal server error',
      error_code: 'INTERNAL_ERROR'
    };
  }
};

/**
 * Logout provider by revoking refresh token
 * @param {string} refreshToken - Refresh token to revoke
 * @param {string} ipAddress - IP address
 * @returns {Promise<Object>} - Logout result
 */
const logoutProvider = async (refreshToken, ipAddress = '') => {
  try {
    const decoded = verifyRefreshToken(refreshToken);
    
    const dbType = process.env.DB_TYPE || 'mongodb';
    const RefreshToken = getRefreshTokenModel();

    // Find and revoke refresh token
    let storedToken;
    if (dbType === 'mongodb') {
      storedToken = await RefreshToken.findOne({
        provider_id: decoded.providerId,
        is_revoked: false
      });
    } else {
      storedToken = await RefreshToken.findOne({
        where: {
          provider_id: decoded.providerId,
          is_revoked: false
        }
      });
    }

    if (storedToken) {
      await storedToken.revoke();
    }

    logger.info('Provider logout successful', {
      providerId: decoded.providerId,
      ipAddress
    });

    return {
      success: true,
      statusCode: 200,
      message: 'Logout successful'
    };

  } catch (error) {
    logger.error('Logout error:', error);
    return {
      success: false,
      statusCode: 400,
      message: 'Invalid refresh token',
      error_code: 'INVALID_REFRESH_TOKEN'
    };
  }
};

/**
 * Logout patient by revoking refresh token
 * @param {string} refreshToken - Refresh token to revoke
 * @param {string} ipAddress - IP address
 * @returns {Promise<Object>} - Logout result
 */
const logoutPatient = async (refreshToken, ipAddress = '') => {
  try {
    const decoded = verifyRefreshToken(refreshToken);
    
    const dbType = process.env.DB_TYPE || 'mongodb';
    const RefreshToken = getRefreshTokenModel();
    const Patient = getPatientModel();

    // Find and revoke refresh token
    let storedToken;
    if (dbType === 'mongodb') {
      storedToken = await RefreshToken.findOne({
        patient_id: decoded.patientId,
        is_revoked: false
      });
    } else {
      storedToken = await RefreshToken.findOne({
        where: {
          patient_id: decoded.patientId,
          is_revoked: false
        }
      });
    }

    if (storedToken) {
      await storedToken.revoke();
    }

    logger.info('Patient logout successful', {
      patientId: decoded.patientId,
      ipAddress
    });

    return {
      success: true,
      statusCode: 200,
      message: 'Logout successful'
    };

  } catch (error) {
    logger.error('Logout error:', error);
    return {
      success: false,
      statusCode: 400,
      message: 'Invalid refresh token',
      error_code: 'INVALID_REFRESH_TOKEN'
    };
  }
};

/**
 * Logout provider from all sessions
 * @param {string} providerId - Provider ID
 * @param {string} ipAddress - IP address
 * @returns {Promise<Object>} - Logout all result
 */
const logoutAllSessions = async (providerId, ipAddress = '') => {
  try {
    const dbType = process.env.DB_TYPE || 'mongodb';
    const RefreshToken = getRefreshTokenModel();

    // Revoke all refresh tokens for the provider
    if (dbType === 'mongodb') {
      await RefreshToken.updateMany(
        { provider_id: providerId, is_revoked: false },
        { is_revoked: true }
      );
    } else {
      await RefreshToken.update(
        { is_revoked: true },
        {
          where: {
            provider_id: providerId,
            is_revoked: false
          }
        }
      );
    }

    logger.info('Provider logged out from all sessions', {
      providerId,
      ipAddress
    });

    return {
      success: true,
      statusCode: 200,
      message: 'Logged out from all sessions successfully'
    };

  } catch (error) {
    logger.error('Logout all sessions error:', error);
    return {
      success: false,
      statusCode: 500,
      message: 'Internal server error',
      error_code: 'INTERNAL_ERROR'
    };
  }
};

module.exports = {
  authenticateProvider,
  authenticatePatient,
  refreshAccessToken,
  logoutProvider,
  logoutPatient,
  logoutAllSessions
}; 