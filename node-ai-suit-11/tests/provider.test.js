const { validateProviderRegistration } = require('../services/validationService');
const { hashPassword, verifyPassword } = require('../utils/passwordUtils');

describe('Provider Registration System', () => {
  describe('Validation Service', () => {
    const validProviderData = {
      first_name: 'John',
      last_name: 'Doe',
      email: 'john.doe@clinic.com',
      phone_number: '+1234567890',
      password: 'SecurePassword123!',
      confirm_password: 'SecurePassword123!',
      specialization: 'Cardiology',
      license_number: 'MD123456789',
      years_of_experience: 10,
      clinic_address: {
        street: '123 Medical Center Dr',
        city: 'New York',
        state: 'NY',
        zip: '10001'
      }
    };

    it('should validate correct provider data', () => {
      const result = validateProviderRegistration(validProviderData);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject invalid email', () => {
      const invalidData = {
        ...validProviderData,
        email: 'invalid-email'
      };

      const result = validateProviderRegistration(invalidData);
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'email')).toBe(true);
    });

    it('should reject weak password', () => {
      const invalidData = {
        ...validProviderData,
        password: 'weak',
        confirm_password: 'weak'
      };

      const result = validateProviderRegistration(invalidData);
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'password')).toBe(true);
    });

    it('should reject mismatched passwords', () => {
      const invalidData = {
        ...validProviderData,
        confirm_password: 'DifferentPass123!'
      };

      const result = validateProviderRegistration(invalidData);
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'confirm_password')).toBe(true);
    });

    it('should reject invalid phone number', () => {
      const invalidData = {
        ...validProviderData,
        phone_number: 'invalid-phone'
      };

      const result = validateProviderRegistration(invalidData);
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'phone_number')).toBe(true);
    });

    it('should reject invalid license number', () => {
      const invalidData = {
        ...validProviderData,
        license_number: 'MD-123-456'
      };

      const result = validateProviderRegistration(invalidData);
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'license_number')).toBe(true);
    });

    it('should reject invalid ZIP code', () => {
      const invalidData = {
        ...validProviderData,
        clinic_address: {
          ...validProviderData.clinic_address,
          zip: 'invalid'
        }
      };

      const result = validateProviderRegistration(invalidData);
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'clinic_address.zip')).toBe(true);
    });
  });

  describe('Password Utils', () => {
    it('should hash password correctly', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);
      
      expect(hash).toBeDefined();
      expect(hash).not.toBe(password);
      expect(hash.length).toBeGreaterThan(0);
    });

    it('should verify password correctly', async () => {
      const password = 'TestPassword123!';
      const hash = await hashPassword(password);
      
      const isValid = await verifyPassword(password, hash);
      expect(isValid).toBe(true);
    });

    it('should reject wrong password', async () => {
      const password = 'TestPassword123!';
      const wrongPassword = 'WrongPassword123!';
      const hash = await hashPassword(password);
      
      const isValid = await verifyPassword(wrongPassword, hash);
      expect(isValid).toBe(false);
    });
  });

  describe('Validation Service - Edge Cases', () => {
    it('should handle missing required fields', () => {
      const invalidData = {
        first_name: 'John',
        // missing other required fields
      };

      const result = validateProviderRegistration(invalidData);
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should handle empty strings', () => {
      const invalidData = {
        first_name: '',
        last_name: 'Doe',
        email: 'john@test.com',
        phone_number: '+1234567890',
        password: 'SecurePass123!',
        confirm_password: 'SecurePass123!',
        specialization: 'Cardiology',
        license_number: 'MD123456789',
        clinic_address: {
          street: '123 Main St',
          city: 'New York',
          state: 'NY',
          zip: '10001'
        }
      };

      const result = validateProviderRegistration(invalidData);
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'first_name')).toBe(true);
    });

    it('should handle years of experience limits', () => {
      const invalidData = {
        first_name: 'John',
        last_name: 'Doe',
        email: 'john@test.com',
        phone_number: '+1234567890',
        password: 'SecurePass123!',
        confirm_password: 'SecurePass123!',
        specialization: 'Cardiology',
        license_number: 'MD123456789',
        years_of_experience: 60, // over limit
        clinic_address: {
          street: '123 Main St',
          city: 'New York',
          state: 'NY',
          zip: '10001'
        }
      };

      const result = validateProviderRegistration(invalidData);
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'years_of_experience')).toBe(true);
    });
  });
}); 