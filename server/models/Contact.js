const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema({
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  inviteCode: { type: String, trim: true },
  invitedToBirthday: { type: Boolean, default: false },
  invitedToBoston: { type: Boolean, default: false },
  invitedToNY: { type: Boolean, default: false },
  invitedToJamaica: { type: Boolean, default: false },
  invitedToZanzibar: { type: Boolean, default: false },
  invitedToInauguration: { type: Boolean, default: false },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Contact', contactSchema);
