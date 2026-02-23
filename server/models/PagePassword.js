const mongoose = require('mongoose');

const pagePasswordSchema = new mongoose.Schema({
  pageId: { type: String, required: true, unique: true, trim: true },
  pageName: { type: String, required: true, trim: true },
  password: { type: String, required: true, trim: true },
}, { timestamps: true, collection: 'page-passwords' });

module.exports = mongoose.model('PagePassword', pagePasswordSchema);
