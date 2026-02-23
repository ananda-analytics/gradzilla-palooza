const mongoose = require('mongoose');

const planAccordionSchema = new mongoose.Schema({
  planPrefix: { type: String, required: true, trim: true },
  sectionId: { type: String, required: true, trim: true },
  label: { type: String, required: true, trim: true },
  order: { type: Number, default: 0 },
}, { timestamps: true, collection: 'plan-accordions' });

planAccordionSchema.index({ planPrefix: 1, sectionId: 1 }, { unique: true });

module.exports = mongoose.model('PlanAccordion', planAccordionSchema);
