const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Health First - Healthcare Provider & Patient API',
      version: '2.0.0',
      description: `A comprehensive API for healthcare provider and patient registration, authentication, availability management, and appointment booking with secure JWT-based authentication.

## Features
- **Secure Registration**: Password hashing with bcrypt (12 salt rounds)
- **JWT Authentication**: Access and refresh token system with automatic rotation
- **Session Management**: Secure refresh token storage with revocation
- **Rate Limiting**: Login (5 attempts per 15 min), Registration (5 per hour), General (100 per 15 min)
- **Account Security**: Automatic lockout after 5 failed login attempts for 30 minutes
- **Email Verification**: JWT-based email verification system
- **Provider Availability Management**: Create, update, delete availability slots
- **Appointment Booking**: Search and book appointments with providers
- **Database Support**: MySQL with automatic table creation
- **Input Sanitization**: All inputs are sanitized and validated
- **Audit Logging**: Complete request/response logging

## Authentication Flow
1. **Registration**: Providers and patients register with email verification
2. **Login**: Users log in with email/phone + password
3. **Token Management**: Access tokens (1h/24h), Refresh tokens (7d/30d)
4. **Session Control**: Logout single session or all sessions
5. **Security**: Rate limiting, account lockout, brute force protection

## Provider Availability Management
- **Create Availability**: Set recurring or single availability slots
- **Update Availability**: Modify existing availability slots
- **Delete Availability**: Remove availability slots with options
- **Get Provider Slots**: Patients can view available slots for specific providers

## Appointment Booking
- **Search Slots**: Search for available appointments by criteria
- **Book Appointment**: Book available slots with providers
- **Cancel Appointment**: Cancel booked appointments
- **View Appointments**: View patient and provider appointments

## Database Configuration
- **Current Setup**: MySQL with automatic table creation
- **Tables**: \`providers\`, \`patients\`, \`refresh_tokens\`, \`provider_availability\`, \`appointment_slots\`
- **Auto-sync**: Tables are automatically created/updated in development

## Email Configuration
- **Status**: Test mode (configure EMAIL_* variables in .env for production)
- **Verification**: JWT tokens with 24-hour expiration
- **Fallback**: Registration succeeds even if email sending fails

## Rate Limiting
- **Login**: 5 failed attempts per IP per 15 minutes
- **Registration**: 5 attempts per IP per hour
- **Email Verification**: 10 attempts per IP per hour
- **General API**: 100 requests per IP per 15 minutes`,
      contact: {
        name: 'API Support',
        email: 'support@healthfirst.com'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      }
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Development server'
      },
      {
        url: 'https://api.healthfirst.com',
        description: 'Production server'
      }
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT access token for authenticated endpoints'
        }
      },
      schemas: {
        ProviderRegistration: {
          type: 'object',
          required: [
            'first_name', 'last_name', 'email', 'phone_number', 
            'password', 'confirm_password', 'specialization', 
            'license_number', 'clinic_address'
          ],
          properties: {
            first_name: {
              type: 'string',
              minLength: 2,
              maxLength: 50,
              description: 'Provider\'s first name (letters, spaces, hyphens, apostrophes only)',
              example: 'John'
            },
            last_name: {
              type: 'string',
              minLength: 2,
              maxLength: 50,
              description: 'Provider\'s last name (letters, spaces, hyphens, apostrophes only)',
              example: 'Doe'
            },
            email: {
              type: 'string',
              format: 'email',
              maxLength: 255,
              description: 'Provider\'s email address (must be unique)',
              example: 'john.doe@clinic.com'
            },
            phone_number: {
              type: 'string',
              pattern: '^\\+?[1-9]\\d{1,14}$',
              description: 'International phone number format',
              example: '+1234567890'
            },
            password: {
              type: 'string',
              minLength: 8,
              maxLength: 128,
              description: 'Password with at least one uppercase, lowercase, number, and special character',
              example: 'SecurePass123!'
            },
            confirm_password: {
              type: 'string',
              description: 'Must match password field',
              example: 'SecurePass123!'
            },
            date_of_birth: {
              type: 'string',
              format: 'date',
              description: 'Provider\'s date of birth (cannot be in future)',
              example: '1985-03-20'
            },
            gender: {
              type: 'string',
              enum: ['male', 'female', 'other', 'prefer_not_to_say'],
              description: 'Provider\'s gender',
              example: 'male'
            },
            specialization: {
              type: 'string',
              enum: ['Cardiology', 'Neurology', 'Orthopedics', 'Pediatrics', 'Dermatology', 'Oncology', 'Psychiatry', 'General Practice', 'Emergency Medicine', 'Radiology'],
              description: 'Medical specialization',
              example: 'Cardiology'
            },
            years_of_experience: {
              type: 'integer',
              minimum: 0,
              maximum: 50,
              description: 'Years of medical experience',
              example: 15
            },
            license_number: {
              type: 'string',
              maxLength: 50,
              description: 'Medical license number',
              example: 'MD123456'
            },
            clinic_name: {
              type: 'string',
              maxLength: 100,
              description: 'Name of the clinic or practice',
              example: 'Cardiology Associates'
            },
            clinic_address: {
              type: 'object',
              required: ['street', 'city', 'state', 'zip'],
              properties: {
                street: {
                  type: 'string',
                  maxLength: 200,
                  description: 'Street address',
                  example: '123 Medical Center Dr'
                },
                city: {
                  type: 'string',
                  maxLength: 100,
                  description: 'City name',
                  example: 'New York'
                },
                state: {
                  type: 'string',
                  maxLength: 50,
                  description: 'State or province',
                  example: 'NY'
                },
                zip: {
                  type: 'string',
                  pattern: '^\\d{5}(-\\d{4})?$',
                  description: 'ZIP code (5 or 9 digits)',
                  example: '10001'
                }
              }
            },
            clinic_phone: {
              type: 'string',
              pattern: '^\\+?[1-9]\\d{1,14}$',
              description: 'Clinic phone number',
              example: '+1234567890'
            },
            insurance_accepted: {
              type: 'array',
              items: {
                type: 'string'
              },
              description: 'List of accepted insurance providers',
              example: ['Blue Cross', 'Aetna', 'Cigna']
            },
            education: {
              type: 'object',
              properties: {
                medical_school: {
                  type: 'string',
                  maxLength: 100,
                  description: 'Medical school attended',
                  example: 'Harvard Medical School'
                },
                graduation_year: {
                  type: 'integer',
                  minimum: 1950,
                  maximum: 2024,
                  description: 'Year of medical school graduation',
                  example: 2010
                },
                residency: {
                  type: 'string',
                  maxLength: 100,
                  description: 'Residency program',
                  example: 'Johns Hopkins Hospital'
                }
              }
            },
            certifications: {
              type: 'array',
              items: {
                type: 'string'
              },
              description: 'Professional certifications',
              example: ['Board Certified in Cardiology', 'Fellowship in Interventional Cardiology']
            }
          }
        },
        PatientRegistration: {
          type: 'object',
          required: [
            'first_name', 'last_name', 'email', 'phone_number', 
            'password', 'confirm_password', 'date_of_birth', 
            'gender', 'emergency_contact', 'address'
          ],
          properties: {
            first_name: {
              type: 'string',
              minLength: 2,
              maxLength: 50,
              description: 'Patient\'s first name (letters, spaces, hyphens, apostrophes only)',
              example: 'Jane'
            },
            last_name: {
              type: 'string',
              minLength: 2,
              maxLength: 50,
              description: 'Patient\'s last name (letters, spaces, hyphens, apostrophes only)',
              example: 'Smith'
            },
            email: {
              type: 'string',
              format: 'email',
              maxLength: 255,
              description: 'Patient\'s email address (must be unique)',
              example: 'jane.smith@example.com'
            },
            phone_number: {
              type: 'string',
              pattern: '^\\+?[1-9]\\d{1,14}$',
              description: 'International phone number format',
              example: '+1234567890'
            },
            password: {
              type: 'string',
              minLength: 8,
              maxLength: 128,
              description: 'Password with at least one uppercase, lowercase, number, and special character',
              example: 'PatientPass123!'
            },
            confirm_password: {
              type: 'string',
              description: 'Must match password field',
              example: 'PatientPass123!'
            },
            date_of_birth: {
              type: 'string',
              format: 'date',
              description: 'Patient\'s date of birth (cannot be in future)',
              example: '1990-05-15'
            },
            gender: {
              type: 'string',
              enum: ['male', 'female', 'other', 'prefer_not_to_say'],
              description: 'Patient\'s gender',
              example: 'female'
            },
            blood_type: {
              type: 'string',
              enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'],
              description: 'Patient\'s blood type',
              example: 'O+'
            },
            emergency_contact: {
              type: 'object',
              required: ['name', 'relationship', 'phone'],
              properties: {
                name: {
                  type: 'string',
                  maxLength: 100,
                  description: 'Emergency contact name',
                  example: 'John Smith'
                },
                relationship: {
                  type: 'string',
                  maxLength: 50,
                  description: 'Relationship to patient',
                  example: 'spouse'
                },
                phone: {
                  type: 'string',
                  pattern: '^\\+?[1-9]\\d{1,14}$',
                  description: 'Emergency contact phone number',
                  example: '+1234567891'
                }
              }
            },
            address: {
              type: 'object',
              required: ['street', 'city', 'state', 'zip'],
              properties: {
                street: {
                  type: 'string',
                  maxLength: 200,
                  description: 'Street address',
                  example: '123 Main St'
                },
                city: {
                  type: 'string',
                  maxLength: 100,
                  description: 'City name',
                  example: 'New York'
                },
                state: {
                  type: 'string',
                  maxLength: 50,
                  description: 'State or province',
                  example: 'NY'
                },
                zip: {
                  type: 'string',
                  pattern: '^\\d{5}(-\\d{4})?$',
                  description: 'ZIP code (5 or 9 digits)',
                  example: '10001'
                }
              }
            },
            medical_history: {
              type: 'object',
              properties: {
                allergies: {
                  type: 'array',
                  items: {
                    type: 'string'
                  },
                  description: 'List of allergies',
                  example: ['Penicillin', 'Peanuts']
                },
                conditions: {
                  type: 'array',
                  items: {
                    type: 'string'
                  },
                  description: 'Medical conditions',
                  example: ['Hypertension', 'Diabetes']
                },
                medications: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      name: {
                        type: 'string',
                        description: 'Medication name'
                      },
                      dosage: {
                        type: 'string',
                        description: 'Medication dosage'
                      },
                      frequency: {
                        type: 'string',
                        description: 'Medication frequency'
                      }
                    }
                  },
                  description: 'Current medications'
                }
              }
            },
            insurance_info: {
              type: 'object',
              properties: {
                provider: {
                  type: 'string',
                  maxLength: 100,
                  description: 'Insurance provider name',
                  example: 'Blue Cross'
                },
                policy_number: {
                  type: 'string',
                  maxLength: 50,
                  description: 'Insurance policy number',
                  example: 'BC123456'
                },
                group_number: {
                  type: 'string',
                  maxLength: 50,
                  description: 'Insurance group number',
                  example: 'GRP789'
                }
              }
            }
          }
        },
        LoginRequest: {
          type: 'object',
          required: ['identifier', 'password'],
          properties: {
            identifier: {
              type: 'string',
              description: 'Email address or phone number',
              example: 'john.doe@clinic.com'
            },
            password: {
              type: 'string',
              description: 'User password',
              example: 'SecurePass123!'
            },
            remember_me: {
              type: 'boolean',
              default: false,
              description: 'Extend token expiry (24h access, 30d refresh)',
              example: false
            }
          }
        },
        LoginResponse: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: true
            },
            message: {
              type: 'string',
              example: 'Login successful'
            },
            data: {
              type: 'object',
              properties: {
                access_token: {
                  type: 'string',
                  description: 'JWT access token',
                  example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
                },
                refresh_token: {
                  type: 'string',
                  description: 'JWT refresh token',
                  example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
                },
                expires_in: {
                  type: 'integer',
                  description: 'Access token expiry in seconds',
                  example: 3600
                },
                token_type: {
                  type: 'string',
                  example: 'Bearer'
                }
              }
            }
          }
        },
        ProviderAvailability: {
          type: 'object',
          required: ['date', 'start_time', 'end_time', 'appointment_type'],
          properties: {
            date: {
              type: 'string',
              format: 'date',
              description: 'Availability date',
              example: '2025-08-01'
            },
            start_time: {
              type: 'string',
              pattern: '^([01]?[0-9]|2[0-3]):[0-5][0-9]$',
              description: 'Start time in HH:MM format',
              example: '09:00'
            },
            end_time: {
              type: 'string',
              pattern: '^([01]?[0-9]|2[0-3]):[0-5][0-9]$',
              description: 'End time in HH:MM format',
              example: '17:00'
            },
            timezone: {
              type: 'string',
              description: 'Timezone for the availability',
              example: 'America/New_York'
            },
            slot_duration: {
              type: 'integer',
              minimum: 15,
              maximum: 120,
              default: 30,
              description: 'Duration of each appointment slot in minutes',
              example: 45
            },
            break_duration: {
              type: 'integer',
              minimum: 0,
              maximum: 60,
              default: 0,
              description: 'Break duration between slots in minutes',
              example: 15
            },
            is_recurring: {
              type: 'boolean',
              default: false,
              description: 'Whether this is a recurring availability',
              example: true
            },
            recurrence_pattern: {
              type: 'string',
              enum: ['daily', 'weekly', 'monthly'],
              description: 'Recurrence pattern for recurring availability',
              example: 'weekly'
            },
            recurrence_end_date: {
              type: 'string',
              format: 'date',
              description: 'End date for recurring availability',
              example: '2025-12-31'
            },
            appointment_type: {
              type: 'string',
              description: 'Type of appointment',
              example: 'consultation'
            },
            location: {
              type: 'string',
              description: 'Location for appointments',
              example: 'Main Clinic'
            },
            pricing: {
              type: 'object',
              properties: {
                base_fee: {
                  type: 'number',
                  description: 'Base fee for appointment',
                  example: 150
                },
                insurance_accepted: {
                  type: 'boolean',
                  description: 'Whether insurance is accepted',
                  example: true
                },
                payment_methods: {
                  type: 'array',
                  items: {
                    type: 'string'
                  },
                  description: 'Accepted payment methods',
                  example: ['cash', 'credit_card', 'insurance']
                }
              }
            },
            special_requirements: {
              type: 'array',
              items: {
                type: 'string'
              },
              description: 'Special requirements for appointments',
              example: ['Please bring medical records', 'Fasting required']
            },
            notes: {
              type: 'string',
              description: 'Additional notes',
              example: 'Weekly neurology consultations'
            }
          }
        },
        AppointmentSlot: {
          type: 'object',
          properties: {
            slot_id: {
              type: 'string',
              description: 'Unique slot identifier',
              example: '7f57a259-b7dd-4e2b-821c-1e8511568a53'
            },
            date: {
              type: 'string',
              format: 'date',
              description: 'Appointment date',
              example: '2025-08-01'
            },
            start_time: {
              type: 'string',
              description: 'Start time',
              example: '09:00'
            },
            end_time: {
              type: 'string',
              description: 'End time',
              example: '09:45'
            },
            appointment_type: {
              type: 'string',
              description: 'Type of appointment',
              example: 'consultation'
            },
            status: {
              type: 'string',
              enum: ['available', 'booked', 'cancelled'],
              description: 'Slot status',
              example: 'available'
            },
            provider: {
              type: 'object',
              properties: {
                id: {
                  type: 'string',
                  description: 'Provider ID'
                },
                name: {
                  type: 'string',
                  description: 'Provider name'
                },
                specialization: {
                  type: 'string',
                  description: 'Medical specialization'
                },
                years_of_experience: {
                  type: 'integer',
                  description: 'Years of experience'
                },
                clinic_address: {
                  type: 'string',
                  description: 'Clinic address'
                }
              }
            }
          }
        },
        BookingRequest: {
          type: 'object',
          required: ['appointment_type'],
          properties: {
            appointment_type: {
              type: 'string',
              description: 'Type of appointment',
              example: 'consultation'
            },
            notes: {
              type: 'string',
              description: 'Additional notes for the appointment',
              example: 'Regular checkup appointment'
            }
          }
        },
        BookingResponse: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: true
            },
            message: {
              type: 'string',
              example: 'Appointment booked successfully'
            },
            data: {
              type: 'object',
              properties: {
                booking_reference: {
                  type: 'string',
                  description: 'Unique booking reference',
                  example: 'APT-1753883268504-ik1l4sbv4'
                },
                slot_id: {
                  type: 'string',
                  description: 'Slot ID that was booked'
                },
                appointment_type: {
                  type: 'string',
                  description: 'Type of appointment'
                },
                start_time: {
                  type: 'string',
                  format: 'date-time',
                  description: 'Appointment start time'
                },
                end_time: {
                  type: 'string',
                  format: 'date-time',
                  description: 'Appointment end time'
                }
              }
            }
          }
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              example: false
            },
            message: {
              type: 'string',
              example: 'Validation failed'
            },
            errors: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  field: {
                    type: 'string',
                    description: 'Field name with error'
                  },
                  message: {
                    type: 'string',
                    description: 'Error message'
                  }
                }
              }
            }
          }
        }
      }
    },
    tags: [
      {
        name: 'Provider Authentication',
        description: 'Healthcare provider registration, login, and authentication'
      },
      {
        name: 'Patient Authentication',
        description: 'Patient registration, login, and authentication'
      },
      {
        name: 'Authentication',
        description: 'General authentication endpoints (login, logout, token refresh)'
      },
      {
        name: 'Data Retrieval',
        description: 'Endpoints for retrieving providers, patients, and specializations'
      },
      {
        name: 'Provider Availability',
        description: 'Healthcare provider availability management and scheduling'
      },
      {
        name: 'Appointment Booking',
        description: 'Patient appointment search and booking functionality'
      },
      {
        name: 'Appointment Management',
        description: 'Appointment management for both providers and patients'
      }
    ]
  },
  apis: ['./routes/*.js', './controllers/*.js', './server.js']
};

const specs = swaggerJsdoc(options);

module.exports = specs; 