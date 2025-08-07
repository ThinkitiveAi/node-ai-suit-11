const express = require('express');
const router = express.Router();
const { registrationRateLimiter, emailVerificationRateLimiter } = require('../middlewares/rateLimiting');
const {
  registerPatientController,
  getPatientByIdController,
  getAllPatientsController,
  verifyEmailController,
  resendVerificationController,
  patientHealthController
} = require('../controllers/patientController');

/**
 * @swagger
 * /api/v1/patient/health:
 *   get:
 *     summary: Patient service health check
 *     description: Check if the patient service is healthy
 *     tags: [Health Check]
 *     responses:
 *       200:
 *         description: Patient service is healthy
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
 *                   example: Patient service is healthy
 *                 data:
 *                   type: object
 *                   properties:
 *                     timestamp:
 *                       type: string
 *                       format: date-time
 *                     service:
 *                       type: string
 *                       example: patient-registration
 *                     version:
 *                       type: string
 *                       example: 1.0.0
 */
router.get('/health', patientHealthController);

/**
 * @swagger
 * /api/v1/patient:
 *   get:
 *     summary: Get all patients
 *     description: Retrieve a paginated list of patients with optional filtering
 *     tags: [Patient Registration]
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
 *         name: search
 *         schema:
 *           type: string
 *         description: Search in name or email
 *       - in: query
 *         name: gender
 *         schema:
 *           type: string
 *           enum: [male, female, other, prefer_not_to_say]
 *         description: Filter by gender
 *       - in: query
 *         name: blood_type
 *         schema:
 *           type: string
 *           enum: [A+, A-, B+, B-, AB+, AB-, O+, O-, unknown]
 *         description: Filter by blood type
 *     responses:
 *       200:
 *         description: Patients retrieved successfully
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
 *                   example: Patients retrieved successfully
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Patient'
 *                 pagination:
 *                   $ref: '#/components/schemas/Pagination'
 */
router.get('/', getAllPatientsController);

/**
 * @swagger
 * /api/v1/patient/{id}:
 *   get:
 *     summary: Get patient by ID
 *     description: Retrieve a specific patient by their ID
 *     tags: [Patient Registration]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Patient ID
 *     responses:
 *       200:
 *         description: Patient retrieved successfully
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
 *                   example: Patient retrieved successfully
 *                 data:
 *                   $ref: '#/components/schemas/Patient'
 *       404:
 *         description: Patient not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 */
router.get('/:id', getPatientByIdController);

/**
 * @swagger
 * /api/v1/patient/register:
 *   post:
 *     summary: Register a new patient
 *     description: |
 *       Register a new patient with comprehensive validation and email verification.
 *       
 *       **Features:**
 *       - Password hashing with bcrypt (12 salt rounds)
 *       - Comprehensive input validation
 *       - Rate limiting (5 attempts per IP per hour)
 *       - Email verification (JWT-based)
 *       - Automatic database table creation
 *       
 *       **Note:** Email verification is in test mode. Configure EMAIL_* variables in .env for production.
 *     tags: [Patient Registration]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PatientRegistration'
 *           example:
 *             first_name: "Jane"
 *             last_name: "Doe"
 *             email: "jane.doe@email.com"
 *             phone_number: "+1234567890"
 *             password: "SecurePassword123!"
 *             confirm_password: "SecurePassword123!"
 *             date_of_birth: "1990-01-01"
 *             gender: "female"
 *             blood_type: "O+"
 *             emergency_contact:
 *               name: "John Doe"
 *               relationship: "Spouse"
 *               phone: "+1234567891"
 *             address:
 *               street: "123 Main St"
 *               city: "New York"
 *               state: "NY"
 *               zip: "10001"
 *             medical_history:
 *               allergies: ["Penicillin", "Peanuts"]
 *               conditions: ["Hypertension"]
 *               medications:
 *                 - name: "Lisinopril"
 *                   dosage: "10mg"
 *                   frequency: "Once daily"
 *             insurance_info:
 *               provider: "Blue Cross Blue Shield"
 *               policy_number: "BCBS123456"
 *               group_number: "GRP789"
 *     responses:
 *       201:
 *         description: Patient registered successfully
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
 *                   example: Patient registered successfully. Verification email sent.
 *                 data:
 *                   type: object
 *                   properties:
 *                     patient_id:
 *                       type: string
 *                       format: uuid
 *                       description: Generated patient ID
 *                       example: "f79c7902-49a0-4c34-9570-672a8b54012c"
 *                     email:
 *                       type: string
 *                       format: email
 *                       description: Patient's email address
 *                       example: "jane.doe@email.com"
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
 *         description: Duplicate entry (email or phone already exists)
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
router.post('/register', registrationRateLimiter, registerPatientController);

/**
 * @swagger
 * /api/v1/patient/verify-email:
 *   post:
 *     summary: Verify email address
 *     description: Verify a patient's email address using the verification token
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
 *                 example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJlbWFpbCI6ImpvaG4uZG9lQGNsaW5pYy5jb20iLCJwYXRpZW50SWQiOiJmNzljNzkwMi00OWEwLTRjMzQtOTU3MC02NzJhOGI1NDAxMmMiLCJ0eXBlIjoiZW1haWxfdmVyaWZpY2F0aW9uIiwiaWF0IjoxNzUzMzUyNTcyLCJleHAiOjE3NTM0Mzg5NzJ9.example"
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
 *                     patient_id:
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
 *         description: Patient not found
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
 * /api/v1/patient/resend-verification:
 *   post:
 *     summary: Resend verification email
 *     description: Resend the verification email to a patient's email address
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
 *                 description: Patient's email address
 *                 example: "jane.doe@email.com"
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
 *         description: Patient not found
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