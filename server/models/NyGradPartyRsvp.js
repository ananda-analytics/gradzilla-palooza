const mongoose = require('mongoose');

const nyGradPartyRsvpSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true },
  firstName: { type: String, trim: true, default: '' },
  lastName: { type: String, trim: true, default: '' },
  rsvpResponse: { type: String, required: true, enum: ['yes', 'no', 'maybe'], trim: true },
  bringingChild: { type: Boolean, default: false },
  bringingPet: { type: Boolean, default: false },
  bringingPlusOne: { type: Boolean, default: false },
  who: { type: String, default: '', trim: true },
  familySelection: { type: String, required: true, enum: ['Francis', 'Smith-Rickards', 'Parker', 'Friend'], trim: true },
  team: { type: String, required: true, enum: ['Francis', 'Smith-Rickard', 'Parker'], trim: true },
  rsvpAt: { type: Date, default: Date.now },
}, { timestamps: true, collection: 'ny-grad-party-rsvps' });

module.exports = mongoose.model('NyGradPartyRsvp', nyGradPartyRsvpSchema);
