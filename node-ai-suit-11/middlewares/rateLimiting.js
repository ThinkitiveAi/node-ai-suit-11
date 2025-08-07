const rateLimit = require('express-rate-limit');
const { logger } = require('../utils/logger');

// Rate limiter for provider registration
const registrationRateLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60 * 60 * 1000, // 1 hour
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 5, // 5 requests per window
  message: {
    success: false,
    message: 'Too many registration attempts. Please try again later.',
    errors: [{ field: 'rate_limit', message: 'Rate limit exceeded. Try again in 1 hour.' }]
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn('Rate limit exceeded for registration', {
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.status(429).json({
      success: false,
      message: 'Too many registration attempts. Please try again later.',
      errors: [{ field: 'rate_limit', message: 'Rate limit exceeded. Try again in 1 hour.' }]
    });
  },
  keyGenerator: (req) => {
    // Use IP address as key, but you can customize this
    return req.ip;
  },
  skip: (req) => {
    // Skip rate limiting for certain conditions (e.g., whitelisted IPs)
    const whitelistedIPs = process.env.WHITELISTED_IPS ? 
      process.env.WHITELISTED_IPS.split(',') : [];
    
    return whitelistedIPs.includes(req.ip);
  }
});

// Rate limiter for login attempts
const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 failed login attempts per 15 minutes
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.',
    errors: [{ field: 'rate_limit', message: 'Rate limit exceeded. Try again in 15 minutes.' }]
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn('Login rate limit exceeded', {
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      identifier: req.body?.identifier ? 'provided' : 'not_provided'
    });
    
    res.status(429).json({
      success: false,
      message: 'Too many login attempts. Please try again later.',
      errors: [{ field: 'rate_limit', message: 'Rate limit exceeded. Try again in 15 minutes.' }]
    });
  },
  keyGenerator: (req) => {
    // Use IP address as key for login rate limiting
    return req.ip;
  },
  skip: (req) => {
    // Skip rate limiting for certain conditions (e.g., whitelisted IPs, test mode)
    const whitelistedIPs = process.env.WHITELISTED_IPS ? 
      process.env.WHITELISTED_IPS.split(',') : [];
    
    // Skip rate limiting in test mode
    if (process.env.NODE_ENV === 'test') {
      return true;
    }
    
    return whitelistedIPs.includes(req.ip);
  },
  skipSuccessfulRequests: true // Don't count successful logins against rate limit
});

// Rate limiter for general API endpoints
const generalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: {
    success: false,
    message: 'Too many requests. Please try again later.',
    errors: [{ field: 'rate_limit', message: 'Rate limit exceeded. Try again in 15 minutes.' }]
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn('General rate limit exceeded', {
      ip: req.ip,
      path: req.path,
      userAgent: req.get('User-Agent')
    });
    
    res.status(429).json({
      success: false,
      message: 'Too many requests. Please try again later.',
      errors: [{ field: 'rate_limit', message: 'Rate limit exceeded. Try again in 15 minutes.' }]
    });
  },
  skip: (req) => {
    // Skip rate limiting in test mode
    if (process.env.NODE_ENV === 'test') {
      return true;
    }
    return false;
  }
});

// Rate limiter for email verification
const emailVerificationRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 verification attempts per hour
  message: {
    success: false,
    message: 'Too many verification attempts. Please try again later.',
    errors: [{ field: 'rate_limit', message: 'Too many verification attempts. Try again in 1 hour.' }]
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn('Email verification rate limit exceeded', {
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.status(429).json({
      success: false,
      message: 'Too many verification attempts. Please try again later.',
      errors: [{ field: 'rate_limit', message: 'Too many verification attempts. Try again in 1 hour.' }]
    });
  }
});

// Rate limiter for token refresh
const tokenRefreshRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 refresh attempts per 15 minutes
  message: {
    success: false,
    message: 'Too many token refresh attempts. Please try again later.',
    errors: [{ field: 'rate_limit', message: 'Rate limit exceeded. Try again in 15 minutes.' }]
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn('Token refresh rate limit exceeded', {
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });
    
    res.status(429).json({
      success: false,
      message: 'Too many token refresh attempts. Please try again later.',
      errors: [{ field: 'rate_limit', message: 'Rate limit exceeded. Try again in 15 minutes.' }]
    });
  },
  skip: (req) => {
    // Skip rate limiting in test mode
    if (process.env.NODE_ENV === 'test') {
      return true;
    }
    return false;
  }
});

module.exports = {
  registrationRateLimiter,
  loginRateLimiter,
  generalRateLimiter,
  emailVerificationRateLimiter,
  tokenRefreshRateLimiter
}; 