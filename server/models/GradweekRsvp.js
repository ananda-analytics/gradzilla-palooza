const mongoose = require('mongoose');

const gradweekRsvpSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true },
  datesInterested: { type: [String], default: [] },
  rsvpAt: { type: Date, default: Date.now },
}, { timestamps: true, collection: 'gradweek-rsvps' });

module.exports = mongoose.model('GradweekRsvp', gradweekRsvpSchema);
