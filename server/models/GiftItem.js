const mongoose = require('mongoose');

const giftItemSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  url: { type: String, default: '', trim: true },
  amount: { type: String, default: '', trim: true },
  order: { type: Number, default: 0 },
}, { timestamps: true, collection: 'gift-items' });

module.exports = mongoose.model('GiftItem', giftItemSchema);
