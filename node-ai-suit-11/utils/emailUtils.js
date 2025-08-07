const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');
const { logger } = require('./logger');

// Create transporter
const createTransporter = () => {
  // Check if email configuration is properly set
  if (!process.env.EMAIL_HOST || 
      !process.env.EMAIL_USER || 
      !process.env.EMAIL_PASS || 
      process.env.EMAIL_USER === 'your-email@gmail.com') {
    logger.warn('Email configuration not properly set. Using test mode.');
    return null;
  }

  return nodemailer.createTransporter({
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    secure: process.env.EMAIL_PORT === '465',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
};

/**
 * Generate verification token
 * @param {string} email - Provider email
 * @param {string} providerId - Provider ID
 * @returns {string} - JWT token
 */
const generateVerificationToken = (email, providerId) => {
  return jwt.sign(
    { 
      email, 
      providerId, 
      type: 'email_verification' 
    },
    process.env.JWT_SECRET,
    { 
      expiresIn: process.env.VERIFICATION_TOKEN_EXPIRES_IN || '24h' 
    }
  );
};

/**
 * Send verification email
 * @param {string} email - Provider email
 * @param {string} firstName - Provider first name
 * @param {string} verificationToken - Verification token
 * @returns {Promise<boolean>} - Success status
 */
const sendVerificationEmail = async (email, firstName, verificationToken) => {
  try {
    const transporter = createTransporter();
    
    // If no transporter (email not configured), log the token and return true
    if (!transporter) {
      logger.info('Email not configured. Verification token generated:', { 
        email, 
        verificationToken,
        message: 'Please configure email settings in .env file to send actual emails'
      });
      return true; // Return true to allow registration to succeed
    }
    
    const verificationUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify-email?token=${verificationToken}`;
    
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Verify Your Healthcare Provider Account',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #f8f9fa; padding: 20px; text-align: center;">
            <h1 style="color: #2c3e50; margin: 0;">Health First</h1>
            <p style="color: #7f8c8d; margin: 10px 0 0 0;">Healthcare Provider Verification</p>
          </div>
          
          <div style="padding: 30px 20px;">
            <h2 style="color: #2c3e50; margin-bottom: 20px;">Hello ${firstName},</h2>
            
            <p style="color: #34495e; line-height: 1.6; margin-bottom: 20px;">
              Thank you for registering as a healthcare provider with Health First. 
              To complete your registration and activate your account, please verify your email address.
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${verificationUrl}" 
                 style="background-color: #3498db; color: white; padding: 12px 30px; 
                        text-decoration: none; border-radius: 5px; display: inline-block; 
                        font-weight: bold;">
                Verify Email Address
              </a>
            </div>
            
            <p style="color: #7f8c8d; font-size: 14px; margin-top: 30px;">
              If the button doesn't work, you can copy and paste this link into your browser:
            </p>
            <p style="color: #3498db; font-size: 14px; word-break: break-all;">
              ${verificationUrl}
            </p>
            
            <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #ecf0f1;">
              <p style="color: #7f8c8d; font-size: 12px;">
                This verification link will expire in 24 hours. 
                If you didn't create this account, please ignore this email.
              </p>
            </div>
          </div>
        </div>
      `
    };

    const info = await transporter.sendMail(mailOptions);
    logger.info('Verification email sent successfully', { 
      messageId: info.messageId, 
      email 
    });
    return true;
  } catch (error) {
    logger.error('Failed to send verification email', { 
      error: error.message, 
      email 
    });
    // Don't throw error, just return false to allow registration to continue
    return false;
  }
};

/**
 * Send welcome email after verification
 * @param {string} email - Provider email
 * @param {string} firstName - Provider first name
 * @returns {Promise<boolean>} - Success status
 */
const sendWelcomeEmail = async (email, firstName) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Welcome to Health First - Account Verified!',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #27ae60; padding: 20px; text-align: center;">
            <h1 style="color: white; margin: 0;">Health First</h1>
            <p style="color: #bdc3c7; margin: 10px 0 0 0;">Account Verified Successfully</p>
          </div>
          
          <div style="padding: 30px 20px;">
            <h2 style="color: #2c3e50; margin-bottom: 20px;">Welcome ${firstName}!</h2>
            
            <p style="color: #34495e; line-height: 1.6; margin-bottom: 20px;">
              Congratulations! Your healthcare provider account has been successfully verified. 
              You can now access all the features and services available to healthcare providers on our platform.
            </p>
            
            <div style="background-color: #f8f9fa; padding: 20px; border-radius: 5px; margin: 20px 0;">
              <h3 style="color: #2c3e50; margin-top: 0;">What's Next?</h3>
              <ul style="color: #34495e; line-height: 1.6;">
                <li>Complete your profile information</li>
                <li>Upload your license documents</li>
                <li>Set up your availability schedule</li>
                <li>Start connecting with patients</li>
              </ul>
            </div>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/login" 
                 style="background-color: #27ae60; color: white; padding: 12px 30px; 
                        text-decoration: none; border-radius: 5px; display: inline-block; 
                        font-weight: bold;">
                Login to Your Account
              </a>
            </div>
            
            <p style="color: #7f8c8d; font-size: 14px; margin-top: 30px;">
              If you have any questions or need assistance, please don't hesitate to contact our support team.
            </p>
          </div>
        </div>
      `
    };

    const info = await transporter.sendMail(mailOptions);
    logger.info('Welcome email sent successfully', { 
      messageId: info.messageId, 
      email 
    });
    
    return true;
  } catch (error) {
    logger.error('Error sending welcome email:', error);
    return false;
  }
};

/**
 * Send account rejection email
 * @param {string} email - Provider email
 * @param {string} firstName - Provider first name
 * @param {string} reason - Reason for rejection
 * @returns {Promise<boolean>} - Success status
 */
const sendRejectionEmail = async (email, firstName, reason) => {
  try {
    const transporter = createTransporter();
    
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Health First - Account Verification Update',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background-color: #e74c3c; padding: 20px; text-align: center;">
            <h1 style="color: white; margin: 0;">Health First</h1>
            <p style="color: #bdc3c7; margin: 10px 0 0 0;">Account Verification Update</p>
          </div>
          
          <div style="padding: 30px 20px;">
            <h2 style="color: #2c3e50; margin-bottom: 20px;">Hello ${firstName},</h2>
            
            <p style="color: #34495e; line-height: 1.6; margin-bottom: 20px;">
              We regret to inform you that your healthcare provider account verification has been rejected 
              after our review process.
            </p>
            
            <div style="background-color: #fdf2f2; padding: 20px; border-left: 4px solid #e74c3c; margin: 20px 0;">
              <h3 style="color: #c0392b; margin-top: 0;">Reason for Rejection:</h3>
              <p style="color: #34495e; margin-bottom: 0;">${reason}</p>
            </div>
            
            <p style="color: #34495e; line-height: 1.6; margin-bottom: 20px;">
              If you believe this decision was made in error, or if you would like to provide additional 
              documentation, please contact our support team for assistance.
            </p>
            
            <p style="color: #7f8c8d; font-size: 14px; margin-top: 30px;">
              Thank you for your interest in Health First. We appreciate your understanding.
            </p>
          </div>
        </div>
      `
    };

    const info = await transporter.sendMail(mailOptions);
    logger.info('Rejection email sent successfully', { 
      messageId: info.messageId, 
      email 
    });
    
    return true;
  } catch (error) {
    logger.error('Error sending rejection email:', error);
    return false;
  }
};

module.exports = {
  generateVerificationToken,
  sendVerificationEmail,
  sendWelcomeEmail,
  sendRejectionEmail
}; 