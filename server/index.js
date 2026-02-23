require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const Contact = require('./models/Contact');
const PagePassword = require('./models/PagePassword');
const PageUnlock = require('./models/PageUnlock');
const BirthdayRsvp = require('./models/BirthdayRsvp');
const NoPasswordClick = require('./models/NoPasswordClick');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/gradzilla-palooza';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..')));

function parseInviteCode(codeString) {
  if (!codeString || typeof codeString !== 'string') {
    return {
      invitedToBirthday: false,
      invitedToBoston: false,
      invitedToNY: false,
      invitedToJamaica: false,
      invitedToZanzibar: false,
      invitedToInauguration: false,
    };
  }
  const codes = codeString.split('-');
  return {
    invitedToBirthday: codes.includes('bday'),
    invitedToBoston: codes.includes('bos'),
    invitedToNY: codes.includes('ny'),
    invitedToJamaica: codes.includes('ja'),
    invitedToZanzibar: codes.includes('isla'),
    invitedToInauguration: codes.includes('xae'),
  };
}

app.post('/api/register', async (req, res) => {
  try {
    const { firstName, lastName, phone, email, inviteCode } = req.body || {};
    if (!firstName || !lastName || !phone || !email) {
      return res.status(400).json({
        ok: false,
        error: 'First name, last name, phone, and email are required.',
      });
    }
    const inviteCodeStr = inviteCode ? String(inviteCode).trim() : '';
    const invites = parseInviteCode(inviteCodeStr);
    const contact = new Contact({
      firstName: String(firstName).trim(),
      lastName: String(lastName).trim(),
      phone: String(phone).trim(),
      email: String(email).trim().toLowerCase(),
      inviteCode: inviteCodeStr || undefined,
      ...invites,
    });
    await contact.save();
    res.status(201).json({ ok: true, userId: contact._id.toString(), invites });
  } catch (err) {
    console.error(err);
    if (err.code === 11000) {
      const existing = await Contact.findOne({ phone: String((req.body || {}).phone).trim() });
      return res.status(200).json({
        ok: true,
        userId: existing ? existing._id.toString() : undefined,
        invites: parseInviteCode((req.body || {}).inviteCode),
      });
    }
    res.status(500).json({ ok: false, error: 'Could not save. Try again.' });
  }
});

app.post('/api/check-access', async (req, res) => {
  try {
    const { phone } = req.body;

    if (!phone) {
      return res.json({ hasAccess: false });
    }

    const user = await Contact.findOne({ phone: String(phone).trim() });

    if (!user) {
      return res.json({ hasAccess: false });
    }

    res.json({
      hasAccess: true,
      permissions: {
        invitedToBirthday: user.invitedToBirthday || false,
        invitedToBoston: user.invitedToBoston || false,
        invitedToNY: user.invitedToNY || false,
        invitedToJamaica: user.invitedToJamaica || false,
        invitedToZanzibar: user.invitedToZanzibar || false,
        invitedToInauguration: user.invitedToInauguration || false,
      },
    });
  } catch (err) {
    console.error('Access check error:', err);
    res.status(500).json({ hasAccess: false });
  }
});

const PAGE_PASSWORDS_SEED = [
  { pageId: 'gradweek-boston.html', pageName: 'Gradweek in Boston', password: 'Husky Pride' },
  { pageId: 'grad-trip-zanzibar.html', pageName: 'Grad Trip to Zanzibar', password: 'We Going to Africa' },
  { pageId: 'birthday-party.html', pageName: '24th Birthday Party', password: 'Golden Girl Bashment' },
  { pageId: 'ny-grad-party.html', pageName: 'Grad Party in NY', password: 'Let the Games Begin' },
  { pageId: 'ja-grad-party.html', pageName: 'Grad Party in Jamaica', password: 'Party Shot' },
  { pageId: 'inauguration.html', pageName: 'Inauguration in NYC', password: 'We Did It Joe' },
  { pageId: 'grad-photoshoot.html', pageName: 'Grad Photoshoot', password: 'Mind Your Business' },
  { pageId: 'birthday-photoshoot.html', pageName: 'Birthday Photoshoot', password: 'Mind Your Business' },
  { pageId: 'party-coordination.html', pageName: 'Party Coordination', password: 'Mind Your Business' },
  { pageId: 'trip-coordination.html', pageName: 'Trip Coordination', password: 'Mind Your Business' },
  { pageId: 'neu-requirements.html', pageName: 'NEU Requirements', password: 'Mind Your Business' },
  { pageId: 'grad-trip.html', pageName: 'Grad Trip', password: 'We Going to Africa' },
  { pageId: 'logistics.html', pageName: 'Logistics', password: 'Mind Your Business' },
];

app.post('/api/check-page-password', async (req, res) => {
  try {
    const { pageId, password } = req.body || {};
    if (!pageId || password === undefined) {
      return res.json({ ok: false });
    }
    const doc = await PagePassword.findOne({ pageId: String(pageId).trim() });
    if (!doc) return res.json({ ok: false });
    const match = String(password).trim() === doc.password;
    return res.json({ ok: match });
  } catch (err) {
    console.error('Check page password error:', err);
    res.json({ ok: false });
  }
});

app.post('/api/record-page-unlock', async (req, res) => {
  try {
    const { userId, phone, pageId } = req.body || {};
    const pageIdStr = pageId != null ? String(pageId).trim() : '';
    if (!pageIdStr) {
      return res.status(400).json({ ok: false, error: 'pageId is required' });
    }
    let contactId = null;
    if (userId && typeof userId === 'string') {
      if (mongoose.Types.ObjectId.isValid(userId)) contactId = userId;
    }
    if (!contactId && phone && typeof phone === 'string') {
      const contact = await Contact.findOne({ phone: String(phone).trim() });
      if (contact) contactId = contact._id.toString();
    }
    if (!contactId) {
      return res.status(400).json({ ok: false, error: 'userId or phone required to identify user' });
    }
    await PageUnlock.create({
      userId: contactId,
      pageId: pageIdStr,
      unlockedAt: new Date(),
    });
    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error('Record page unlock error:', err);
    return res.status(500).json({ ok: false, error: 'Could not record unlock' });
  }
});

app.post('/api/birthday-rsvp', async (req, res) => {
  try {
    const { userId, phone, plusOnes, event } = req.body || {};
    const plusOnesStr = plusOnes != null ? String(plusOnes).trim().toLowerCase() : '';
    if (!['yes', 'no', 'maybe'].includes(plusOnesStr)) {
      return res.status(400).json({ ok: false, error: 'plusOnes must be yes, no, or maybe' });
    }
    const eventStr = event != null ? String(event).trim() : '';
    if (!eventStr) {
      return res.status(400).json({ ok: false, error: 'event is required' });
    }
    let contactId = null;
    if (userId && typeof userId === 'string' && mongoose.Types.ObjectId.isValid(userId)) {
      contactId = userId;
    }
    if (!contactId && phone && typeof phone === 'string') {
      const contact = await Contact.findOne({ phone: String(phone).trim() });
      if (contact) contactId = contact._id.toString();
    }
    if (!contactId) {
      return res.status(400).json({ ok: false, error: 'userId or phone required' });
    }
    await BirthdayRsvp.create({
      userId: contactId,
      event: eventStr,
      plusOnes: plusOnesStr,
      rsvpAt: new Date(),
    });
    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error('Birthday RSVP error:', err);
    return res.status(500).json({ ok: false, error: 'Could not save RSVP' });
  }
});

app.post('/api/record-no-password', async (req, res) => {
  try {
    const { userId, phone, pageId } = req.body || {};
    const pageIdStr = pageId != null ? String(pageId).trim() : '';
    if (!pageIdStr) {
      return res.status(400).json({ ok: false, error: 'pageId is required' });
    }
    let contactId = null;
    if (userId && typeof userId === 'string' && mongoose.Types.ObjectId.isValid(userId)) {
      contactId = userId;
    }
    if (!contactId && phone && typeof phone === 'string') {
      const contact = await Contact.findOne({ phone: String(phone).trim() });
      if (contact) contactId = contact._id.toString();
    }
    await NoPasswordClick.create({
      userId: contactId || undefined,
      pageId: pageIdStr,
      clickedAt: new Date(),
    });
    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error('Record no-password click error:', err);
    return res.status(500).json({ ok: false, error: 'Could not record' });
  }
});

async function start() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('MongoDB connected');
    for (const row of PAGE_PASSWORDS_SEED) {
      await PagePassword.findOneAndUpdate(
        { pageId: row.pageId },
        { $set: { pageName: row.pageName, password: row.password } },
        { upsert: true, new: true }
      );
    }
    console.log('Page passwords collection seeded');
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  }
  app.listen(PORT, () => {
    console.log(`Server at http://localhost:${PORT}`);
  });
}

start();
