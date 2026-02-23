const mongoose = require('mongoose');

const birthdayRsvpSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true },
  event: { type: String, required: true, trim: true },
  plusOnes: { type: String, required: true, enum: ['yes', 'no', 'maybe'], trim: true },
  rsvpAt: { type: Date, default: Date.now },
}, { timestamps: true, collection: 'birthday-rsvps' });

module.exports = mongoose.model('BirthdayRsvp', birthdayRsvpSchema);
