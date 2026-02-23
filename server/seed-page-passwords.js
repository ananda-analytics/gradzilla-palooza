/**
 * One-time script to seed the page-passwords collection in MongoDB.
 * Run from project root: node server/seed-page-passwords.js
 * Requires MONGODB_URI in env or .env.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const PagePassword = require('./models/PagePassword');

const PAGE_PASSWORDS = [
  { pageId: 'gradweek-boston.html', pageName: 'Gradweek in Boston', password: 'Husky Pride' },
  { pageId: 'grad-trip-zanzibar.html', pageName: 'Grad Trip to Zanzibar', password: 'We Going to Africa' },
  { pageId: 'birthday-party.html', pageName: '24th Birthday Party', password: 'Golden Girl Bashment' },
  { pageId: 'ny-grad-party.html', pageName: 'Grad Party in NY', password: 'Let the Games Begin' },
  { pageId: 'ja-grad-party.html', pageName: 'Grad Party in Jamaica', password: 'Party Shot' },
  { pageId: 'inauguration.html', pageName: 'Inauguration in NYC', password: 'We Did It Joe' },
  { pageId: 'grad-photoshoot.html', pageName: 'Grad Photoshoot', password: 'Mind Your Business' },
  { pageId: 'birthday-photoshoot.html', pageName: 'Birthday Photoshoot', password: 'Mind Your Business' },
  { pageId: 'trip-coordination.html', pageName: 'Trip Coordination', password: 'Mind Your Business' },
  { pageId: 'neu-requirements.html', pageName: 'NEU Requirements', password: 'Mind Your Business' },
  { pageId: 'grad-trip.html', pageName: 'Grad Trip', password: 'We Going to Africa' },
  { pageId: 'logistics.html', pageName: 'Logistics', password: 'L0gHub#2026' },
  { pageId: 'photoshoots.html', pageName: 'Photoshoots', password: 'Mind Your Business' },
  { pageId: 'ny-grad-party-plan.html', pageName: 'NY Grad Party Plan', password: 'Mind Your Business' },
];

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/gradzilla-palooza';

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');
    for (const row of PAGE_PASSWORDS) {
      await PagePassword.findOneAndUpdate(
        { pageId: row.pageId },
        { $set: { pageName: row.pageName, password: row.password } },
        { upsert: true, new: true }
      );
      console.log('Upserted:', row.pageId);
    }
    console.log('Done. page-passwords collection seeded with', PAGE_PASSWORDS.length, 'entries.');
  } catch (err) {
    console.error(err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

seed();
