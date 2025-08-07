# Patient Authentication Implementation

This document outlines the complete patient authentication system that has been implemented alongside the existing provider authentication system.

## Overview

The patient authentication system follows the same patterns and security measures as the provider authentication system, ensuring consistency and maintainability across the codebase.

## Files Created/Modified

### New Files Created

1. **`models/Patient.js`** - Patient data model with MongoDB and Sequelize support
2. **`services/patientService.js`** - Patient business logic and database operations
3. **`controllers/patientController.js`** - Patient HTTP request handlers
4. **`routes/patientRoutes.js`** - Patient API route definitions
5. **`test-patient-auth.js`** - Test file for patient authentication functionality

### Modified Files

1. **`services/authService.js`** - Added patient authentication functions
2. **`controllers/authController.js`** - Added patient authentication controllers
3. **`routes/authRoutes.js`** - Added patient authentication routes
4. **`services/validationService.js`** - Added patient validation schemas
5. **`models/RefreshToken.js`** - Updated to support both providers and patients
6. **`utils/jwtUtils.js`** - Updated to support user types in tokens
7. **`middlewares/auth.js`** - Updated to handle both provider and patient authentication
8. **`config/database.js`** - Added patients table creation
9. **`server.js`** - Added patient routes and rate limiting

## Patient Model Schema

### Core Fields
- `id` - Unique identifier (UUID)
- `first_name`, `last_name` - Patient name
- `email` - Unique email address
- `phone_number` - Unique phone number
- `password_hash` - Hashed password
- `date_of_birth` - Patient's birth date
- `gender` - Gender (male, female, other, prefer_not_to_say)
- `blood_type` - Blood type (A+, A-, B+, B-, AB+, AB-, O+, O-, unknown)

### Emergency Contact
- `emergency_contact.name` - Emergency contact name
- `emergency_contact.relationship` - Relationship to patient
- `emergency_contact.phone` - Emergency contact phone

### Address
- `address.street` - Street address
- `address.city` - City
- `address.state` - State
- `address.zip` - ZIP code

### Medical Information
- `medical_history.allergies` - Array of allergies
- `medical_history.conditions` - Array of medical conditions
- `medical_history.medications` - Array of current medications

### Insurance Information
- `insurance_info.provider` - Insurance provider name
- `insurance_info.policy_number` - Policy number
- `insurance_info.group_number` - Group number

### Account Management
- `verification_status` - Email verification status (pending, verified, rejected)
- `is_active` - Account active status
- `last_login` - Last login timestamp
- `failed_login_attempts` - Count of failed login attempts
- `locked_until` - Account lock timestamp
- `login_count` - Total successful logins

## API Endpoints

### Patient Registration
- **POST** `/api/v1/patient/register` - Register a new patient
- **POST** `/api/v1/patient/verify-email` - Verify email address
- **POST** `/api/v1/patient/resend-verification` - Resend verification email

### Patient Authentication
- **POST** `/api/v1/auth/patient/login` - Patient login
- **POST** `/api/v1/auth/patient/logout` - Patient logout
- **GET** `/api/v1/auth/patient/profile` - Get patient profile

### Patient Management
- **GET** `/api/v1/patient` - Get all patients (with pagination and filters)
- **GET** `/api/v1/patient/:id` - Get patient by ID
- **GET** `/api/v1/patient/health` - Patient service health check

## Security Features

### Authentication Security
- Password hashing with bcrypt (12 salt rounds)
- JWT-based authentication with access and refresh tokens
- Account lockout after 5 failed login attempts (30-minute lock)
- Rate limiting on login attempts (5 per IP per 15 minutes)
- Comprehensive logging of all authentication events

### Data Validation
- Comprehensive input validation using Joi schemas
- Email format validation
- Phone number format validation (international)
- Password strength requirements
- Date of birth validation (cannot be in future)
- Address validation with ZIP code format checking

### Token Security
- Access tokens expire in 1 hour (24 hours with remember_me)
- Refresh tokens expire in 7 days (30 days with remember_me)
- Token rotation on refresh
- User type identification in tokens
- Secure token storage and revocation

## Database Support

### MySQL Support (Primary)
- Full Sequelize ORM integration
- Automatic table creation
- Proper indexing for performance
- Foreign key constraints
- Data type validation

### MongoDB Support (Optional)
- Mongoose ODM integration
- Schema validation
- Indexing for performance
- Virtual fields for computed properties

## Email Verification

### Verification Process
- JWT-based verification tokens
- 24-hour token expiration
- Welcome email on successful verification
- Resend verification functionality
- Rate limiting on verification attempts

## Error Handling

### Comprehensive Error Responses
- Structured error responses with error codes
- Field-specific validation errors
- Appropriate HTTP status codes
- Detailed logging for debugging

### Common Error Codes
- `MISSING_CREDENTIALS` - Required fields missing
- `INVALID_CREDENTIALS` - Wrong email/password
- `ACCOUNT_NOT_VERIFIED` - Email not verified
- `ACCOUNT_INACTIVE` - Account deactivated
- `ACCOUNT_LOCKED` - Account locked due to failed attempts
- `INVALID_TOKEN` - Invalid or expired token

## Testing

### Test File
The `test-patient-auth.js` file provides comprehensive testing for:
- Patient registration
- Patient login
- Profile access
- Authentication middleware

### Test Coverage
- Happy path scenarios
- Error handling
- Validation errors
- Authentication failures
- Token validation

## Usage Examples

### Patient Registration
```javascript
const patientData = {
  first_name: "Jane",
  last_name: "Doe",
  email: "jane.doe@email.com",
  phone_number: "+1234567890",
  password: "SecurePassword123!",
  confirm_password: "SecurePassword123!",
  date_of_birth: "1990-01-01",
  gender: "female",
  blood_type: "O+",
  emergency_contact: {
    name: "John Doe",
    relationship: "Spouse",
    phone: "+1234567891"
  },
  address: {
    street: "123 Main St",
    city: "New York",
    state: "NY",
    zip: "10001"
  }
};

const response = await axios.post('/api/v1/patient/register', patientData);
```

### Patient Login
```javascript
const loginData = {
  identifier: "jane.doe@email.com", // or phone number
  password: "SecurePassword123!",
  remember_me: false
};

const response = await axios.post('/api/v1/auth/patient/login', loginData);
const { access_token, refresh_token } = response.data.data;
```

### Accessing Patient Profile
```javascript
const response = await axios.get('/api/v1/auth/patient/profile', {
  headers: {
    'Authorization': `Bearer ${access_token}`
  }
});
```

## Configuration

### Environment Variables
The system uses the same environment variables as the provider system:
- `DB_TYPE` - Database type (mysql/mongodb)
- `JWT_SECRET` - JWT signing secret
- `JWT_REFRESH_SECRET` - JWT refresh token secret
- `EMAIL_*` - Email configuration for verification

### Database Configuration
- MySQL is the primary database (as configured in `.env`)
- Automatic table creation on startup
- Proper indexing for performance
- Foreign key relationships

## Migration from Provider System

The patient authentication system was built by:
1. Analyzing the existing provider authentication system
2. Creating parallel structures for patients
3. Updating shared components to support both user types
4. Maintaining backward compatibility
5. Following the same patterns and conventions

## Future Enhancements

### Potential Improvements
- Password reset functionality
- Two-factor authentication
- Social login integration
- Advanced medical history management
- Appointment scheduling integration
- Prescription management
- Health records integration

### Scalability Considerations
- Database indexing optimization
- Caching strategies
- API rate limiting refinement
- Microservice architecture
- Load balancing support

## Conclusion

The patient authentication system provides a robust, secure, and scalable foundation for patient management in the Health First application. It follows industry best practices and maintains consistency with the existing provider system while adding the necessary functionality for patient-specific features.

The implementation is production-ready and includes comprehensive error handling, validation, security measures, and testing capabilities. 