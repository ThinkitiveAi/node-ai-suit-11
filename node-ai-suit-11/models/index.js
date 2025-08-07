const { getProviderModel } = require('./Provider');
const { getPatientModel } = require('./Patient');
const { getRefreshTokenModel } = require('./RefreshToken');
const { getProviderAvailabilityModel } = require('./ProviderAvailability');
const { getAppointmentSlotModel } = require('./AppointmentSlot');

// Initialize all models
const initializeModels = () => {
  const Provider = getProviderModel();
  const Patient = getPatientModel();
  const RefreshToken = getRefreshTokenModel();
  const ProviderAvailability = getProviderAvailabilityModel();
  const AppointmentSlot = getAppointmentSlotModel();

  // Define associations
  Provider.hasMany(RefreshToken, { foreignKey: 'provider_id', as: 'refreshTokens' });
  RefreshToken.belongsTo(Provider, { foreignKey: 'provider_id', as: 'provider' });

  Patient.hasMany(RefreshToken, { foreignKey: 'patient_id', as: 'refreshTokens' });
  RefreshToken.belongsTo(Patient, { foreignKey: 'patient_id', as: 'patient' });

  Provider.hasMany(ProviderAvailability, { foreignKey: 'provider_id', as: 'availabilities' });
  ProviderAvailability.belongsTo(Provider, { foreignKey: 'provider_id', as: 'provider' });

  ProviderAvailability.hasMany(AppointmentSlot, { foreignKey: 'availability_id', as: 'slots' });
  AppointmentSlot.belongsTo(ProviderAvailability, { foreignKey: 'availability_id', as: 'availability' });

  Provider.hasMany(AppointmentSlot, { foreignKey: 'provider_id', as: 'appointments' });
  AppointmentSlot.belongsTo(Provider, { foreignKey: 'provider_id', as: 'provider' });

  Patient.hasMany(AppointmentSlot, { foreignKey: 'patient_id', as: 'appointments' });
  AppointmentSlot.belongsTo(Patient, { foreignKey: 'patient_id', as: 'patient' });

  return {
    Provider,
    Patient,
    RefreshToken,
    ProviderAvailability,
    AppointmentSlot
  };
};

module.exports = {
  initializeModels,
  getProviderModel,
  getPatientModel,
  getRefreshTokenModel,
  getProviderAvailabilityModel,
  getAppointmentSlotModel
}; 