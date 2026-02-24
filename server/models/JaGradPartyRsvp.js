const mongoose = require('mongoose');

const jaGradPartyRsvpSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true },
  attendance: { type: String, required: true, enum: ['yes', 'no', 'maybe'], trim: true },
  stayOvernight: { type: String, required: true, enum: ['yes', 'no', 'maybe'], trim: true },
  rsvpAt: { type: Date, default: Date.now },
}, { timestamps: true, collection: 'ja-grad-party-rsvps' });

module.exports = mongoose.model('JaGradPartyRsvp', jaGradPartyRsvpSchema);
