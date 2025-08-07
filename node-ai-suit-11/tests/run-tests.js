#!/usr/bin/env node

const { spawn } = require('child_process');
const path = require('path');

console.log('🚀 Starting Authentication API Tests...\n');

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.DB_TYPE = 'mysql';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing-only';
process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret-key-for-testing-only';

// Run Jest tests
const jest = spawn('npx', ['jest', 'tests/auth.test.js', '--verbose', '--detectOpenHandles'], {
  stdio: 'inherit',
  env: { ...process.env }
});

jest.on('close', (code) => {
  console.log(`\n📊 Tests completed with exit code: ${code}`);
  
  if (code === 0) {
    console.log('✅ All authentication tests passed!');
  } else {
    console.log('❌ Some tests failed. Please check the output above.');
  }
  
  process.exit(code);
});

jest.on('error', (error) => {
  console.error('❌ Error running tests:', error);
  process.exit(1);
}); 