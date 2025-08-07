const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const { closeDatabaseConnection, connectDatabase } = require('../config/database');

// Set test environment
process.env.NODE_ENV = 'test';
process.env.DB_TYPE = 'mysql'; // Use MySQL for tests to match production
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing-only';
process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret-key-for-testing-only';

// Increase timeout for tests
jest.setTimeout(30000);

// Global test setup
beforeAll(async () => {
  // Set up test database connection
  console.log('Setting up test environment...');
  
  // Ensure we're using test environment
  expect(process.env.NODE_ENV).toBe('test');
  expect(process.env.DB_TYPE).toBe('mysql');
  
  // Connect to database
  try {
    await connectDatabase();
    console.log('Database connected for tests');
  } catch (error) {
    console.error('Failed to connect to database for tests:', error);
    throw error;
  }
});

// Global test teardown
afterAll(async () => {
  console.log('Cleaning up test environment...');
  
  // Close database connections
  try {
    await closeDatabaseConnection();
  } catch (error) {
    console.warn('Error closing database connection:', error.message);
  }
  
  // Also try to close mongoose connection if it exists
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  } catch (error) {
    console.warn('Error closing mongoose connection:', error.message);
  }
});

// Reset rate limiters before each test
beforeEach(() => {
  // For tests, we'll use a different approach to avoid rate limiting
  // We can modify the request IP or use a different strategy
  // For now, let's just ensure we're in test mode
  expect(process.env.NODE_ENV).toBe('test');
});

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Helper function to create test provider
const createTestProvider = async (Provider, providerData) => {
  const bcrypt = require('bcryptjs');
  const hashedPassword = await bcrypt.hash(providerData.password, 12);
  
  return await Provider.create({
    ...providerData,
    password_hash: hashedPassword,
    verification_status: 'verified',
    is_active: true
  });
};

// Helper function to clean up test data
const cleanupTestData = async (Provider, RefreshToken, providerId) => {
  try {
    if (RefreshToken) {
      await RefreshToken.destroy({ where: { provider_id: providerId } });
    }
    if (Provider) {
      await Provider.destroy({ where: { id: providerId } });
    }
  } catch (error) {
    console.warn('Error cleaning up test data:', error.message);
  }
};

// Export helper functions
module.exports = {
  createTestProvider,
  cleanupTestData
}; 