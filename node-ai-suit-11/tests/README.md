# Authentication API Test Suite

This directory contains comprehensive test cases for the Health First Provider Authentication API.

## 📋 Test Coverage

### Authentication Endpoints Tested

1. **POST /api/v1/auth/login**
   - ✅ Successful login with email
   - ✅ Successful login with phone number
   - ✅ Login with remember_me=true (extended expiry)
   - ✅ Failed login with invalid email
   - ✅ Failed login with invalid password
   - ✅ Failed login with missing fields
   - ✅ Failed login with empty request body

2. **POST /api/v1/auth/refresh**
   - ✅ Successful token refresh
   - ✅ Failed refresh with invalid token
   - ✅ Failed refresh with expired token
   - ✅ Failed refresh with missing token
   - ✅ Failed refresh with empty token

3. **GET /api/v1/auth/profile**
   - ✅ Successful profile retrieval with valid token
   - ✅ Failed access with missing authorization header
   - ✅ Failed access with invalid token format
   - ✅ Failed access with invalid token
   - ✅ Failed access with expired token

4. **POST /api/v1/auth/logout**
   - ✅ Successful logout with valid refresh token
   - ✅ Failed logout with invalid refresh token
   - ✅ Failed logout with missing token
   - ✅ Failed logout with empty token

5. **POST /api/v1/auth/logout-all**
   - ✅ Successful logout from all sessions
   - ✅ Failed logout with missing authorization
   - ✅ Failed logout with invalid access token

### Security & Validation Tests

- **Rate Limiting**: Tests login attempt rate limiting (5 attempts per 15 minutes)
- **Account Status**: Tests login restrictions for inactive and unverified accounts
- **Token Validation**: Tests JWT token structure and expiration
- **Input Validation**: Tests various input formats and edge cases
- **Security**: Tests that sensitive information is not exposed in error responses

## 🚀 Running Tests

### Prerequisites

1. **Database Setup**: Ensure MySQL is running and accessible
2. **Environment Variables**: Test environment variables are automatically set
3. **Dependencies**: Install test dependencies with `npm install`

### Test Commands

```bash
# Run all tests
npm test

# Run only authentication tests
npm run test:auth

# Run authentication tests in watch mode
npm run test:auth:watch

# Run tests with coverage report
npm run test:coverage

# Run tests using the test runner script
node tests/run-tests.js
```

### Individual Test Files

```bash
# Run specific test file
npx jest tests/auth.test.js

# Run with verbose output
npx jest tests/auth.test.js --verbose

# Run with coverage
npx jest tests/auth.test.js --coverage
```

## 📊 Test Structure

### Test Categories

1. **Login Tests** (`POST /api/v1/auth/login`)
   - Success scenarios with different identifiers
   - Failure scenarios with invalid credentials
   - Input validation and edge cases

2. **Token Refresh Tests** (`POST /api/v1/auth/refresh`)
   - Valid token refresh
   - Invalid and expired token handling

3. **Profile Tests** (`GET /api/v1/auth/profile`)
   - Authenticated profile access
   - Token validation and authorization

4. **Logout Tests** (`POST /api/v1/auth/logout`, `POST /api/v1/auth/logout-all`)
   - Single session logout
   - All sessions logout
   - Token revocation

5. **Rate Limiting Tests**
   - Login attempt rate limiting enforcement

6. **Account Status Tests**
   - Inactive account restrictions
   - Unverified account restrictions

7. **Token Validation Tests**
   - JWT token structure validation
   - Token expiration handling

8. **Input Validation Tests**
   - Email format validation
   - Phone number format validation
   - Edge cases and security inputs

9. **Security Tests**
   - Sensitive information protection
   - Error response security

## 🔧 Test Configuration

### Environment Variables (Auto-set)

```javascript
process.env.NODE_ENV = 'test';
process.env.DB_TYPE = 'mysql';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing-only';
process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret-key-for-testing-only';
```

### Jest Configuration

```json
{
  "testEnvironment": "node",
  "setupFilesAfterEnv": ["<rootDir>/tests/setup.js"],
  "testTimeout": 30000,
  "verbose": true
}
```

## 📝 Test Data Management

### Test Provider Creation

Tests automatically create a test provider with:
- Verified account status
- Active account status
- Valid credentials for authentication

### Cleanup

Tests automatically clean up:
- Test provider data
- Refresh tokens
- Any created test records

## 🐛 Troubleshooting

### Common Issues

1. **Database Connection Errors**
   - Ensure MySQL is running
   - Check database credentials in `.env`
   - Verify database exists

2. **Test Timeout Errors**
   - Increase timeout in Jest configuration
   - Check for hanging database connections

3. **Rate Limiting Test Failures**
   - Tests may fail if rate limits are already exceeded
   - Wait for rate limit reset or clear rate limit cache

4. **Token Expiration Issues**
   - Ensure system clock is accurate
   - Check JWT secret configuration

### Debug Mode

Run tests with debug output:

```bash
DEBUG=* npm run test:auth
```

## 📈 Coverage Reports

Generate coverage reports:

```bash
npm run test:coverage
```

Coverage reports are generated in the `coverage/` directory:
- `coverage/lcov-report/index.html` - HTML coverage report
- `coverage/lcov.info` - LCOV format for CI/CD

## 🔄 Continuous Integration

Tests are designed to run in CI/CD environments:

```yaml
# Example GitHub Actions workflow
- name: Run Tests
  run: |
    npm install
    npm run test:coverage
```

## 📚 Additional Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [Supertest Documentation](https://github.com/visionmedia/supertest)
- [Authentication API Documentation](../config/swagger.js) 