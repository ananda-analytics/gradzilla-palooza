/**
 * Set a contact as admin by email.
 * Run from project root: node server/set-admin.js
 * Requires: ADMIN_EMAIL in env or pass as first arg.
 * Example: ADMIN_EMAIL=you@example.com node server/set-admin.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Contact = require('./models/Contact');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/gradzilla-palooza';
const email = process.env.ADMIN_EMAIL || process.argv[2];

if (!email) {
  console.error('Usage: ADMIN_EMAIL=you@example.com node server/set-admin.js');
  process.exit(1);
}

async function run() {
  await mongoose.connect(MONGODB_URI);
  const contact = await Contact.findOneAndUpdate(
    { email: String(email).trim().toLowerCase() },
    { $set: { isAdmin: true } },
    { new: true }
  );
  if (!contact) {
    console.error('No contact found with email:', email);
    process.exit(1);
  }
  console.log('Admin set for:', contact.firstName, contact.lastName, contact.email);
  await mongoose.disconnect();
  process.exit(0);
}
run().catch((err) => {
  console.error(err);
  process.exit(1);
});
