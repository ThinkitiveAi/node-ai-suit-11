const Joi = require('joi');
const { logger } = require('../utils/logger');

// Predefined specializations for validation
const VALID_SPECIALIZATIONS = [
  'Cardiology',
  'Dermatology',
  'Endocrinology',
  'Gastroenterology',
  'General Practice',
  'Geriatrics',
  'Hematology',
  'Infectious Disease',
  'Internal Medicine',
  'Nephrology',
  'Neurology',
  'Obstetrics and Gynecology',
  'Oncology',
  'Ophthalmology',
  'Orthopedics',
  'Otolaryngology',
  'Pathology',
  'Pediatrics',
  'Physical Medicine and Rehabilitation',
  'Psychiatry',
  'Pulmonology',
  'Radiology',
  'Rheumatology',
  'Surgery',
  'Urology',
  'Emergency Medicine',
  'Family Medicine',
  'Preventive Medicine',
  'Sports Medicine',
  'Pain Management',
  'Addiction Medicine',
  'Sleep Medicine',
  'Hospice and Palliative Medicine'
];

// Address schema
const addressSchema = Joi.object({
  street: Joi.string()
    .required()
    .trim()
    .max(200)
    .messages({
      'string.empty': 'Street address is required',
      'string.max': 'Street address cannot exceed 200 characters',
      'any.required': 'Street address is required'
    }),
  city: Joi.string()
    .required()
    .trim()
    .max(100)
    .messages({
      'string.empty': 'City is required',
      'string.max': 'City name cannot exceed 100 characters',
      'any.required': 'City is required'
    }),
  state: Joi.string()
    .required()
    .trim()
    .max(50)
    .messages({
      'string.empty': 'State is required',
      'string.max': 'State name cannot exceed 50 characters',
      'any.required': 'State is required'
    }),
  zip: Joi.string()
    .required()
    .trim()
    .pattern(/^\d{5}(-\d{4})?$/)
    .messages({
      'string.empty': 'ZIP code is required',
      'string.pattern.base': 'Please provide a valid ZIP code (e.g., 12345 or 12345-6789)',
      'any.required': 'ZIP code is required'
    })
});

// Main provider registration schema
const providerRegistrationSchema = Joi.object({
  first_name: Joi.string()
    .required()
    .trim()
    .min(2)
    .max(50)
    .pattern(/^[a-zA-Z\s'-]+$/)
    .messages({
      'string.empty': 'First name is required',
      'string.min': 'First name must be at least 2 characters long',
      'string.max': 'First name cannot exceed 50 characters',
      'string.pattern.base': 'First name can only contain letters, spaces, hyphens, and apostrophes',
      'any.required': 'First name is required'
    }),
  last_name: Joi.string()
    .required()
    .trim()
    .min(2)
    .max(50)
    .pattern(/^[a-zA-Z\s'-]+$/)
    .messages({
      'string.empty': 'Last name is required',
      'string.min': 'Last name must be at least 2 characters long',
      'string.max': 'Last name cannot exceed 50 characters',
      'string.pattern.base': 'Last name can only contain letters, spaces, hyphens, and apostrophes',
      'any.required': 'Last name is required'
    }),
  email: Joi.string()
    .required()
    .email()
    .lowercase()
    .trim()
    .max(255)
    .messages({
      'string.empty': 'Email is required',
      'string.email': 'Please provide a valid email address',
      'string.max': 'Email cannot exceed 255 characters',
      'any.required': 'Email is required'
    }),
  phone_number: Joi.string()
    .required()
    .trim()
    .pattern(/^\+?[1-9]\d{1,14}$/)
    .messages({
      'string.empty': 'Phone number is required',
      'string.pattern.base': 'Please provide a valid international phone number (e.g., +1234567890 or 1234567890)',
      'any.required': 'Phone number is required'
    }),
  password: Joi.string()
    .required()
    .min(8)
    .max(128)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?])[A-Za-z\d!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]{8,}$/)
    .messages({
      'string.empty': 'Password is required',
      'string.min': 'Password must be at least 8 characters long',
      'string.max': 'Password cannot exceed 128 characters',
      'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
      'any.required': 'Password is required'
    }),
  confirm_password: Joi.string()
    .required()
    .valid(Joi.ref('password'))
    .messages({
      'string.empty': 'Password confirmation is required',
      'any.only': 'Passwords do not match',
      'any.required': 'Password confirmation is required'
    }),
  specialization: Joi.string()
    .required()
    .trim()
    .min(3)
    .max(100)
    .custom((value, helpers) => {
      const normalizedValue = value.toLowerCase();
      const isValidPredefined = VALID_SPECIALIZATIONS.some(spec => 
        spec.toLowerCase() === normalizedValue
      );
      
      if (!isValidPredefined) {
        if (!/^[a-zA-Z\s&,()-]+$/.test(value)) {
          return helpers.error('string.pattern.base');
        }
      }
      
      return value;
    })
    .messages({
      'string.empty': 'Specialization is required',
      'string.min': 'Specialization must be at least 3 characters long',
      'string.max': 'Specialization cannot exceed 100 characters',
      'string.pattern.base': 'Specialization can only contain letters, spaces, hyphens, parentheses, commas, and ampersands',
      'any.required': 'Specialization is required'
    }),
  license_number: Joi.string()
    .required()
    .trim()
    .pattern(/^[A-Za-z0-9]+$/)
    .min(3)
    .max(50)
    .messages({
      'string.empty': 'License number is required',
      'string.pattern.base': 'License number must contain only alphanumeric characters',
      'string.min': 'License number must be at least 3 characters long',
      'string.max': 'License number cannot exceed 50 characters',
      'any.required': 'License number is required'
    }),
  years_of_experience: Joi.number()
    .integer()
    .min(0)
    .max(50)
    .optional()
    .messages({
      'number.base': 'Years of experience must be a number',
      'number.integer': 'Years of experience must be a whole number',
      'number.min': 'Years of experience cannot be negative',
      'number.max': 'Years of experience cannot exceed 50'
    }),
  clinic_address: addressSchema
    .required()
    .messages({
      'any.required': 'Clinic address is required'
    })
});

const validateProviderRegistration = (data) => {
  try {
    const { error, value } = providerRegistrationSchema.validate(data, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      logger.warn('Provider registration validation failed', {
        errors: errors.map(e => `${e.field}: ${e.message}`).join(', '),
        email: data.email
      });

      return {
        isValid: false,
        errors,
        sanitizedData: null
      };
    }

    const sanitizedData = {
      ...value,
      email: value.email.toLowerCase().trim(),
      first_name: value.first_name.trim(),
      last_name: value.last_name.trim(),
      phone_number: value.phone_number.trim(),
      specialization: value.specialization.trim(),
      license_number: value.license_number.trim(),
      clinic_address: {
        street: value.clinic_address.street.trim(),
        city: value.clinic_address.city.trim(),
        state: value.clinic_address.state.trim(),
        zip: value.clinic_address.zip.trim()
      }
    };

    logger.debug('Provider registration validation successful', {
      email: sanitizedData.email
    });

    return {
      isValid: true,
      errors: [],
      sanitizedData
    };
  } catch (error) {
    logger.error('Error during provider registration validation:', error);
    return {
      isValid: false,
      errors: [{ field: 'validation', message: 'Validation error occurred' }],
      sanitizedData: null
    };
  }
};

// Emergency contact schema
const emergencyContactSchema = Joi.object({
  name: Joi.string()
    .required()
    .trim()
    .max(100)
    .pattern(/^[a-zA-Z\s'-]+$/)
    .messages({
      'string.empty': 'Emergency contact name is required',
      'string.max': 'Emergency contact name cannot exceed 100 characters',
      'string.pattern.base': 'Emergency contact name can only contain letters, spaces, hyphens, and apostrophes',
      'any.required': 'Emergency contact name is required'
    }),
  relationship: Joi.string()
    .required()
    .trim()
    .max(50)
    .pattern(/^[a-zA-Z\s'-]+$/)
    .messages({
      'string.empty': 'Emergency contact relationship is required',
      'string.max': 'Relationship cannot exceed 50 characters',
      'string.pattern.base': 'Relationship can only contain letters, spaces, hyphens, and apostrophes',
      'any.required': 'Emergency contact relationship is required'
    }),
  phone: Joi.string()
    .required()
    .trim()
    .pattern(/^\+?[1-9]\d{1,14}$/)
    .messages({
      'string.empty': 'Emergency contact phone is required',
      'string.pattern.base': 'Please provide a valid international phone number',
      'any.required': 'Emergency contact phone is required'
    })
});

// Medical history schema
const medicalHistorySchema = Joi.object({
  allergies: Joi.array().items(
    Joi.string().trim().max(100)
  ).optional(),
  conditions: Joi.array().items(
    Joi.string().trim().max(200)
  ).optional(),
  medications: Joi.array().items(
    Joi.object({
      name: Joi.string().trim().max(100).required(),
      dosage: Joi.string().trim().max(50).required(),
      frequency: Joi.string().trim().max(50).required()
    })
  ).optional()
});

// Insurance info schema
const insuranceInfoSchema = Joi.object({
  provider: Joi.string().trim().max(100).optional(),
  policy_number: Joi.string().trim().max(50).optional(),
  group_number: Joi.string().trim().max(50).optional()
});

// Main patient registration schema
const patientRegistrationSchema = Joi.object({
  first_name: Joi.string()
    .required()
    .trim()
    .min(2)
    .max(50)
    .pattern(/^[a-zA-Z\s'-]+$/)
    .messages({
      'string.empty': 'First name is required',
      'string.min': 'First name must be at least 2 characters long',
      'string.max': 'First name cannot exceed 50 characters',
      'string.pattern.base': 'First name can only contain letters, spaces, hyphens, and apostrophes',
      'any.required': 'First name is required'
    }),
  last_name: Joi.string()
    .required()
    .trim()
    .min(2)
    .max(50)
    .pattern(/^[a-zA-Z\s'-]+$/)
    .messages({
      'string.empty': 'Last name is required',
      'string.min': 'Last name must be at least 2 characters long',
      'string.max': 'Last name cannot exceed 50 characters',
      'string.pattern.base': 'Last name can only contain letters, spaces, hyphens, and apostrophes',
      'any.required': 'Last name is required'
    }),
  email: Joi.string()
    .required()
    .email()
    .trim()
    .max(255)
    .messages({
      'string.empty': 'Email is required',
      'string.email': 'Please provide a valid email address',
      'string.max': 'Email cannot exceed 255 characters',
      'any.required': 'Email is required'
    }),
  phone_number: Joi.string()
    .required()
    .trim()
    .pattern(/^\+?[1-9]\d{1,14}$/)
    .messages({
      'string.empty': 'Phone number is required',
      'string.pattern.base': 'Please provide a valid international phone number',
      'any.required': 'Phone number is required'
    }),
  password: Joi.string()
    .required()
    .min(8)
    .max(128)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?])[A-Za-z\d!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]{8,}$/)
    .messages({
      'string.empty': 'Password is required',
      'string.min': 'Password must be at least 8 characters long',
      'string.max': 'Password cannot exceed 128 characters',
      'string.pattern.base': 'Password must contain at least one lowercase letter, one uppercase letter, one number, and one special character',
      'any.required': 'Password is required'
    }),
  confirm_password: Joi.string()
    .required()
    .valid(Joi.ref('password'))
    .messages({
      'string.empty': 'Password confirmation is required',
      'any.only': 'Passwords do not match',
      'any.required': 'Password confirmation is required'
    }),
  date_of_birth: Joi.date()
    .required()
    .max('now')
    .messages({
      'date.base': 'Please provide a valid date of birth',
      'date.max': 'Date of birth cannot be in the future',
      'any.required': 'Date of birth is required'
    }),
  gender: Joi.string()
    .required()
    .valid('male', 'female', 'other', 'prefer_not_to_say')
    .messages({
      'string.empty': 'Gender is required',
      'any.only': 'Gender must be one of: male, female, other, prefer_not_to_say',
      'any.required': 'Gender is required'
    }),
  blood_type: Joi.string()
    .valid('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown')
    .optional()
    .messages({
      'any.only': 'Blood type must be one of: A+, A-, B+, B-, AB+, AB-, O+, O-, unknown'
    }),
  emergency_contact: emergencyContactSchema
    .required()
    .messages({
      'any.required': 'Emergency contact information is required'
    }),
  address: addressSchema
    .required()
    .messages({
      'any.required': 'Address is required'
    }),
  medical_history: medicalHistorySchema.optional(),
  insurance_info: insuranceInfoSchema.optional()
});

const validatePatientRegistration = (data) => {
  try {
    const { error, value } = patientRegistrationSchema.validate(data, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      logger.warn('Patient registration validation failed', {
        errors: errors.map(e => `${e.field}: ${e.message}`).join(', '),
        email: data.email
      });

      return {
        isValid: false,
        errors,
        sanitizedData: null
      };
    }

    const sanitizedData = {
      ...value,
      email: value.email.toLowerCase().trim(),
      first_name: value.first_name.trim(),
      last_name: value.last_name.trim(),
      phone_number: value.phone_number.trim(),
      emergency_contact: {
        name: value.emergency_contact.name.trim(),
        relationship: value.emergency_contact.relationship.trim(),
        phone: value.emergency_contact.phone.trim()
      },
      address: {
        street: value.address.street.trim(),
        city: value.address.city.trim(),
        state: value.address.state.trim(),
        zip: value.address.zip.trim()
      }
    };

    // Sanitize medical history if provided
    if (value.medical_history) {
      sanitizedData.medical_history = {
        allergies: value.medical_history.allergies?.map(a => a.trim()) || [],
        conditions: value.medical_history.conditions?.map(c => c.trim()) || [],
        medications: value.medical_history.medications?.map(m => ({
          name: m.name.trim(),
          dosage: m.dosage.trim(),
          frequency: m.frequency.trim()
        })) || []
      };
    }

    // Sanitize insurance info if provided
    if (value.insurance_info) {
      sanitizedData.insurance_info = {
        provider: value.insurance_info.provider?.trim() || null,
        policy_number: value.insurance_info.policy_number?.trim() || null,
        group_number: value.insurance_info.group_number?.trim() || null
      };
    }

    logger.debug('Patient registration validation successful', {
      email: sanitizedData.email
    });

    return {
      isValid: true,
      errors: [],
      sanitizedData
    };
  } catch (error) {
    logger.error('Error during patient registration validation:', error);
    return {
      isValid: false,
      errors: [{ field: 'validation', message: 'Validation error occurred' }],
      sanitizedData: null
    };
  }
};

const validateEmail = (email) => {
  const emailSchema = Joi.string().email();
  const { error } = emailSchema.validate(email);
  return !error;
};

const validatePhoneNumber = (phoneNumber) => {
  const phoneSchema = Joi.string().pattern(/^\+?[1-9]\d{1,14}$/);
  const { error } = phoneSchema.validate(phoneNumber);
  return !error;
};

const validatePassword = (password) => {
  const passwordSchema = Joi.string()
    .min(8)
    .max(128)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?])[A-Za-z\d!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]{8,}$/);

  const { error } = passwordSchema.validate(password);
  
  if (error) {
    const errors = error.details.map(detail => detail.message);
    return {
      isValid: false,
      errors
    };
  }

  return {
    isValid: true,
    errors: []
  };
};

const getValidSpecializations = () => {
  return [...VALID_SPECIALIZATIONS];
};

module.exports = {
  validateProviderRegistration,
  validatePatientRegistration,
  validateEmail,
  validatePhoneNumber,
  validatePassword,
  getValidSpecializations,
  VALID_SPECIALIZATIONS
}; 