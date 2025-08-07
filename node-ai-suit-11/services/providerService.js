const { v4: uuidv4 } = require('uuid');
const { logger } = require('../utils/logger');
const { hashPassword } = require('../utils/passwordUtils');
const { generateVerificationToken, sendVerificationEmail } = require('../utils/emailUtils');
const { validateProviderRegistration } = require('./validationService');
const { getProviderModel, transformProviderData } = require('../models/Provider');

/**
 * Register a new healthcare provider
 * @param {Object} providerData - Provider registration data
 * @returns {Promise<Object>} - Registration result
 */
const registerProvider = async (providerData) => {
  try {
    // Validate input data
    const validation = validateProviderRegistration(providerData);
    if (!validation.isValid) {
      return {
        success: false,
        statusCode: 400,
        message: 'Validation failed',
        errors: validation.errors
      };
    }

    const sanitizedData = validation.sanitizedData;
    const dbType = process.env.DB_TYPE || 'mongodb';
    const Provider = getProviderModel();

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

    // Check for existing license number
    const existingLicense = await checkLicenseExists(sanitizedData.license_number);
    if (existingLicense) {
      return {
        success: false,
        statusCode: 409,
        message: 'License number already registered',
        errors: [{ field: 'license_number', message: 'This license number is already registered' }]
      };
    }

    // Hash password
    const passwordHash = await hashPassword(sanitizedData.password);

    // Generate provider ID
    const providerId = uuidv4();

    // Prepare provider data for database
    let providerToSave;
    if (dbType === 'mongodb') {
      providerToSave = {
        _id: providerId,
        first_name: sanitizedData.first_name,
        last_name: sanitizedData.last_name,
        email: sanitizedData.email,
        phone_number: sanitizedData.phone_number,
        password_hash: passwordHash,
        specialization: sanitizedData.specialization,
        license_number: sanitizedData.license_number,
        years_of_experience: sanitizedData.years_of_experience,
        clinic_address: sanitizedData.clinic_address,
        verification_status: 'pending',
        is_active: true
      };
    } else {
      providerToSave = {
        id: providerId,
        first_name: sanitizedData.first_name,
        last_name: sanitizedData.last_name,
        email: sanitizedData.email,
        phone_number: sanitizedData.phone_number,
        password_hash: passwordHash,
        specialization: sanitizedData.specialization,
        license_number: sanitizedData.license_number,
        years_of_experience: sanitizedData.years_of_experience,
        clinic_street: sanitizedData.clinic_address.street,
        clinic_city: sanitizedData.clinic_address.city,
        clinic_state: sanitizedData.clinic_address.state,
        clinic_zip: sanitizedData.clinic_address.zip,
        verification_status: 'pending',
        is_active: true
      };
    }

    // Save provider to database
    const savedProvider = await Provider.create(providerToSave);

    // Generate verification token
    const verificationToken = generateVerificationToken(sanitizedData.email, providerId);

    // Send verification email
    const emailSent = await sendVerificationEmail(
      sanitizedData.email,
      sanitizedData.first_name,
      verificationToken
    );

    if (!emailSent) {
      logger.warn('Failed to send verification email', { email: sanitizedData.email });
    }

    // Log successful registration
    logger.info('Provider registered successfully', {
      providerId,
      email: sanitizedData.email,
      emailSent
    });

    return {
      success: true,
      statusCode: 201,
      message: 'Provider registered successfully. Verification email sent.',
      data: {
        provider_id: providerId,
        email: sanitizedData.email,
        verification_status: 'pending'
      }
    };

  } catch (error) {
    logger.error('Error registering provider:', error);
    
    // Handle specific database errors
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      return {
        success: false,
        statusCode: 409,
        message: `${field} already exists`,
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
    const dbType = process.env.DB_TYPE || 'mongodb';
    const Provider = getProviderModel();

    if (dbType === 'mongodb') {
      const existingProvider = await Provider.findOne({ email: email.toLowerCase() });
      return !!existingProvider;
    } else {
      const existingProvider = await Provider.findOne({ where: { email: email.toLowerCase() } });
      return !!existingProvider;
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
    const dbType = process.env.DB_TYPE || 'mongodb';
    const Provider = getProviderModel();

    if (dbType === 'mongodb') {
      const existingProvider = await Provider.findOne({ phone_number: phoneNumber });
      return !!existingProvider;
    } else {
      const existingProvider = await Provider.findOne({ where: { phone_number: phoneNumber } });
      return !!existingProvider;
    }
  } catch (error) {
    logger.error('Error checking phone number existence:', error);
    return false;
  }
};

/**
 * Check if license number already exists
 * @param {string} licenseNumber - License number to check
 * @returns {Promise<boolean>} - True if license number exists
 */
const checkLicenseExists = async (licenseNumber) => {
  try {
    const dbType = process.env.DB_TYPE || 'mongodb';
    const Provider = getProviderModel();

    if (dbType === 'mongodb') {
      const existingProvider = await Provider.findOne({ license_number: licenseNumber });
      return !!existingProvider;
    } else {
      const existingProvider = await Provider.findOne({ where: { license_number: licenseNumber } });
      return !!existingProvider;
    }
  } catch (error) {
    logger.error('Error checking license number existence:', error);
    return false;
  }
};

/**
 * Get provider by ID
 * @param {string} providerId - Provider ID
 * @returns {Promise<Object|null>} - Provider data or null
 */
const getProviderById = async (providerId) => {
  try {
    const dbType = process.env.DB_TYPE || 'mongodb';
    const Provider = getProviderModel();

    let provider;
    if (dbType === 'mongodb') {
      provider = await Provider.findById(providerId).select('-password_hash');
    } else {
      provider = await Provider.findByPk(providerId, {
        attributes: { exclude: ['password_hash'] }
      });
    }

    if (!provider) {
      return null;
    }

    // Transform data to consistent format
    const transformedProvider = dbType === 'mongodb' 
      ? provider.toObject() 
      : transformProviderData(provider, true);

    return transformedProvider;
  } catch (error) {
    logger.error('Error getting provider by ID:', error);
    return null;
  }
};

/**
 * Get provider by email
 * @param {string} email - Provider email
 * @returns {Promise<Object|null>} - Provider data or null
 */
const getProviderByEmail = async (email) => {
  try {
    const dbType = process.env.DB_TYPE || 'mongodb';
    const Provider = getProviderModel();

    let provider;
    if (dbType === 'mongodb') {
      provider = await Provider.findOne({ email: email.toLowerCase() });
    } else {
      provider = await Provider.findOne({ where: { email: email.toLowerCase() } });
    }

    if (!provider) {
      return null;
    }

    // Transform data to consistent format
    const transformedProvider = dbType === 'mongodb' 
      ? provider.toObject() 
      : transformProviderData(provider, true);

    return transformedProvider;
  } catch (error) {
    logger.error('Error getting provider by email:', error);
    return null;
  }
};

/**
 * Update provider verification status
 * @param {string} providerId - Provider ID
 * @param {string} status - New verification status
 * @returns {Promise<boolean>} - Success status
 */
const updateVerificationStatus = async (providerId, status) => {
  try {
    const dbType = process.env.DB_TYPE || 'mongodb';
    const Provider = getProviderModel();

    let result;
    if (dbType === 'mongodb') {
      result = await Provider.findByIdAndUpdate(
        providerId,
        { verification_status: status },
        { new: true }
      );
    } else {
      result = await Provider.update(
        { verification_status: status },
        { where: { id: providerId } }
      );
    }

    const success = dbType === 'mongodb' ? !!result : result[0] > 0;
    
    if (success) {
      logger.info('Provider verification status updated', {
        providerId,
        status
      });
    }

    return success;
  } catch (error) {
    logger.error('Error updating verification status:', error);
    return false;
  }
};

/**
 * Get all providers with pagination
 * @param {Object} options - Query options
 * @returns {Promise<Object>} - Providers and pagination info
 */
const getAllProviders = async (options = {}) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      specialization,
      search
    } = options;

    const dbType = process.env.DB_TYPE || 'mongodb';
    const Provider = getProviderModel();

    // Build query
    let query = {};
    if (status) query.verification_status = status;
    if (specialization) query.specialization = { $regex: specialization, $options: 'i' };
    if (search) {
      query.$or = [
        { first_name: { $regex: search, $options: 'i' } },
        { last_name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { specialization: { $regex: search, $options: 'i' } }
      ];
    }

    let providers, total;
    if (dbType === 'mongodb') {
      total = await Provider.countDocuments(query);
      providers = await Provider.find(query)
        .select('-password_hash')
        .sort({ created_at: -1 })
        .skip((page - 1) * limit)
        .limit(limit);
    } else {
      // Sequelize query building
      const whereClause = {};
      if (status) whereClause.verification_status = status;
      if (specialization) whereClause.specialization = { [Provider.sequelize.Op.iLike]: `%${specialization}%` };
      if (search) {
        whereClause[Provider.sequelize.Op.or] = [
          { first_name: { [Provider.sequelize.Op.iLike]: `%${search}%` } },
          { last_name: { [Provider.sequelize.Op.iLike]: `%${search}%` } },
          { email: { [Provider.sequelize.Op.iLike]: `%${search}%` } },
          { specialization: { [Provider.sequelize.Op.iLike]: `%${search}%` } }
        ];
      }

      total = await Provider.count({ where: whereClause });
      providers = await Provider.findAll({
        where: whereClause,
        attributes: { exclude: ['password_hash'] },
        order: [['created_at', 'DESC']],
        offset: (page - 1) * limit,
        limit: limit
      });
    }

    // Transform providers to consistent format
    const transformedProviders = providers.map(provider => 
      dbType === 'mongodb' 
        ? provider.toObject() 
        : transformProviderData(provider, true)
    );

    return {
      providers: transformedProviders,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    };
  } catch (error) {
    logger.error('Error getting all providers:', error);
    throw error;
  }
};

module.exports = {
  registerProvider,
  checkEmailExists,
  checkPhoneExists,
  checkLicenseExists,
  getProviderById,
  getProviderByEmail,
  updateVerificationStatus,
  getAllProviders
}; 