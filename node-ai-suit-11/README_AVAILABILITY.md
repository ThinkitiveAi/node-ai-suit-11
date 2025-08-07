# Provider Availability Management Module

A comprehensive module for managing healthcare provider availability, appointment scheduling, and patient booking functionality.

## Features

### 🕒 **Availability Management**
- **Flexible Scheduling**: Create single or recurring availability slots
- **Time Zone Support**: Full timezone handling with daylight saving time support
- **Conflict Prevention**: Automatic detection and prevention of overlapping slots
- **Slot Generation**: Automatic generation of appointment slots based on duration and breaks
- **Recurring Patterns**: Support for daily, weekly, and monthly recurring schedules

### 🏥 **Appointment Booking**
- **Patient Search**: Advanced search functionality with multiple filters
- **Real-time Availability**: Live availability checking and booking
- **Booking References**: Unique booking reference generation
- **Conflict Prevention**: Prevents double-booking and overlapping appointments

### 🔒 **Security & Validation**
- **Authentication**: JWT-based authentication for all operations
- **Authorization**: Role-based access control (providers vs patients)
- **Input Validation**: Comprehensive validation for all inputs
- **Data Integrity**: Database constraints and validation rules

### 📊 **Advanced Features**
- **Pricing Management**: Support for different pricing structures and insurance
- **Location Management**: Support for clinic, hospital, telemedicine, and home visits
- **Special Requirements**: Custom requirements for appointments
- **Status Tracking**: Complete appointment lifecycle management

## Database Schema

### ProviderAvailability Table
```sql
CREATE TABLE provider_availability (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  timezone VARCHAR(50) NOT NULL DEFAULT 'America/New_York',
  is_recurring BOOLEAN DEFAULT FALSE,
  recurrence_pattern ENUM('daily', 'weekly', 'monthly'),
  recurrence_end_date DATE,
  slot_duration INTEGER DEFAULT 30,
  break_duration INTEGER DEFAULT 0,
  status ENUM('available', 'booked', 'cancelled', 'blocked', 'maintenance') DEFAULT 'available',
  max_appointments_per_slot INTEGER DEFAULT 1,
  current_appointments INTEGER DEFAULT 0,
  appointment_type ENUM('consultation', 'follow_up', 'emergency', 'telemedicine') DEFAULT 'consultation',
  location JSON NOT NULL,
  pricing JSON,
  notes TEXT,
  special_requirements JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### AppointmentSlot Table
```sql
CREATE TABLE appointment_slots (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  availability_id UUID NOT NULL REFERENCES provider_availability(id) ON DELETE CASCADE,
  provider_id UUID NOT NULL REFERENCES providers(id) ON DELETE CASCADE,
  slot_start_time TIMESTAMP NOT NULL,
  slot_end_time TIMESTAMP NOT NULL,
  status ENUM('available', 'booked', 'cancelled', 'blocked') DEFAULT 'available',
  patient_id UUID REFERENCES patients(id) ON DELETE SET NULL,
  appointment_type VARCHAR(50) NOT NULL,
  booking_reference VARCHAR(50) UNIQUE,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

## API Endpoints

### Provider Availability Management

#### 1. Create Availability Slots
```http
POST /api/v1/provider/availability
Authorization: Bearer <provider_token>
Content-Type: application/json

{
  "date": "2024-02-15",
  "start_time": "09:00",
  "end_time": "17:00",
  "timezone": "America/New_York",
  "slot_duration": 30,
  "break_duration": 15,
  "is_recurring": true,
  "recurrence_pattern": "weekly",
  "recurrence_end_date": "2024-08-15",
  "appointment_type": "consultation",
  "location": {
    "type": "clinic",
    "address": "123 Medical Center Dr, New York, NY 10001",
    "room_number": "Room 205"
  },
  "pricing": {
    "base_fee": 150.00,
    "insurance_accepted": true,
    "currency": "USD"
  },
  "special_requirements": ["fasting_required", "bring_insurance_card"],
  "notes": "Standard consultation slots"
}
```

#### 2. Get Provider Availability
```http
GET /api/v1/provider/{provider_id}/availability?start_date=2024-02-15&end_date=2024-02-20&status=available
```

#### 3. Update Availability Slot
```http
PUT /api/v1/provider/availability/{slot_id}
Authorization: Bearer <provider_token>
Content-Type: application/json

{
  "start_time": "10:00",
  "end_time": "10:30",
  "status": "blocked",
  "notes": "Updated consultation time"
}
```

#### 4. Delete Availability Slot
```http
DELETE /api/v1/provider/availability/{slot_id}?delete_recurring=true&reason=Schedule change
Authorization: Bearer <provider_token>
```

### Appointment Search and Booking

#### 5. Search Available Slots
```http
GET /api/v1/availability/search?date=2024-02-15&specialization=Cardiology&location=New York, NY&max_price=200&insurance_accepted=true
```

#### 6. Book Appointment
```http
POST /api/v1/appointments/{slot_id}/book
Authorization: Bearer <patient_token>
Content-Type: application/json

{
  "appointment_type": "consultation"
}
```

#### 7. Cancel Appointment
```http
POST /api/v1/appointments/{slot_id}/cancel
Authorization: Bearer <patient_token>
Content-Type: application/json

{
  "reason": "Schedule conflict"
}
```

### Appointment Management

#### 8. Get Patient Appointments
```http
GET /api/v1/patient/appointments?status=booked&start_date=2024-02-15&end_date=2024-02-20
Authorization: Bearer <patient_token>
```

#### 9. Get Provider Appointments
```http
GET /api/v1/provider/appointments?status=booked&start_date=2024-02-15&end_date=2024-02-20
Authorization: Bearer <provider_token>
```

## Usage Examples

### Creating Recurring Weekly Availability
```javascript
const availabilityData = {
  date: '2024-02-15',
  start_time: '09:00',
  end_time: '17:00',
  timezone: 'America/New_York',
  slot_duration: 30,
  break_duration: 15,
  is_recurring: true,
  recurrence_pattern: 'weekly',
  recurrence_end_date: '2024-08-15',
  appointment_type: 'consultation',
  location: {
    type: 'clinic',
    address: '123 Medical Center Dr, New York, NY 10001',
    room_number: 'Room 205'
  },
  pricing: {
    base_fee: 150.00,
    insurance_accepted: true,
    currency: 'USD'
  }
};

const response = await fetch('/api/v1/provider/availability', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${providerToken}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(availabilityData)
});
```

### Searching for Available Appointments
```javascript
const searchParams = new URLSearchParams({
  date: '2024-02-15',
  specialization: 'Cardiology',
  location: 'New York, NY',
  max_price: '200',
  insurance_accepted: 'true'
});

const response = await fetch(`/api/v1/availability/search?${searchParams}`);
const results = await response.json();

// Process available slots
results.data.results.forEach(provider => {
  console.log(`Provider: ${provider.provider.name}`);
  provider.available_slots.forEach(slot => {
    console.log(`Available: ${slot.date} at ${slot.start_time}`);
  });
});
```

### Booking an Appointment
```javascript
const bookingData = {
  appointment_type: 'consultation'
};

const response = await fetch(`/api/v1/appointments/${slotId}/book`, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${patientToken}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(bookingData)
});

const booking = await response.json();
console.log(`Booking reference: ${booking.data.booking_reference}`);
```

## Validation Rules

### Time Validation
- **Start/End Time**: Must be in HH:mm format (24-hour)
- **Time Range**: End time must be after start time
- **Slot Duration**: Must be divisible by 15 minutes (15-480 minutes)
- **Break Duration**: 0-120 minutes maximum

### Date Validation
- **Past Dates**: Cannot create availability for past dates
- **Recurrence**: End date must be after start date
- **Date Format**: Must be in YYYY-MM-DD format

### Location Validation
- **Required Fields**: Type is required for all locations
- **Address**: Required for physical locations (clinic, hospital, home_visit)
- **Telemedicine**: Address not required for telemedicine appointments

### Pricing Validation
- **Base Fee**: Must be a positive number
- **Currency**: Must be one of USD, EUR, GBP, CAD, AUD
- **Insurance**: Boolean value for insurance acceptance

## Error Handling

### Common Error Codes
- `VALIDATION_ERROR`: Input validation failed
- `OVERLAPPING_SLOTS`: Time slot overlaps with existing availability
- `SLOT_NOT_AVAILABLE`: Slot is not available for booking
- `BOOKED_SLOT`: Cannot modify or delete booked slots
- `INVALID_DATE_FORMAT`: Date format is incorrect
- `INVALID_TIME_FORMAT`: Time format is incorrect

### Error Response Format
```json
{
  "success": false,
  "message": "Validation failed",
  "error_code": "VALIDATION_ERROR",
  "errors": [
    {
      "field": "start_time",
      "message": "Start time must be in HH:mm format"
    }
  ]
}
```

## Testing

Run the comprehensive test suite:

```bash
# Run all availability tests
npm test -- --testPathPattern=availability.test.js

# Run specific test categories
npm test -- --testNamePattern="should create availability slots successfully"
npm test -- --testNamePattern="should book appointment successfully"
```

### Test Coverage
- ✅ Availability slot creation (single and recurring)
- ✅ Conflict detection and prevention
- ✅ Time zone handling
- ✅ Appointment booking and cancellation
- ✅ Search functionality with filters
- ✅ Authentication and authorization
- ✅ Input validation
- ✅ Error handling

## Security Considerations

### Authentication
- All endpoints require valid JWT tokens
- Provider endpoints require provider authentication
- Patient endpoints require patient authentication

### Authorization
- Providers can only manage their own availability
- Patients can only book and cancel their own appointments
- Search endpoints are publicly accessible

### Data Protection
- All sensitive data is encrypted in transit
- Database connections use SSL/TLS
- Input sanitization prevents injection attacks

## Performance Considerations

### Database Optimization
- Indexed fields for fast queries
- Efficient date range queries
- Optimized joins for related data

### Caching Strategy
- Consider implementing Redis for frequently accessed data
- Cache provider availability for search queries
- Implement query result caching

### Scalability
- Database connection pooling
- Efficient pagination for large result sets
- Optimized search algorithms

## Future Enhancements

### Planned Features
- **Calendar Integration**: Google Calendar, Outlook integration
- **Notification System**: Email/SMS reminders for appointments
- **Waitlist Management**: Automatic waitlist for cancelled appointments
- **Analytics Dashboard**: Provider and patient analytics
- **Mobile App Support**: Native mobile app APIs
- **Payment Integration**: Online payment processing
- **Video Conferencing**: Built-in telemedicine support

### Technical Improvements
- **Real-time Updates**: WebSocket support for live availability
- **Advanced Search**: Elasticsearch integration for better search
- **Microservices**: Service decomposition for better scalability
- **API Versioning**: Proper API versioning strategy
- **Rate Limiting**: Advanced rate limiting for booking endpoints

## Support

For questions, issues, or feature requests, please contact:
- **Email**: support@healthfirst.com
- **Documentation**: https://docs.healthfirst.com
- **API Status**: https://status.healthfirst.com 