const express = require('express');
const router = express.Router();
const { registrationRateLimiter, emailVerificationRateLimiter } = require('../middlewares/rateLimiting');
const {
  registerProviderController,
  getProviderByIdController,
  getAllProvidersController,
  getSpecializationsController,
  verifyEmailController,
  resendVerificationController,
  providerHealthController
} = require('../controllers/providerController');

/**
 * @swagger
 * /api/v1/provider/health:
 *   get:
 *     summary: Provider service health check
 *     description: Check if the provider service is healthy
 *     tags: [Health Check]
 *     responses:
 *       200:
 *         description: Provider service is healthy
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
 *                   example: Provider service is healthy
 *                 data:
 *                   type: object
 *                   properties:
 *                     timestamp:
 *                       type: string
 *                       format: date-time
 *                     service:
 *                       type: string
 *                       example: provider-registration
 *                     version:
 *                       type: string
 *                       example: 1.0.0
 */
router.get('/health', providerHealthController);

/**
 * @swagger
 * /api/v1/provider/specializations:
 *   get:
 *     summary: Get valid specializations
 *     description: Retrieve a list of valid medical specializations
 *     tags: [Provider Registration]
 *     responses:
 *       200:
 *         description: List of specializations retrieved successfully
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
 *                   example: Specializations retrieved successfully
 *                 data:
 *                   type: array
 *                   items:
 *                     type: string
 *                   example: ["Cardiology", "Dermatology", "Endocrinology", "General Practice"]
 */
router.get('/specializations', getSpecializationsController);

/**
 * @swagger
 * /api/v1/provider:
 *   get:
 *     summary: Get all providers
 *     description: Retrieve a paginated list of healthcare providers with optional filtering
 *     tags: [Provider Registration]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number for pagination
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *         description: Number of items per page
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, verified, rejected]
 *         description: Filter by verification status
 *       - in: query
 *         name: specialization
 *         schema:
 *           type: string
 *         description: Filter by specialization
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search in name, email, or specialization
 *     responses:
 *       200:
 *         description: Providers retrieved successfully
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
 *                   example: Providers retrieved successfully
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Provider'
 *                 pagination:
 *                   $ref: '#/components/schemas/Pagination'
 */
router.get('/', getAllProvidersController);

/**
 * @swagger
 * /api/v1/provider/{id}:
 *   get:
 *     summary: Get provider by ID
 *     description: Retrieve a specific healthcare provider by their ID
 *     tags: [Provider Registration]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Provider ID
 *     responses:
 *       200:
 *         description: Provider retrieved successfully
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
 *                   example: Provider retrieved successfully
 *                 data:
 *                   $ref: '#/components/schemas/Provider'
 *       404:
 *         description: Provider not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 */
router.get('/:id', getProviderByIdController);

/**
 * @swagger
 * /api/v1/provider/register:
 *   post:
 *     summary: Register a new healthcare provider
 *     description: |
 *       Register a new healthcare provider with comprehensive validation and email verification.
 *       
 *       **Features:**
 *       - Password hashing with bcrypt (12 salt rounds)
 *       - Comprehensive input validation
 *       - Rate limiting (5 attempts per IP per hour)
 *       - Email verification (JWT-based)
 *       - Automatic database table creation
 *       
 *       **Note:** Email verification is in test mode. Configure EMAIL_* variables in .env for production.
 *     tags: [Provider Registration]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ProviderRegistration'
 *           example:
 *             first_name: "John"
 *             last_name: "Doe"
 *             email: "john.doe@clinic.com"
 *             phone_number: "+1234567890"
 *             password: "SecurePassword123!"
 *             confirm_password: "SecurePassword123!"
 *             specialization: "Cardiology"
 *             license_number: "MD123456789"
 *             years_of_experience: 10
 *             clinic_address:
 *               street: "123 Medical Center Dr"
 *               city: "New York"
 *               state: "NY"
 *               zip: "10001"
 *     responses:
 *       201:
 *         description: Provider registered successfully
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
 *                   example: Provider registered successfully. Verification email sent.
 *                 data:
 *                   type: object
 *                   properties:
 *                     provider_id:
 *                       type: string
 *                       format: uuid
 *                       description: Generated provider ID
 *                       example: "f79c7902-49a0-4c34-9570-672a8b54012c"
 *                     email:
 *                       type: string
 *                       format: email
 *                       description: Provider's email address
 *                       example: "john.doe@clinic.com"
 *                     verification_status:
 *                       type: string
 *                       enum: [pending, verified, rejected]
 *                       example: pending
 *       400:
 *         description: Validation failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       409:
 *         description: Duplicate entry (email, phone, or license already exists)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/DuplicateError'
 *       429:
 *         description: Rate limit exceeded
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RateLimitError'
 */
router.post('/register', registrationRateLimiter, registerProviderController);

/**
 * @swagger
 * /api/v1/provider/verify-email:
 *   post:
 *     summary: Verify email address
 *     description: Verify a provider's email address using the verification token
 *     tags: [Email Verification]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - token
 *             properties:
 *               token:
 *                 type: string
 *                 description: JWT verification token sent via email
 *                 example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJlbWFpbCI6ImpvaG4uZG9lQGNsaW5pYy5jb20iLCJwcm92aWRlcklkIjoiZjc5Yzc5MDItNDlhMC00YzM0LTk1NzAtNjcyYThiNTQwMTJjIiwidHlwZSI6ImVtYWlsX3ZlcmlmaWNhdGlvbiIsImlhdCI6MTc1MzM1MjU3MiwiZXhwIjoxNzUzNDM4OTcyfQ.UApBKLxVUlHA1KwCEVGydl3TsIdvUwtDuJwRHQ4TW_o"
 *     responses:
 *       200:
 *         description: Email verified successfully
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
 *                   example: Email verified successfully. Welcome to Health First!
 *                 data:
 *                   type: object
 *                   properties:
 *                     provider_id:
 *                       type: string
 *                       format: uuid
 *                     email:
 *                       type: string
 *                       format: email
 *                     verification_status:
 *                       type: string
 *                       enum: [verified]
 *                       example: verified
 *       400:
 *         description: Invalid or expired token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       404:
 *         description: Provider not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       429:
 *         description: Rate limit exceeded
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RateLimitError'
 */
router.post('/verify-email', emailVerificationRateLimiter, verifyEmailController);

/**
 * @swagger
 * /api/v1/provider/resend-verification:
 *   post:
 *     summary: Resend verification email
 *     description: Resend the verification email to a provider's email address
 *     tags: [Email Verification]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Provider's email address
 *                 example: "john.doe@clinic.com"
 *     responses:
 *       200:
 *         description: Verification email sent successfully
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
 *                   example: Verification email sent successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     email:
 *                       type: string
 *                       format: email
 *       400:
 *         description: Email already verified or invalid request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       404:
 *         description: Provider not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       429:
 *         description: Rate limit exceeded
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/RateLimitError'
 */
router.post('/resend-verification', emailVerificationRateLimiter, resendVerificationController);

module.exports = router; 