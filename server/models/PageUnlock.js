const mongoose = require('mongoose');

const pageUnlockSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true },
  pageId: { type: String, required: true, trim: true },
  unlockedAt: { type: Date, default: Date.now },
}, { timestamps: true, collection: 'page-unlocks' });

module.exports = mongoose.model('PageUnlock', pageUnlockSchema);
