const mongoose = require('mongoose');

const invitationRequestSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true },
  eventKey: { type: String, required: true, trim: true },
}, { timestamps: true, collection: 'invitation-requests' });

module.exports = mongoose.model('InvitationRequest', invitationRequestSchema);
