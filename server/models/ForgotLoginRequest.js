const mongoose = require('mongoose');

const forgotLoginRequestSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  requestedAt: { type: Date, default: Date.now },
}, { timestamps: true, collection: 'forgot-login-requests' });

module.exports = mongoose.model('ForgotLoginRequest', forgotLoginRequestSchema);
