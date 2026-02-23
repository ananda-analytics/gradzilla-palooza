const mongoose = require('mongoose');

const planTodoSchema = new mongoose.Schema({
  planPrefix: { type: String, required: true, trim: true },
  accordionId: { type: mongoose.Schema.Types.ObjectId, ref: 'PlanAccordion', required: true },
  text: { type: String, required: true, trim: true },
  checked: { type: Boolean, default: false },
  order: { type: Number, default: 0 },
}, { timestamps: true, collection: 'plan-todos' });

planTodoSchema.index({ planPrefix: 1, accordionId: 1 });

module.exports = mongoose.model('PlanTodo', planTodoSchema);
