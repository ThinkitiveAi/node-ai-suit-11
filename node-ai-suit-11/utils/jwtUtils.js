const jwt = require('jsonwebtoken');
const { logger } = require('./logger');

/**
 * Generate access token
 * @param {Object} payload - Token payload
 * @param {boolean} rememberMe - Whether to extend token expiry
 * @param {string} userType - Type of user ('provider' or 'patient')
 * @returns {string} - JWT access token
 */
const generateAccessToken = (payload, rememberMe = false, userType = 'provider') => {
  const jwtSecret = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';
  
  if (!jwtSecret) {
    logger.error('JWT_SECRET is not configured');
    throw new Error('JWT_SECRET is not configured');
  }
  
  const expiresIn = rememberMe ? '24h' : '1h';
  
  const tokenPayload = {
    ...payload,
    userType,
    type: 'access_token',
    jti: Math.random().toString(36).substring(2) + Date.now().toString(36), // Simple unique ID
    iat: Math.floor(Date.now() / 1000)
  };

  logger.debug('Generating access token with payload:', { 
    payload: tokenPayload, 
    expiresIn,
    secretLength: jwtSecret.length 
  });

  return jwt.sign(tokenPayload, jwtSecret, {
    expiresIn,
    algorithm: 'HS256'
  });
};

/**
 * Generate refresh token
 * @param {string} userId - User ID (provider or patient)
 * @param {boolean} rememberMe - Whether to extend token expiry
 * @param {string} userType - Type of user ('provider' or 'patient')
 * @returns {string} - JWT refresh token
 */
const generateRefreshToken = (userId, rememberMe = false, userType = 'provider') => {
  const jwtSecret = process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';
  const expiresIn = rememberMe ? '30d' : '7d';
  
  const tokenPayload = {
    userId,
    userType,
    type: 'refresh_token',
    jti: Math.random().toString(36).substring(2) + Date.now().toString(36), // Simple unique ID
    iat: Math.floor(Date.now() / 1000)
  };

  return jwt.sign(tokenPayload, jwtSecret, {
    expiresIn,
    algorithm: 'HS256'
  });
};

/**
 * Verify access token
 * @param {string} token - JWT access token
 * @returns {Object} - Decoded token payload
 */
const verifyAccessToken = (token) => {
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256']
    });
    
    if (decoded.type !== 'access_token') {
      throw new Error('Invalid token type');
    }
    
    return decoded;
  } catch (error) {
    logger.error('Access token verification failed:', error.message);
    throw error;
  }
};

/**
 * Verify refresh token
 * @param {string} token - JWT refresh token
 * @returns {Object} - Decoded token payload
 */
const verifyRefreshToken = (token) => {
  try {
    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET, {
      algorithms: ['HS256']
    });
    
    if (decoded.type !== 'refresh_token') {
      throw new Error('Invalid token type');
    }
    
    return decoded;
  } catch (error) {
    logger.error('Refresh token verification failed:', error.message);
    throw error;
  }
};

/**
 * Decode token without verification (for logging purposes)
 * @param {string} token - JWT token
 * @returns {Object} - Decoded token payload
 */
const decodeToken = (token) => {
  try {
    return jwt.decode(token);
  } catch (error) {
    logger.error('Token decode failed:', error.message);
    return null;
  }
};

/**
 * Get token expiry time
 * @param {string} token - JWT token
 * @returns {Date|null} - Token expiry date
 */
const getTokenExpiry = (token) => {
  try {
    const decoded = jwt.decode(token);
    return decoded ? new Date(decoded.exp * 1000) : null;
  } catch (error) {
    logger.error('Failed to get token expiry:', error.message);
    return null;
  }
};

/**
 * Check if token is expired
 * @param {string} token - JWT token
 * @returns {boolean} - True if token is expired
 */
const isTokenExpired = (token) => {
  try {
    const decoded = jwt.decode(token);
    if (!decoded || !decoded.exp) return true;
    
    return Date.now() >= decoded.exp * 1000;
  } catch (error) {
    logger.error('Failed to check token expiry:', error.message);
    return true;
  }
};

/**
 * Extract token from Authorization header
 * @param {string} authHeader - Authorization header
 * @returns {string|null} - JWT token
 */
const extractTokenFromHeader = (authHeader) => {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  
  return authHeader.substring(7); // Remove 'Bearer ' prefix
};

/**
 * Generate token pair (access + refresh)
 * @param {string} userId - User ID (provider or patient)
 * @param {boolean} rememberMe - Whether to extend token expiry
 * @param {string} userType - Type of user ('provider' or 'patient')
 * @returns {Object} - Token pair with expiry information
 */
const generateTokenPair = (userId, rememberMe = false, userType = 'provider') => {
  const accessToken = generateAccessToken({ userId }, rememberMe, userType);
  const refreshToken = generateRefreshToken(userId, rememberMe, userType);
  
  const accessExpiry = rememberMe ? 24 * 60 * 60 : 60 * 60; // seconds
  const refreshExpiry = rememberMe ? 30 * 24 * 60 * 60 : 7 * 24 * 60 * 60; // seconds
  
  return {
    accessToken,
    refreshToken,
    accessTokenExpiry: accessExpiry,
    refreshTokenExpiry: refreshExpiry,
    token_type: 'Bearer'
  };
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  decodeToken,
  getTokenExpiry,
  isTokenExpired,
  extractTokenFromHeader,
  generateTokenPair
}; 