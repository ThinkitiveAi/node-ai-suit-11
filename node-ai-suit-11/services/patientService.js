const { v4: uuidv4 } = require('uuid');
const { logger } = require('../utils/logger');
const { hashPassword } = require('../utils/passwordUtils');
const { generateVerificationToken, sendVerificationEmail } = require('../utils/emailUtils');
const { validatePatientRegistration } = require('./validationService');
const { getPatientModel, transformPatientData } = require('../models/Patient');

/**
 * Register a new patient
 * @param {Object} patientData - Patient registration data
 * @returns {Promise<Object>} - Registration result
 */
const registerPatient = async (patientData) => {
  try {
    // Validate input data
    const validation = validatePatientRegistration(patientData);
    if (!validation.isValid) {
      return {
        success: false,
        statusCode: 400,
        message: 'Validation failed',
        errors: validation.errors
      };
    }

    const sanitizedData = validation.sanitizedData;
    const dbType = process.env.DB_TYPE || 'mysql';
    const Patient = getPatientModel();

    // Check for existing email
    const existingEmail = await checkEmailExists(sanitizedData.email);
    if (existingEmail) {
      return {
        success: false,
        statusCode: 409,
        message: 'Email already registered',
        errors: [{ field: 'email', message: 'This email is already registered' }]
      };
    }

    // Check for existing phone number
    const existingPhone = await checkPhoneExists(sanitizedData.phone_number);
    if (existingPhone) {
      return {
        success: false,
        statusCode: 409,
        message: 'Phone number already registered',
        errors: [{ field: 'phone_number', message: 'This phone number is already registered' }]
      };
    }

    // Hash password
    const passwordHash = await hashPassword(sanitizedData.password);

    // Generate patient ID
    const patientId = uuidv4();

    // Prepare patient data for database
    let patientToSave;
    if (dbType === 'mongodb') {
      patientToSave = {
        _id: patientId,
        first_name: sanitizedData.first_name,
        last_name: sanitizedData.last_name,
        email: sanitizedData.email,
        phone_number: sanitizedData.phone_number,
        password_hash: passwordHash,
        date_of_birth: sanitizedData.date_of_birth,
        gender: sanitizedData.gender,
        blood_type: sanitizedData.blood_type || 'unknown',
        emergency_contact: sanitizedData.emergency_contact,
        address: sanitizedData.address,
        medical_history: sanitizedData.medical_history || {
          allergies: [],
          conditions: [],
          medications: []
        },
        insurance_info: sanitizedData.insurance_info || {},
        verification_status: 'pending',
        is_active: true
      };
    } else {
      patientToSave = {
        id: patientId,
        first_name: sanitizedData.first_name,
        last_name: sanitizedData.last_name,
        email: sanitizedData.email,
        phone_number: sanitizedData.phone_number,
        password_hash: passwordHash,
        date_of_birth: sanitizedData.date_of_birth,
        gender: sanitizedData.gender,
        blood_type: sanitizedData.blood_type || 'unknown',
        emergency_contact_name: sanitizedData.emergency_contact.name,
        emergency_contact_relationship: sanitizedData.emergency_contact.relationship,
        emergency_contact_phone: sanitizedData.emergency_contact.phone,
        address_street: sanitizedData.address.street,
        address_city: sanitizedData.address.city,
        address_state: sanitizedData.address.state,
        address_zip: sanitizedData.address.zip,
        allergies: sanitizedData.medical_history?.allergies || [],
        medical_conditions: sanitizedData.medical_history?.conditions || [],
        medications: sanitizedData.medical_history?.medications || [],
        insurance_provider: sanitizedData.insurance_info?.provider || null,
        insurance_policy_number: sanitizedData.insurance_info?.policy_number || null,
        insurance_group_number: sanitizedData.insurance_info?.group_number || null,
        verification_status: 'pending',
        is_active: true
      };
    }

    // Save patient to database
    const savedPatient = await Patient.create(patientToSave);

    // Generate verification token
    const verificationToken = generateVerificationToken(sanitizedData.email, patientId);

    // Send verification email
    const emailSent = await sendVerificationEmail(
      sanitizedData.email,
      sanitizedData.first_name,
      verificationToken,
      'patient'
    );

    if (!emailSent) {
      logger.warn('Failed to send verification email', {
        patientId,
        email: sanitizedData.email
      });
    }

    logger.info('Patient registered successfully', {
      patientId,
      email: sanitizedData.email
    });

    return {
      success: true,
      statusCode: 201,
      message: 'Patient registered successfully. Verification email sent.',
      data: {
        patient_id: patientId,
        email: sanitizedData.email,
        verification_status: 'pending'
      }
    };

  } catch (error) {
    logger.error('Error registering patient:', error);
    
    // Handle database constraint violations
    if (error.name === 'SequelizeUniqueConstraintError') {
      const field = error.errors[0].path;
      return {
        success: false,
        statusCode: 409,
        message: `${field} already registered`,
        errors: [{ field, message: `This ${field} is already registered` }]
      };
    }

    return {
      success: false,
      statusCode: 500,
      message: 'Internal server error',
      errors: [{ field: 'server', message: 'An error occurred during registration' }]
    };
  }
};

/**
 * Check if email already exists
 * @param {string} email - Email to check
 * @returns {Promise<boolean>} - True if email exists
 */
const checkEmailExists = async (email) => {
  try {
    const dbType = process.env.DB_TYPE || 'mysql';
    const Patient = getPatientModel();

    if (dbType === 'mongodb') {
      const existingPatient = await Patient.findOne({ email: email.toLowerCase() });
      return !!existingPatient;
    } else {
      const existingPatient = await Patient.findOne({
        where: { email: email.toLowerCase() }
      });
      return !!existingPatient;
    }
  } catch (error) {
    logger.error('Error checking email existence:', error);
    return false;
  }
};

/**
 * Check if phone number already exists
 * @param {string} phoneNumber - Phone number to check
 * @returns {Promise<boolean>} - True if phone number exists
 */
const checkPhoneExists = async (phoneNumber) => {
  try {
    const dbType = process.env.DB_TYPE || 'mysql';
    const Patient = getPatientModel();

    if (dbType === 'mongodb') {
      const existingPatient = await Patient.findOne({ phone_number: phoneNumber });
      return !!existingPatient;
    } else {
      const existingPatient = await Patient.findOne({
        where: { phone_number: phoneNumber }
      });
      return !!existingPatient;
    }
  } catch (error) {
    logger.error('Error checking phone number existence:', error);
    return false;
  }
};

/**
 * Get patient by ID
 * @param {string} patientId - Patient ID
 * @returns {Promise<Object|null>} - Patient data or null
 */
const getPatientById = async (patientId) => {
  try {
    const dbType = process.env.DB_TYPE || 'mysql';
    const Patient = getPatientModel();

    let patient;
    if (dbType === 'mongodb') {
      patient = await Patient.findById(patientId);
    } else {
      patient = await Patient.findByPk(patientId);
    }

    if (!patient) {
      return null;
    }

    // Transform data to consistent format
    const transformedPatient = transformPatientData(patient, dbType === 'mongodb');

    // Remove sensitive data
    delete transformedPatient.password_hash;

    return transformedPatient;
  } catch (error) {
    logger.error('Error getting patient by ID:', error);
    return null;
  }
};

/**
 * Get patient by email
 * @param {string} email - Patient email
 * @returns {Promise<Object|null>} - Patient data or null
 */
const getPatientByEmail = async (email) => {
  try {
    const dbType = process.env.DB_TYPE || 'mysql';
    const Patient = getPatientModel();

    let patient;
    if (dbType === 'mongodb') {
      patient = await Patient.findOne({ email: email.toLowerCase() });
    } else {
      patient = await Patient.findOne({
        where: { email: email.toLowerCase() }
      });
    }

    if (!patient) {
      return null;
    }

    // Transform data to consistent format
    const transformedPatient = transformPatientData(patient, dbType === 'mongodb');

    return transformedPatient;
  } catch (error) {
    logger.error('Error getting patient by email:', error);
    return null;
  }
};

/**
 * Update patient verification status
 * @param {string} patientId - Patient ID
 * @param {string} status - New verification status
 * @returns {Promise<boolean>} - Success status
 */
const updateVerificationStatus = async (patientId, status) => {
  try {
    const dbType = process.env.DB_TYPE || 'mysql';
    const Patient = getPatientModel();

    let result;
    if (dbType === 'mongodb') {
      result = await Patient.findByIdAndUpdate(
        patientId,
        { verification_status: status },
        { new: true }
      );
    } else {
      result = await Patient.update(
        { verification_status: status },
        { where: { id: patientId } }
      );
    }

    const success = dbType === 'mongodb' ? !!result : result[0] > 0;

    if (success) {
      logger.info('Patient verification status updated', {
        patientId,
        status
      });
    }

    return success;
  } catch (error) {
    logger.error('Error updating patient verification status:', error);
    return false;
  }
};

/**
 * Get all patients with pagination and filters
 * @param {Object} options - Query options
 * @returns {Promise<Object>} - Patients and pagination info
 */
const getAllPatients = async (options = {}) => {
  try {
    const dbType = process.env.DB_TYPE || 'mysql';
    const Patient = getPatientModel();

    const {
      page = 1,
      limit = 10,
      status,
      search,
      gender,
      blood_type
    } = options;

    const offset = (page - 1) * limit;

    // Build query conditions
    let whereConditions = {};
    if (status) whereConditions.verification_status = status;
    if (gender) whereConditions.gender = gender;
    if (blood_type) whereConditions.blood_type = blood_type;

    let patients;
    let totalCount;

    if (dbType === 'mongodb') {
      // MongoDB query
      let query = Patient.find(whereConditions);

      if (search) {
        query = query.find({
          $or: [
            { first_name: { $regex: search, $options: 'i' } },
            { last_name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } }
          ]
        });
      }

      totalCount = await Patient.countDocuments(query.getQuery());
      patients = await query
        .skip(offset)
        .limit(limit)
        .select('-password_hash')
        .sort({ created_at: -1 });

    } else {
      // Sequelize query
      let whereClause = whereConditions;

      if (search) {
        whereClause = {
          ...whereConditions,
          [require('sequelize').Op.or]: [
            { first_name: { [require('sequelize').Op.like]: `%${search}%` } },
            { last_name: { [require('sequelize').Op.like]: `%${search}%` } },
            { email: { [require('sequelize').Op.like]: `%${search}%` } }
          ]
        };
      }

      const result = await Patient.findAndCountAll({
        where: whereClause,
        limit: parseInt(limit),
        offset: parseInt(offset),
        attributes: { exclude: ['password_hash'] },
        order: [['created_at', 'DESC']]
      });

      patients = result.rows;
      totalCount = result.count;
    }

    // Transform patients to consistent format
    const transformedPatients = patients.map(patient => {
      const transformed = transformPatientData(patient, dbType === 'mongodb');
      delete transformed.password_hash;
      return transformed;
    });

    const totalPages = Math.ceil(totalCount / limit);

    return {
      patients: transformedPatients,
      pagination: {
        current_page: parseInt(page),
        total_pages: totalPages,
        total_count: totalCount,
        limit: parseInt(limit),
        has_next: page < totalPages,
        has_prev: page > 1
      }
    };

  } catch (error) {
    logger.error('Error getting all patients:', error);
    throw error;
  }
};

/**
 * Health check for patient service
 * @returns {Promise<Object>} - Health status
 */
const patientHealthCheck = async () => {
  try {
    const dbType = process.env.DB_TYPE || 'mysql';
    const Patient = getPatientModel();

    // Test database connection
    if (dbType === 'mongodb') {
      await Patient.findOne().limit(1);
    } else {
      await Patient.findOne({ limit: 1 });
    }

    return {
      success: true,
      message: 'Patient service is healthy',
      data: {
        timestamp: new Date().toISOString(),
        service: 'patient-registration',
        version: '1.0.0',
        database: dbType
      }
    };
  } catch (error) {
    logger.error('Patient service health check failed:', error);
    return {
      success: false,
      message: 'Patient service is unhealthy',
      data: {
        timestamp: new Date().toISOString(),
        service: 'patient-registration',
        version: '1.0.0',
        error: error.message
      }
    };
  }
};

module.exports = {
  registerPatient,
  getPatientById,
  getPatientByEmail,
  getAllPatients,
  updateVerificationStatus,
  patientHealthCheck
}; 