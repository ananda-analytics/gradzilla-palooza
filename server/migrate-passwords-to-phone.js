/**
 * One-time migration: set password to hashed phone number for all contacts
 * that don't have a password yet. After this, the 138 contacts can log in
 * with: username = first name (all lowercase), password = 10-digit phone number.
 *
 * Run from project root: node server/migrate-passwords-to-phone.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Contact = require('./models/Contact');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/gradzilla-palooza';

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

async function run() {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB');

  const contacts = await Contact.find({}).select('+password');
  let updated = 0;
  let skipped = 0;

  for (const c of contacts) {
    if (c.password) {
      skipped++;
      continue;
    }
    const phoneDigits = normalizePhone(c.phone);
    if (phoneDigits.length < 10) {
      console.warn('Skipping', c.email, '- phone has fewer than 10 digits:', c.phone);
      skipped++;
      continue;
    }
    c.password = await bcrypt.hash(phoneDigits, 10);
    await c.save();
    updated++;
    console.log('Set password for:', (c.firstName || '').trim(), (c.lastName || '').trim(), c.email);
  }

  console.log('Done. Updated', updated, 'contacts, skipped', skipped);
  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
