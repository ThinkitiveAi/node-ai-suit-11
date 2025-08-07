const { logger } = require('../utils/logger');
const { verifyAccessToken, extractTokenFromHeader } = require('../utils/jwtUtils');
const { getProviderModel } = require('../models/Provider');
const { getPatientModel } = require('../models/Patient');

/**
 * Authentication middleware
 * Verifies JWT access token and attaches user data to request
 */
const authenticateToken = async (req, res, next) => {
  try {
    // Extract token from Authorization header
    const authHeader = req.headers.authorization;
    const token = extractTokenFromHeader(authHeader);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access token required',
        error_code: 'MISSING_TOKEN'
      });
    }

    // Verify access token
    const decoded = verifyAccessToken(token);

    // Determine user type from token
    const userType = decoded.userType || decoded.role || 'provider';
    const userId = decoded.userId || decoded.id;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token - missing user ID',
        error_code: 'INVALID_TOKEN'
      });
    }

    let user;
    const dbType = process.env.DB_TYPE || 'mysql';

    if (userType === 'provider') {
      // Get provider data from database
      const Provider = getProviderModel();
      
      if (dbType === 'mongodb') {
        user = await Provider.findById(userId);
      } else {
        user = await Provider.findByPk(userId);
      }

      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'Invalid token - provider not found',
          error_code: 'INVALID_TOKEN'
        });
      }

      // Check if provider is active
      if (!user.is_active) {
        return res.status(403).json({
          success: false,
          message: 'Account is inactive',
          error_code: 'ACCOUNT_INACTIVE'
        });
      }

      // Check if provider is verified
      if (user.verification_status !== 'verified') {
        return res.status(403).json({
          success: false,
          message: 'Account not verified',
          error_code: 'ACCOUNT_NOT_VERIFIED'
        });
      }

      // Check if account is locked
      if (user.isAccountLocked && user.isAccountLocked()) {
        return res.status(423).json({
          success: false,
          message: 'Account is locked due to multiple failed login attempts',
          error_code: 'ACCOUNT_LOCKED'
        });
      }

      // Attach provider data to request
      req.provider = user;
      req.user = user;
      req.userType = 'provider';

    } else if (userType === 'patient') {
      // Get patient data from database
      const Patient = getPatientModel();
      
      if (dbType === 'mongodb') {
        user = await Patient.findById(userId);
      } else {
        user = await Patient.findByPk(userId);
      }

      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'Invalid token - patient not found',
          error_code: 'INVALID_TOKEN'
        });
      }

      // Check if patient is active
      if (!user.is_active) {
        return res.status(403).json({
          success: false,
          message: 'Account is inactive',
          error_code: 'ACCOUNT_INACTIVE'
        });
      }

      // Check if patient is verified
      if (user.verification_status !== 'verified') {
        return res.status(403).json({
          success: false,
          message: 'Account not verified',
          error_code: 'ACCOUNT_NOT_VERIFIED'
        });
      }

      // Check if account is locked
      if (user.isAccountLocked && user.isAccountLocked()) {
        return res.status(423).json({
          success: false,
          message: 'Account is locked due to multiple failed login attempts',
          error_code: 'ACCOUNT_LOCKED'
        });
      }

      // Attach patient data to request
      req.patient = user;
      req.user = user;
      req.userType = 'patient';

    } else {
      return res.status(401).json({
        success: false,
        message: 'Invalid token - unknown user type',
        error_code: 'INVALID_TOKEN'
      });
    }

    req.token = decoded;

    next();
  } catch (error) {
    logger.error('Authentication middleware error:', error);

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired',
        error_code: 'TOKEN_EXPIRED'
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token',
        error_code: 'INVALID_TOKEN'
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Authentication error',
      error_code: 'AUTH_ERROR'
    });
  }
};

/**
 * Provider-specific authentication middleware
 * Ensures only providers can access the endpoint
 */
const authenticateProvider = async (req, res, next) => {
  await authenticateToken(req, res, (err) => {
    if (err) return next(err);
    
    if (req.userType !== 'provider') {
      return res.status(403).json({
        success: false,
        message: 'Access denied - provider account required',
        error_code: 'INSUFFICIENT_PERMISSIONS'
      });
    }
    
    next();
  });
};

/**
 * Patient-specific authentication middleware
 * Ensures only patients can access the endpoint
 */
const authenticatePatient = async (req, res, next) => {
  await authenticateToken(req, res, (err) => {
    if (err) return next(err);
    
    if (req.userType !== 'patient') {
      return res.status(403).json({
        success: false,
        message: 'Access denied - patient account required',
        error_code: 'INSUFFICIENT_PERMISSIONS'
      });
    }
    
    next();
  });
};

/**
 * Role-based authorization middleware
 * @param {string|Array} roles - Required role(s)
 */
const authorizeRoles = (roles) => {
  return (req, res, next) => {
    if (!req.user) { // Changed from req.provider to req.user
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        error_code: 'UNAUTHORIZED'
      });
    }

    const userRole = req.token?.role || 'provider'; // Changed from req.token?.role to req.token?.role
    const requiredRoles = Array.isArray(roles) ? roles : [roles];

    if (!requiredRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
        error_code: 'INSUFFICIENT_PERMISSIONS'
      });
    }

    next();
  };
};

/**
 * Self-access authorization middleware
 * Ensures provider can only access their own data
 * @param {string} paramName - Name of the parameter containing the resource ID
 */
const authorizeSelfAccess = (paramName = 'id') => {
  return (req, res, next) => {
    if (!req.user) { // Changed from req.provider to req.user
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        error_code: 'UNAUTHORIZED'
      });
    }

    const resourceId = req.params[paramName];
    const providerId = req.user.id || req.user._id; // Changed from req.provider.id to req.user.id

    if (resourceId !== providerId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied - can only access own data',
        error_code: 'ACCESS_DENIED'
      });
    }

    next();
  };
};

/**
 * Verified account middleware
 * Ensures provider account is verified
 */
const requireVerifiedAccount = (req, res, next) => {
  if (!req.user) { // Changed from req.provider to req.user
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
      error_code: 'UNAUTHORIZED'
    });
  }

  if (req.user.verification_status !== 'verified') { // Changed from req.provider.verification_status to req.user.verification_status
    return res.status(403).json({
      success: false,
      message: 'Account must be verified to access this resource',
      error_code: 'ACCOUNT_NOT_VERIFIED'
    });
  }

  next();
};

/**
 * Active account middleware
 * Ensures provider account is active
 */
const requireActiveAccount = (req, res, next) => {
  if (!req.user) { // Changed from req.provider to req.user
    return res.status(401).json({
      success: false,
      message: 'Authentication required',
      error_code: 'UNAUTHORIZED'
    });
  }

  if (!req.user.is_active) { // Changed from req.provider.is_active to req.user.is_active
    return res.status(403).json({
      success: false,
      message: 'Account must be active to access this resource',
      error_code: 'ACCOUNT_INACTIVE'
    });
  }

  next();
};

module.exports = {
  authenticateToken,
  authenticateProvider,
  authenticatePatient,
  authorizeRoles,
  authorizeSelfAccess,
  requireVerifiedAccount,
  requireActiveAccount
}; 