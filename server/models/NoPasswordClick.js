const mongoose = require('mongoose');

const noPasswordClickSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', default: null },
  pageId: { type: String, required: true, trim: true },
  clickedAt: { type: Date, default: Date.now },
}, { timestamps: true, collection: 'no-password-clicks' });

module.exports = mongoose.model('NoPasswordClick', noPasswordClickSchema);
