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
const PlanTodo = require('./models/PlanTodo');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/gradzilla-palooza';

app.use(cors());
app.use(express.json());
app.use('/api', function (req, res, next) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});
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

async function resolveUserId(reqBody) {
  const { userId, phone } = reqBody || {};
  if (userId && typeof userId === 'string' && mongoose.Types.ObjectId.isValid(userId)) {
    return userId;
  }
  if (phone && typeof phone === 'string') {
    const contact = await Contact.findOne({ phone: String(phone).trim() });
    if (contact) return contact._id.toString();
  }
  return null;
}

app.get('/api/plan-todos', async (req, res) => {
  try {
    const { planPrefix, section, userId, phone } = req.query || {};
    const planPrefixStr = planPrefix != null ? String(planPrefix).trim() : '';
    const sectionStr = section != null ? String(section).trim() : '';
    if (!planPrefixStr || !sectionStr) {
      return res.status(400).json({ ok: false, error: 'planPrefix and section are required' });
    }
    const resolvedUserId = await resolveUserId({ userId, phone });
    if (!resolvedUserId) {
      return res.status(400).json({ ok: false, error: 'userId or phone required' });
    }
    const doc = await PlanTodo.findOne({
      userId: resolvedUserId,
      planPrefix: planPrefixStr,
      section: sectionStr,
    });
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    return res.json({ ok: true, items: doc ? doc.items : null });
  } catch (err) {
    console.error('Plan todos GET error:', err);
    return res.status(500).json({ ok: false, error: 'Could not load todos' });
  }
});

app.get('/api/plan-todos/all', async (req, res) => {
  try {
    const { planPrefix, userId, phone } = req.query || {};
    const planPrefixStr = planPrefix != null ? String(planPrefix).trim() : '';
    if (!planPrefixStr) {
      return res.status(400).json({ ok: false, error: 'planPrefix is required' });
    }
    const resolvedUserId = await resolveUserId({ userId, phone });
    if (!resolvedUserId) {
      return res.status(400).json({ ok: false, error: 'userId or phone required' });
    }
    const docs = await PlanTodo.find({
      userId: resolvedUserId,
      planPrefix: planPrefixStr,
    });
    const sections = {};
    docs.forEach((doc) => {
      if (doc.section && Array.isArray(doc.items)) {
        sections[doc.section] = doc.items;
      }
    });
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    return res.json({ ok: true, sections });
  } catch (err) {
    console.error('Plan todos GET all error:', err);
    return res.status(500).json({ ok: false, error: 'Could not load todos' });
  }
});

app.put('/api/plan-todos', async (req, res) => {
  try {
    const { planPrefix, section, items, userId, phone } = req.body || {};
    const planPrefixStr = planPrefix != null ? String(planPrefix).trim() : '';
    const sectionStr = section != null ? String(section).trim() : '';
    if (!planPrefixStr || !sectionStr) {
      return res.status(400).json({ ok: false, error: 'planPrefix and section are required' });
    }
    if (!Array.isArray(items)) {
      return res.status(400).json({ ok: false, error: 'items must be an array' });
    }
    const resolvedUserId = await resolveUserId({ userId, phone });
    if (!resolvedUserId) {
      return res.status(400).json({ ok: false, error: 'userId or phone required' });
    }
    const normalized = items.map((item) => ({
      text: item && typeof item.text === 'string' ? item.text.trim() : '',
      checked: Boolean(item && item.checked),
    })).filter((item) => item.text !== '');
    await PlanTodo.findOneAndUpdate(
      { userId: resolvedUserId, planPrefix: planPrefixStr, section: sectionStr },
      { items: normalized, updatedAt: new Date() },
      { upsert: true, new: true }
    );
    return res.json({ ok: true });
  } catch (err) {
    console.error('Plan todos PUT error:', err);
    return res.status(500).json({ ok: false, error: 'Could not save todos' });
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
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  }
  app.listen(PORT, () => {
    console.log(`Server at http://localhost:${PORT}`);
  });
}

start();
