const express = require('express');
const router = express.Router();
const { loginRateLimiter } = require('../middlewares/rateLimiting');
const { authenticateToken, authenticatePatient } = require('../middlewares/auth');
const {
  loginController,
  patientLoginController,
  refreshTokenController,
  logoutController,
  patientLogoutController,
  logoutAllController,
  getProfileController,
  getPatientProfileController
} = require('../controllers/authController');

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     summary: Provider login
 *     description: |
 *       Authenticate a healthcare provider with email/phone and password.
 *       
 *       **Security Features:**
 *       - Rate limiting: 5 failed attempts per IP per 15 minutes
 *       - Account lockout: Locked after 5 consecutive failed attempts for 30 minutes
 *       - Brute force protection with exponential backoff
 *       - Comprehensive logging of all login attempts
 *       
 *       **Authentication:**
 *       - Accepts email OR phone number as identifier
 *       - Password verification with bcrypt
 *       - Account status validation (active, verified, not locked)
 *       - JWT token generation with configurable expiry
 *       
 *       **Token Configuration:**
 *       - Access Token: 1 hour (24 hours if remember_me = true)
 *       - Refresh Token: 7 days (30 days if remember_me = true)
 *       - Automatic token rotation on refresh
 *     tags: [Provider Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - identifier
 *               - password
 *             properties:
 *               identifier:
 *                 type: string
 *                 description: Email address or phone number
 *                 example: "john.doe@clinic.com"
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 description: Provider password
 *                 example: "SecurePassword123!"
 *               remember_me:
 *                 type: boolean
 *                 default: false
 *                 description: Extend token expiry (24h access, 30d refresh)
 *                 example: false
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Login successful
 *                 data:
 *                   type: object
 *                   properties:
 *                     access_token:
 *                       type: string
 *                       description: JWT access token
 *                       example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *                     refresh_token:
 *                       type: string
 *                       description: JWT refresh token
 *                       example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *                     expires_in:
 *                       type: integer
 *                       description: Access token expiry in seconds
 *                       example: 3600
 *                     token_type:
 *                       type: string
 *                       example: "Bearer"
 *                     provider:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                           format: uuid
 *                           example: "f79c7902-49a0-4c34-9570-672a8b54012c"
 *                         first_name:
 *                           type: string
 *                           example: "John"
 *                         last_name:
 *                           type: string
 *                           example: "Doe"
 *                         email:
 *                           type: string
 *                           format: email
 *                           example: "john.doe@clinic.com"
 *                         specialization:
 *                           type: string
 *                           example: "Cardiology"
 *                         verification_status:
 *                           type: string
 *                           enum: [verified]
 *                           example: "verified"
 *                         is_active:
 *                           type: boolean
 *                           example: true
 *                         last_login:
 *                           type: string
 *                           format: date-time
 *       400:
 *         description: Invalid request format
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       401:
 *         description: Invalid credentials
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Invalid credentials
 *                 error_code:
 *                   type: string
 *                   example: "INVALID_CREDENTIALS"
 *       403:
 *         description: Account not verified or inactive
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Account not verified. Please verify your email first.
 *                 error_code:
 *                   type: string
 *                   enum: [ACCOUNT_NOT_VERIFIED, ACCOUNT_INACTIVE]
 *       423:
 *         description: Account locked due to failed attempts
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Account is locked due to multiple failed attempts. Please try again in 25 minutes.
 *                 error_code:
 *                   type: string
 *                   example: "ACCOUNT_LOCKED"
 *                 data:
 *                   type: object
 *                   properties:
 *                     remainingTime:
 *                       type: integer
 *                       description: Remaining lock time in minutes
 *                       example: 25
 *       429:
 *         description: Rate limit exceeded
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RateLimitError'
 */
router.post('/login', loginRateLimiter, loginController);

/**
 * @swagger
 * /api/v1/auth/refresh:
 *   post:
 *     summary: Refresh access token
 *     description: |
 *       Refresh an expired access token using a valid refresh token.
 *       
 *       **Features:**
 *       - Works for both providers and patients
 *       - Validates refresh token against database
 *       - Generates new access token with 1-hour expiry
 *       - Updates last used timestamp
 *     tags: [Provider Authentication, Patient Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refresh_token
 *             properties:
 *               refresh_token:
 *                 type: string
 *                 description: JWT refresh token
 *                 example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJwcm92aWRlcklkIjoiZjc5Yzc5MDItNDlhMC00YzM0LTk1NzAtNjcyYThiNTQwMTJjIiwidHlwZSI6InJlZnJlc2hfdG9rZW4iLCJpYXQiOjE3NTMzNTI1NzIsImV4cCI6MTc1NDE3NjE3Mn0.example"
 *     responses:
 *       200:
 *         description: Token refreshed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Token refreshed successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     access_token:
 *                       type: string
 *                       description: New JWT access token
 *                       example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *                     expires_in:
 *                       type: integer
 *                       description: Access token expiry in seconds
 *                       example: 3600
 *                     token_type:
 *                       type: string
 *                       example: "Bearer"
 *       400:
 *         description: Missing refresh token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       401:
 *         description: Invalid refresh token
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Invalid refresh token
 *                 error_code:
 *                   type: string
 *                   example: "INVALID_REFRESH_TOKEN"
 */
router.post('/refresh', refreshTokenController);

/**
 * @swagger
 * /api/v1/auth/logout:
 *   post:
 *     summary: Logout provider
 *     description: |
 *       Logout a provider by revoking the refresh token.
 *       
 *       **Security Features:**
 *       - Audit logging of logout events
 *       - Token revocation in database
 *       - Session cleanup
 *     tags: [Provider Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refresh_token
 *             properties:
 *               refresh_token:
 *                 type: string
 *                 description: JWT refresh token to revoke
 *                 example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJwcm92aWRlcklkIjoiZjc5Yzc5MDItNDlhMC00YzM0LTk1NzAtNjcyYThiNTQwMTJjIiwidHlwZSI6InJlZnJlc2hfdG9rZW4iLCJpYXQiOjE3NTMzNTI1NzIsImV4cCI6MTc1NDE3NjE3Mn0.example"
 *     responses:
 *       200:
 *         description: Logout successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Logout successful
 *       400:
 *         description: Invalid refresh token
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Invalid refresh token
 *                 error_code:
 *                   type: string
 *                   example: "INVALID_REFRESH_TOKEN"
 */
router.post('/logout', logoutController);

/**
 * @swagger
 * /api/v1/auth/logout-all:
 *   post:
 *     summary: Logout from all sessions
 *     description: |
 *       Logout provider from all active sessions by revoking all refresh tokens.
 *       
 *       **Security Features:**
 *       - Revokes all active refresh tokens
 *       - Audit logging of logout events
 *       - Complete session termination
 *     tags: [Provider Authentication]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Logged out from all sessions successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Logged out from all sessions successfully
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Authentication required
 *                 error_code:
 *                   type: string
 *                   example: "UNAUTHORIZED"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Internal server error
 *                 error_code:
 *                   type: string
 *                   example: "INTERNAL_ERROR"
 */
router.post('/logout-all', authenticateToken, logoutAllController);

/**
 * @swagger
 * /api/v1/auth/profile:
 *   get:
 *     summary: Get provider profile
 *     description: |
 *       Retrieve the current provider's profile information.
 *       Requires valid JWT access token in Authorization header.
 *     tags: [Authentication]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ProviderProfile'
 *       401:
 *         description: Unauthorized - Invalid or missing token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthenticationError'
 *       403:
 *         description: Forbidden - Account inactive or not verified
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthenticationError'
 */
router.get('/profile', authenticateToken, getProfileController);

/**
 * @swagger
 * /api/v1/auth/patient/login:
 *   post:
 *     summary: Patient login
 *     description: |
 *       Authenticate a patient with email/phone and password.
 *       
 *       **Security Features:**
 *       - Rate limiting: 5 failed attempts per IP per 15 minutes
 *       - Account lockout: Locked after 5 consecutive failed attempts for 30 minutes
 *       - Brute force protection with exponential backoff
 *       - Comprehensive logging of all login attempts
 *       
 *       **Authentication:**
 *       - Accepts email OR phone number as identifier
 *       - Password verification with bcrypt
 *       - Account status validation (active, verified, not locked)
 *       - JWT token generation with configurable expiry
 *       
 *       **Token Configuration:**
 *       - Access Token: 1 hour (24 hours if remember_me = true)
 *       - Refresh Token: 7 days (30 days if remember_me = true)
 *       - Automatic token rotation on refresh
 *     tags: [Patient Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - identifier
 *               - password
 *             properties:
 *               identifier:
 *                 type: string
 *                 description: Email address or phone number
 *                 example: "jane.doe@email.com"
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 description: Patient password
 *                 example: "SecurePassword123!"
 *               remember_me:
 *                 type: boolean
 *                 default: false
 *                 description: Extend token expiry (24h access, 30d refresh)
 *                 example: false
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Login successful
 *                 data:
 *                   type: object
 *                   properties:
 *                     access_token:
 *                       type: string
 *                       description: JWT access token
 *                       example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *                     refresh_token:
 *                       type: string
 *                       description: JWT refresh token
 *                       example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *                     expires_in:
 *                       type: integer
 *                       description: Access token expiry in seconds
 *                       example: 3600
 *                     token_type:
 *                       type: string
 *                       example: "Bearer"
 *                     patient:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                           format: uuid
 *                           example: "f79c7902-49a0-4c34-9570-672a8b54012c"
 *                         first_name:
 *                           type: string
 *                           example: "Jane"
 *                         last_name:
 *                           type: string
 *                           example: "Doe"
 *                         email:
 *                           type: string
 *                           format: email
 *                           example: "jane.doe@email.com"
 *                         phone_number:
 *                           type: string
 *                           example: "+1234567890"
 *                         date_of_birth:
 *                           type: string
 *                           format: date
 *                           example: "1990-01-01"
 *                         gender:
 *                           type: string
 *                           enum: [male, female, other, prefer_not_to_say]
 *                           example: "female"
 *                         blood_type:
 *                           type: string
 *                           enum: [A+, A-, B+, B-, AB+, AB-, O+, O-, unknown]
 *                           example: "O+"
 *                         verification_status:
 *                           type: string
 *                           enum: [verified]
 *                           example: "verified"
 *                         is_active:
 *                           type: boolean
 *                           example: true
 *                         last_login:
 *                           type: string
 *                           format: date-time
 *       400:
 *         description: Invalid request format
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       401:
 *         description: Invalid credentials
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Invalid credentials
 *                 error_code:
 *                   type: string
 *                   example: "INVALID_CREDENTIALS"
 *       403:
 *         description: Account not verified or inactive
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Account not verified. Please verify your email first.
 *                 error_code:
 *                   type: string
 *                   enum: [ACCOUNT_NOT_VERIFIED, ACCOUNT_INACTIVE]
 *       423:
 *         description: Account locked due to failed attempts
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Account is locked due to multiple failed attempts. Please try again in 25 minutes.
 *                 error_code:
 *                   type: string
 *                   example: "ACCOUNT_LOCKED"
 *                 data:
 *                   type: object
 *                   properties:
 *                     remainingTime:
 *                       type: integer
 *                       description: Remaining lock time in minutes
 *                       example: 25
 *       429:
 *         description: Rate limit exceeded
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RateLimitError'
 */
router.post('/patient/login', loginRateLimiter, patientLoginController);

/**
 * @swagger
 * /api/v1/auth/patient/logout:
 *   post:
 *     summary: Logout patient
 *     description: |
 *       Logout a patient by revoking the refresh token.
 *       
 *       **Security:**
 *       - Token revocation for session termination
 *       - Audit logging of logout events
 *       - Immediate session invalidation
 *     tags: [Patient Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refresh_token
 *             properties:
 *               refresh_token:
 *                 type: string
 *                 description: JWT refresh token to revoke
 *                 example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJwYXRpZW50SWQiOiJmNzljNzkwMi00OWEwLTRjMzQtOTU3MC02NzJhOGI1NDAxMmMiLCJ0eXBlIjoicmVmcmVzaF90b2tlbiIsImlhdCI6MTc1MzM1MjU3MiwiZXhwIjoxNzU0MTc2MTcyfQ.example"
 *     responses:
 *       200:
 *         description: Logout successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Logout successful
 *       400:
 *         description: Invalid refresh token
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 message:
 *                   type: string
 *                   example: Invalid refresh token
 *                 error_code:
 *                   type: string
 *                   example: "INVALID_REFRESH_TOKEN"
 */
router.post('/patient/logout', patientLogoutController);

/**
 * @swagger
 * /api/v1/auth/patient/profile:
 *   get:
 *     summary: Get patient profile
 *     description: |
 *       Retrieve the current patient's profile information.
 *       Requires valid JWT access token in Authorization header.
 *     tags: [Patient Authentication]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PatientProfile'
 *       401:
 *         description: Unauthorized - Invalid or missing token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthenticationError'
 *       403:
 *         description: Forbidden - Account inactive or not verified
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthenticationError'
 */
router.get('/patient/profile', authenticatePatient, getPatientProfileController);

module.exports = router; 