const mongoose = require('mongoose');

const planTodoItemSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true },
  checked: { type: Boolean, default: false },
}, { _id: false });

const planTodoSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact', required: true },
  planPrefix: { type: String, required: true, trim: true },
  section: { type: String, required: true, trim: true },
  items: { type: [planTodoItemSchema], default: [] },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true, collection: 'plan-todos' });

planTodoSchema.index({ userId: 1, planPrefix: 1, section: 1 }, { unique: true });

module.exports = mongoose.model('PlanTodo', planTodoSchema);
