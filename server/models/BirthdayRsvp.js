const mongoose = require('mongoose');

// userId references contacts collection: join on birthday-rsvps.userId = contacts._id to get firstName, lastName
const birthdayRsvpSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true },
  attendance: { type: String, required: true, enum: ['yes', 'no', 'maybe'], trim: true },
  plusOnesInterest: { type: String, required: true, enum: ['yes', 'no'], trim: true },
  plusOnesCount: { type: Number, min: 0, default: 0 },
  rsvpAt: { type: Date, default: Date.now },
}, { timestamps: true, collection: 'birthday-rsvps' });

module.exports = mongoose.model('BirthdayRsvp', birthdayRsvpSchema);
