# Health First - Provider Registration Backend

A comprehensive backend system for healthcare provider registration with secure authentication, comprehensive validation, and email verification.

## Features

- **Secure Provider Registration** with comprehensive validation
- **Multi-Database Support** (MongoDB, MySQL, PostgreSQL)
- **Email Verification** with JWT tokens
- **Rate Limiting** to prevent abuse
- **Password Security** with bcrypt hashing
- **Comprehensive Logging** with Winston
- **Input Sanitization** and validation
- **RESTful API** with proper error handling
- **Unit and Integration Tests** with Jest

## Tech Stack

- **Node.js** with Express.js
- **MongoDB** / **MySQL** / **PostgreSQL** support
- **Joi** for validation
- **bcryptjs** for password hashing
- **JWT** for email verification
- **Nodemailer** for email sending
- **Winston** for logging
- **Jest** for testing

## Prerequisites

- Node.js (v16 or higher)
- MongoDB, MySQL, or PostgreSQL
- SMTP server for email sending

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd health-first-server
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Update the `.env` file with your configuration:
   ```env
   # Server Configuration
   NODE_ENV=development
   PORT=3000

   # Database Configuration
   DB_TYPE=mongodb
   DB_HOST=localhost
   DB_PORT=27017
   DB_NAME=health_first_db
   DB_USERNAME=onkar
   DB_PASSWORD=Onkar@123

   # JWT Configuration
   JWT_SECRET=your-super-secret-jwt-key-change-in-production
   JWT_EXPIRES_IN=24h

   # Email Configuration
   EMAIL_HOST=smtp.gmail.com
   EMAIL_PORT=587
   EMAIL_USER=your-email@gmail.com
   EMAIL_PASS=your-app-password
   EMAIL_FROM=noreply@healthfirst.com

   # Rate Limiting
   RATE_LIMIT_WINDOW_MS=3600000
   RATE_LIMIT_MAX_REQUESTS=5

   # Password Configuration
   BCRYPT_SALT_ROUNDS=12
   ```

4. **Start the server**
   ```bash
   # Development mode
   npm run dev

   # Production mode
   npm start
   ```

## API Documentation

### Provider Registration

#### POST /api/v1/provider/register

Register a new healthcare provider.

**Request Body:**
```json
{
  "first_name": "John",
  "last_name": "Doe",
  "email": "john.doe@clinic.com",
  "phone_number": "+1234567890",
  "password": "SecurePassword123!",
  "confirm_password": "SecurePassword123!",
  "specialization": "Cardiology",
  "license_number": "MD123456789",
  "years_of_experience": 10,
  "clinic_address": {
    "street": "123 Medical Center Dr",
    "city": "New York",
    "state": "NY",
    "zip": "10001"
  }
}
```

**Success Response (201):**
```json
{
  "success": true,
  "message": "Provider registered successfully. Verification email sent.",
  "data": {
    "provider_id": "uuid-here",
    "email": "john.doe@clinic.com",
    "verification_status": "pending"
  }
}
```

**Error Response (400):**
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    {
      "field": "email",
      "message": "Please provide a valid email address"
    }
  ]
}
```

#### GET /api/v1/provider/specializations

Get list of valid specializations.

**Success Response (200):**
```json
{
  "success": true,
  "message": "Specializations retrieved successfully",
  "data": [
    "Cardiology",
    "Dermatology",
    "Endocrinology",
    "General Practice",
    "Internal Medicine",
    "Pediatrics",
    "Surgery"
  ]
}
```

#### GET /api/v1/provider/:id

Get provider by ID.

**Success Response (200):**
```json
{
  "success": true,
  "message": "Provider retrieved successfully",
  "data": {
    "_id": "provider-id",
    "first_name": "John",
    "last_name": "Doe",
    "email": "john.doe@clinic.com",
    "phone_number": "+1234567890",
    "specialization": "Cardiology",
    "license_number": "MD123456789",
    "years_of_experience": 10,
    "clinic_address": {
      "street": "123 Medical Center Dr",
      "city": "New York",
      "state": "NY",
      "zip": "10001"
    },
    "verification_status": "pending",
    "is_active": true,
    "created_at": "2024-01-01T00:00:00.000Z",
    "updated_at": "2024-01-01T00:00:00.000Z"
  }
}
```

#### GET /api/v1/provider

Get all providers with pagination and filters.

**Query Parameters:**
- `page` (number): Page number (default: 1)
- `limit` (number): Items per page (default: 10)
- `status` (string): Filter by verification status
- `specialization` (string): Filter by specialization
- `search` (string): Search in name, email, or specialization

**Success Response (200):**
```json
{
  "success": true,
  "message": "Providers retrieved successfully",
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "pages": 3
  }
}
```

#### POST /api/v1/provider/verify-email

Verify email with token.

**Request Body:**
```json
{
  "token": "jwt-verification-token"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Email verified successfully. Welcome to Health First!",
  "data": {
    "provider_id": "provider-id",
    "email": "john.doe@clinic.com",
    "verification_status": "verified"
  }
}
```

#### POST /api/v1/provider/resend-verification

Resend verification email.

**Request Body:**
```json
{
  "email": "john.doe@clinic.com"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Verification email sent successfully",
  "data": {
    "email": "john.doe@clinic.com"
  }
}
```

## Validation Rules

### Required Fields
- `first_name`: 2-50 characters, letters only
- `last_name`: 2-50 characters, letters only
- `email`: Valid email format, unique
- `phone_number`: International format, unique
- `password`: 8+ characters, uppercase, lowercase, number, special character
- `confirm_password`: Must match password
- `specialization`: 3-100 characters, from predefined list or custom
- `license_number`: 3-50 alphanumeric characters, unique
- `clinic_address`: Complete address object

### Optional Fields
- `years_of_experience`: 0-50 years
- `license_document_url`: URL string

## Security Features

- **Password Hashing**: bcrypt with 12 salt rounds
- **Rate Limiting**: 5 registration attempts per IP per hour
- **Input Sanitization**: All inputs are trimmed and validated
- **Email Verification**: Required before account activation
- **JWT Tokens**: Secure email verification tokens
- **CORS Protection**: Configurable CORS settings
- **Helmet**: Security headers
- **Input Validation**: Comprehensive validation with Joi

## Database Schema

### Provider Schema
```javascript
{
  _id: String (UUID),
  first_name: String (required, 2-50 chars),
  last_name: String (required, 2-50 chars),
  email: String (required, unique, valid email),
  phone_number: String (required, unique, valid phone),
  password_hash: String (required),
  specialization: String (required, 3-100 chars),
  license_number: String (required, unique, alphanumeric),
  years_of_experience: Number (optional, 0-50),
  clinic_address: {
    street: String (required, max 200),
    city: String (required, max 100),
    state: String (required, max 50),
    zip: String (required, valid postal code)
  },
  verification_status: String (enum: pending/verified/rejected, default: pending),
  license_document_url: String (optional),
  is_active: Boolean (default: true),
  created_at: Date,
  updated_at: Date
}
```

## Testing

Run the test suite:

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

## Project Structure

```
├── config/
│   └── database.js          # Database configuration
├── controllers/
│   └── providerController.js # Provider API controllers
├── middlewares/
│   ├── errorHandler.js      # Global error handler
│   └── rateLimiting.js      # Rate limiting middleware
├── models/
│   └── Provider.js          # Provider data model
├── routes/
│   └── providerRoutes.js    # API routes
├── services/
│   ├── providerService.js   # Business logic
│   └── validationService.js # Validation logic
├── utils/
│   ├── emailUtils.js        # Email utilities
│   ├── logger.js           # Logging configuration
│   └── passwordUtils.js    # Password utilities
├── tests/
│   ├── provider.test.js    # Test suite
│   └── setup.js           # Test setup
├── logs/                   # Application logs
├── .env                   # Environment variables
├── jest.config.js         # Jest configuration
├── package.json           # Dependencies and scripts
├── server.js             # Main application file
└── README.md             # This file
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment mode | `development` |
| `PORT` | Server port | `3000` |
| `DB_TYPE` | Database type (mongodb/mysql/postgres) | `mongodb` |
| `DB_HOST` | Database host | `localhost` |
| `DB_PORT` | Database port | `27017` |
| `DB_NAME` | Database name | `health_first_db` |
| `DB_USERNAME` | Database username | `onkar` |
| `DB_PASSWORD` | Database password | `Onkar@123` |
| `JWT_SECRET` | JWT secret key | Required |
| `EMAIL_HOST` | SMTP host | Required |
| `EMAIL_PORT` | SMTP port | `587` |
| `EMAIL_USER` | SMTP username | Required |
| `EMAIL_PASS` | SMTP password | Required |
| `BCRYPT_SALT_ROUNDS` | Password salt rounds | `12` |

## Rate Limiting

- **Registration**: 5 attempts per IP per hour
- **Email Verification**: 3 attempts per IP per hour
- **General API**: 100 requests per IP per 15 minutes

## Logging

The application uses Winston for logging with the following levels:
- **Error**: Application errors
- **Warn**: Warning messages
- **Info**: General information
- **Debug**: Debug information

Logs are stored in the `logs/` directory:
- `error.log`: Error level logs
- `combined.log`: All logs

## Error Handling

The application includes comprehensive error handling:
- **Validation Errors**: 400 Bad Request
- **Duplicate Entries**: 409 Conflict
- **Not Found**: 404 Not Found
- **Rate Limit Exceeded**: 429 Too Many Requests
- **Server Errors**: 500 Internal Server Error

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Run the test suite
6. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For support and questions, please contact the development team. 