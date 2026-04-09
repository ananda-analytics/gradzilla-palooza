require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Contact = require('./models/Contact');
const PagePassword = require('./models/PagePassword');
const PageUnlock = require('./models/PageUnlock');
const BirthdayRsvp = require('./models/BirthdayRsvp');
const GradweekRsvp = require('./models/GradweekRsvp');
const NyGradPartyRsvp = require('./models/NyGradPartyRsvp');
const JaGradPartyRsvp = require('./models/JaGradPartyRsvp');
const GiftItem = require('./models/GiftItem');
const NoPasswordClick = require('./models/NoPasswordClick');
const PlanAccordion = require('./models/PlanAccordion');
const PlanTodo = require('./models/PlanTodo');
const InvitationRequest = require('./models/InvitationRequest');
const ForgotLoginRequest = require('./models/ForgotLoginRequest');

const JWT_SECRET = process.env.JWT_SECRET || 'gradzilla-secret-change-in-production';

// Default accordions per plan (sectionId -> label) for seeding
const DEFAULT_ACCORDIONS = {
  gradzilla_bday_plan: [
    { sectionId: 'ambiance', label: 'Ambiance' },
    { sectionId: 'photojournalism', label: 'Photojournalism' },
    { sectionId: 'people-management', label: 'People management' },
    { sectionId: 'serving-looks', label: 'Serving looks' },
  ],
  gradzilla_photoshoots: [
    { sectionId: 'grad-photoshoot', label: 'Grad Photoshoot' },
    { sectionId: 'birthday-photoshoot', label: 'Birthday Photoshoot' },
  ],
  gradzilla_ny_grad_party: [
    { sectionId: 'venue', label: 'Venue' },
    { sectionId: 'catering', label: 'Catering' },
    { sectionId: 'music', label: 'Music & vibes' },
  ],
  gradzilla_boston_trip: [
    { sectionId: 'travel', label: 'Travel' },
    { sectionId: 'accommodation', label: 'Accommodation' },
    { sectionId: 'activities', label: 'Activities' },
    { sectionId: 'neu-requirements', label: 'NEU Requirements' },
  ],
  gradzilla_website: [
    { sectionId: 'content', label: 'Content' },
    { sectionId: 'design', label: 'Design' },
    { sectionId: 'tech', label: 'Tech' },
  ],
};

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

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
const storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, uploadsDir); },
  filename: function (req, file, cb) {
    const ext = (file.mimetype === 'image/png') ? '.png' : (file.mimetype === 'image/gif') ? '.gif' : '.jpg';
    cb(null, 'profile-' + (req.user && req.user._id ? req.user._id.toString() : '') + '-' + Date.now() + ext);
  },
});
const uploadProfilePhoto = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: function (req, file, cb) {
    const ok = /^image\/(jpeg|png|gif|webp)$/i.test(file.mimetype);
    cb(null, !!ok);
  },
});

app.use('/uploads', express.static(uploadsDir));
app.use(express.static(path.join(__dirname, '..')));

function userToJson(user) {
  if (!user) return null;
  const u = user.toObject ? user.toObject() : { ...user };
  // Expose a safe boolean instead of returning the password hash
  u.hasPassword = !!u.password;
  delete u.password;
  if (u._id) u._id = u._id.toString();
  return u;
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ ok: false, error: 'Not authenticated' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    Contact.findById(decoded.userId).then((user) => {
      if (!user) return res.status(401).json({ ok: false, error: 'User not found' });
      req.user = user;
      next();
    }).catch((err) => {
      console.error('Auth middleware error:', err);
      res.status(500).json({ ok: false, error: 'Authentication failed' });
    });
  } catch (err) {
    return res.status(401).json({ ok: false, error: 'Invalid or expired token' });
  }
}

function adminMiddleware(req, res, next) {
  if (!req.user || !req.user.isAdmin) return res.status(403).json({ ok: false, error: 'Admin access required' });
  next();
}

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

const EVENT_KEYS = ['invitedToBirthday', 'invitedToBoston', 'invitedToNY', 'invitedToJamaica', 'invitedToZanzibar', 'invitedToInauguration'];

/** Normalize phone to 10 digits (last 10 if longer, e.g. US with leading 1) */
function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

app.post('/api/login', async (req, res) => {
  try {
    const { email, username, password } = req.body || {};
    const passwordStr = password !== undefined ? String(password).trim() : '';

    if (passwordStr === '') return res.status(400).json({ ok: false, error: 'Password is required.' });

    let contact = null;

    if (username !== undefined && username !== null && String(username).trim() !== '') {
      const firstLower = String(username).trim().toLowerCase();
      const phoneDigits = normalizePhone(passwordStr);
      const all = await Contact.find({}).select('+password').lean();
      const candidates = all.filter((c) => (c.firstName || '').trim().toLowerCase() === firstLower);
      if (candidates.length === 0) return res.status(401).json({ ok: false, error: 'Invalid first name or phone number.' });
      contact = candidates.find((c) => normalizePhone(c.phone) === phoneDigits) || (candidates.length === 1 ? candidates[0] : null);
      if (!contact) return res.status(401).json({ ok: false, error: 'Invalid first name or phone number.' });
      if (!contact.password) return res.status(401).json({ ok: false, error: 'Account not set up yet. Try "Create account" or contact support.' });
      const match = await bcrypt.compare(phoneDigits, contact.password);
      if (!match) return res.status(401).json({ ok: false, error: 'Invalid first name or phone number.' });
    } else {
      const emailStr = email != null ? String(email).trim().toLowerCase() : '';
      if (!emailStr) return res.status(400).json({ ok: false, error: 'Email or first name is required.' });
      contact = await Contact.findOne({ email: emailStr }).select('+password');
      if (!contact) return res.status(401).json({ ok: false, error: 'Invalid email or password.' });
      if (!contact.password) return res.status(200).json({ ok: false, needsPassword: true, email: contact.email });
      const match = await bcrypt.compare(passwordStr, contact.password);
      if (!match) return res.status(401).json({ ok: false, error: 'Invalid email or password.' });
    }

    const token = jwt.sign({ userId: contact._id.toString() }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ ok: true, token, user: userToJson(contact) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ ok: false, error: 'Login failed.' });
  }
});

app.post('/api/signup', async (req, res) => {
  try {
    const { firstName, lastName, phone, email, inviteCode } = req.body || {};
    if (!firstName || !lastName || !phone || !email) return res.status(400).json({ ok: false, error: 'First name, last name, phone, and email are required.' });
    const phoneStr = String(phone).trim();
    const phoneDigits = normalizePhone(phoneStr);
    if (phoneDigits.length < 10) return res.status(400).json({ ok: false, error: 'Phone must be at least 10 digits. Use only numbers, no spaces or country code.' });
    const emailStr = String(email).trim().toLowerCase();
    const existingByEmail = await Contact.findOne({ email: emailStr });
    if (existingByEmail) return res.status(409).json({ ok: false, error: 'An account with this email or phone already exists. Log in instead.' });
    const contactsWithPhone = await Contact.find({}).select('phone').lean();
    const existingByPhone = contactsWithPhone.some((c) => normalizePhone(c.phone) === phoneDigits);
    if (existingByPhone) return res.status(409).json({ ok: false, error: 'An account with this email or phone already exists. Log in instead.' });
    const inviteCodeStr = inviteCode ? String(inviteCode).trim() : '';
    const invites = parseInviteCode(inviteCodeStr);
    const hashed = await bcrypt.hash(phoneDigits, 10);
    const contact = new Contact({
      firstName: String(firstName).trim(),
      lastName: String(lastName).trim(),
      phone: phoneStr,
      email: emailStr,
      password: hashed,
      inviteCode: inviteCodeStr || undefined,
      ...invites,
    });
    await contact.save();
    const token = jwt.sign({ userId: contact._id.toString() }, JWT_SECRET, { expiresIn: '7d' });
    const loginUsername = (contact.firstName || '').trim().toLowerCase();
    res.status(201).json({
      ok: true,
      token,
      user: userToJson(contact),
      loginInstructions: {
        username: loginUsername,
        password: phoneDigits,
        message: 'Your username is your first name, all lowercase. Your password is your phone number: 10 digits, no spaces, no country code.',
      },
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ ok: false, error: 'Could not create account.' });
  }
});

app.post('/api/set-password', async (req, res) => {
  try {
    const { email, newPassword } = req.body || {};
    const emailStr = email != null ? String(email).trim().toLowerCase() : '';
    if (!emailStr || !newPassword || String(newPassword).length < 6) return res.status(400).json({ ok: false, error: 'Email and a password of at least 6 characters are required.' });
    const contact = await Contact.findOne({ email: emailStr }).select('+password');
    if (!contact) return res.status(401).json({ ok: false, error: 'No account found with this email.' });
    if (contact.password) return res.status(400).json({ ok: false, error: 'Password already set. Use Log in instead.' });
    const hashed = await bcrypt.hash(String(newPassword), 10);
    contact.password = hashed;
    await contact.save();
    const token = jwt.sign({ userId: contact._id.toString() }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ ok: true, token, user: userToJson(contact) });
  } catch (err) {
    console.error('Set-password error:', err);
    res.status(500).json({ ok: false, error: 'Could not set password.' });
  }
});

app.post('/api/change-password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    const currentStr = currentPassword !== undefined ? String(currentPassword).trim() : '';
    if (!currentStr || !newPassword || String(newPassword).length < 6) return res.status(400).json({ ok: false, error: 'Current password and a new password (min 6 characters) are required.' });
    const contact = await Contact.findById(req.user._id).select('+password').lean();
    if (!contact || !contact.password) return res.status(400).json({ ok: false, error: 'Account has no password set.' });
    const phoneDigits = normalizePhone(currentStr);
    const matchPhone = phoneDigits.length >= 10 && (await bcrypt.compare(phoneDigits, contact.password));
    const matchCustom = await bcrypt.compare(currentStr, contact.password);
    if (!matchPhone && !matchCustom) return res.status(401).json({ ok: false, error: 'Current password is incorrect.' });
    const hashed = await bcrypt.hash(String(newPassword), 10);
    await Contact.findByIdAndUpdate(req.user._id, { $set: { password: hashed } });
    res.json({ ok: true, message: 'Password updated. Use your new password to log in next time.' });
  } catch (err) {
    console.error('Change-password error:', err);
    res.status(500).json({ ok: false, error: 'Could not update password.' });
  }
});

app.get('/api/me', authMiddleware, async (req, res) => {
  try {
    const user = await Contact.findById(req.user._id).select('+password').lean();
    res.json({ ok: true, user: userToJson(user) });
  } catch (err) {
    console.error('Me error:', err);
    res.status(500).json({ ok: false, error: 'Could not load profile.' });
  }
});

app.patch('/api/me', authMiddleware, async (req, res) => {
  try {
    const { funName, profilePictureUrl, firstName, lastName, email, phone } = req.body || {};
    const updates = {};
    if (funName !== undefined) updates.funName = String(funName).trim() || null;
    if (profilePictureUrl !== undefined) updates.profilePictureUrl = String(profilePictureUrl).trim() || null;
    if (firstName !== undefined) updates.firstName = String(firstName).trim();
    if (lastName !== undefined) updates.lastName = String(lastName).trim();
    if (email !== undefined) updates.email = String(email).trim().toLowerCase();
    if (phone !== undefined) updates.phone = String(phone).trim();

    if (updates.email) {
      const existingEmail = await Contact.findOne({ email: updates.email, _id: { $ne: req.user._id } }).lean();
      if (existingEmail) return res.status(409).json({ ok: false, error: 'That email is already in use.' });
    }
    if (updates.phone) {
      const phoneDigits = normalizePhone(updates.phone);
      if (phoneDigits.length < 10) return res.status(400).json({ ok: false, error: 'Phone must be at least 10 digits.' });
      const allPhones = await Contact.find({ _id: { $ne: req.user._id } }).select('phone').lean();
      const dup = allPhones.some((c) => normalizePhone(c.phone) === phoneDigits);
      if (dup) return res.status(409).json({ ok: false, error: 'That phone number is already in use.' });
    }

    const user = await Contact.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true }).select('+password').lean();
    res.json({ ok: true, user: userToJson(user) });
  } catch (err) {
    console.error('Update me error:', err);
    res.status(500).json({ ok: false, error: 'Could not update profile.' });
  }
});

app.get('/api/my-rsvps', authMiddleware, async (req, res) => {
  try {
    const contactId = req.user._id.toString();
    const [birthdayRsvp, gradweekRsvp, nyRsvp, jaRsvp] = await Promise.all([
      BirthdayRsvp.findOne({ userId: contactId }).lean(),
      GradweekRsvp.findOne({ userId: contactId }).lean(),
      NyGradPartyRsvp.findOne({ userId: contactId }).lean(),
      JaGradPartyRsvp.findOne({ userId: contactId }).lean(),
    ]);
    res.json({
      ok: true,
      rsvps: {
        invitedToBirthday: !!req.user.invitedToBirthday,
        invitedToBoston: !!req.user.invitedToBoston,
        invitedToNY: !!req.user.invitedToNY,
        invitedToJamaica: !!req.user.invitedToJamaica,
        invitedToZanzibar: !!req.user.invitedToZanzibar,
        invitedToInauguration: !!req.user.invitedToInauguration,
        birthdayRsvp: birthdayRsvp || null,
        gradweekRsvp: gradweekRsvp || null,
        nyGradPartyRsvp: nyRsvp || null,
        jaGradPartyRsvp: jaRsvp || null,
      },
    });
  } catch (err) {
    console.error('My RSVPs error:', err);
    res.status(500).json({ ok: false, error: 'Could not load RSVPs.' });
  }
});

app.post('/api/upload-profile-photo', authMiddleware, uploadProfilePhoto.single('photo'), (req, res) => {
  try {
    if (!req.file || !req.file.filename) return res.status(400).json({ ok: false, error: 'No image file received.' });
    const base = process.env.API_BASE_URL || '';
    const url = (base ? base.replace(/\/$/, '') : '') + '/uploads/' + encodeURIComponent(req.file.filename);
    res.json({ ok: true, url });
  } catch (err) {
    console.error('Upload profile photo error:', err);
    res.status(500).json({ ok: false, error: 'Could not upload photo.' });
  }
});

app.post('/api/request-invitation', authMiddleware, async (req, res) => {
  try {
    const { eventKey } = req.body || {};
    const key = String(eventKey || '').trim();
    if (!EVENT_KEYS.includes(key)) return res.status(400).json({ ok: false, error: 'Invalid event.' });
    await InvitationRequest.findOneAndUpdate(
      { userId: req.user._id, eventKey: key },
      { $set: { userId: req.user._id, eventKey: key } },
      { upsert: true }
    );
    res.json({ ok: true, message: 'Invitation request recorded.' });
  } catch (err) {
    console.error('Request invitation error:', err);
    res.status(500).json({ ok: false, error: 'Could not submit request.' });
  }
});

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
    const { userId, phone, attendance, plusOnesInterest, plusOnesCount } = req.body || {};
    const attendanceStr = attendance != null ? String(attendance).trim().toLowerCase() : '';
    if (!['yes', 'no', 'maybe'].includes(attendanceStr)) {
      return res.status(400).json({ ok: false, error: 'attendance must be yes, no, or maybe' });
    }
    const interestStr = plusOnesInterest != null ? String(plusOnesInterest).trim().toLowerCase() : '';
    if (!['yes', 'no'].includes(interestStr)) {
      return res.status(400).json({ ok: false, error: 'plusOnesInterest must be yes or no' });
    }
    const count = interestStr === 'yes'
      ? Math.max(0, parseInt(plusOnesCount, 10) || 0)
      : 0;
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
      attendance: attendanceStr,
      plusOnesInterest: interestStr,
      plusOnesCount: count,
      rsvpAt: new Date(),
    });
    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error('Birthday RSVP error:', err);
    return res.status(500).json({ ok: false, error: 'Could not save RSVP' });
  }
});

app.post('/api/gradweek-rsvp', async (req, res) => {
  try {
    const { userId, phone, datesInterested, attendance } = req.body || {};
    const dates = Array.isArray(datesInterested)
      ? datesInterested.map((d) => String(d).trim()).filter(Boolean)
      : [];
    const attendanceStr = attendance != null ? String(attendance).trim().toLowerCase() : '';
    if (!['yes', 'no', 'maybe'].includes(attendanceStr)) {
      return res.status(400).json({ ok: false, error: 'attendance must be yes, no, or maybe' });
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
    await GradweekRsvp.create({
      userId: contactId,
      datesInterested: dates,
      attendance: attendanceStr,
      rsvpAt: new Date(),
    });
    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error('Gradweek RSVP error:', err);
    return res.status(500).json({ ok: false, error: 'Could not save RSVP' });
  }
});

app.post('/api/ny-grad-party-rsvp', async (req, res) => {
  try {
    const { userId, phone, firstName, lastName, rsvpResponse, bringingChild, bringingPet, bringingPlusOne, who, familySelection, team } = req.body || {};
    const firstStr = firstName != null ? String(firstName).trim() : '';
    const lastStr = lastName != null ? String(lastName).trim() : '';
    const rsvpStr = (rsvpResponse != null ? String(rsvpResponse).trim() : '').toLowerCase();
    if (!['yes', 'no', 'maybe'].includes(rsvpStr)) {
      return res.status(400).json({ ok: false, error: 'rsvpResponse must be yes, no, or maybe' });
    }
    const familyStr = (familySelection != null ? String(familySelection).trim() : '');
    if (!['Francis', 'Smith-Rickards', 'Parker', 'Friend'].includes(familyStr)) {
      return res.status(400).json({ ok: false, error: 'familySelection must be Francis, Smith-Rickards, Parker, or Friend' });
    }
    const teamStr = (team != null ? String(team).trim() : '');
    if (!['Francis', 'Smith-Rickard', 'Parker'].includes(teamStr)) {
      return res.status(400).json({ ok: false, error: 'team must be Francis, Smith-Rickard, or Parker' });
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
    await NyGradPartyRsvp.create({
      userId: contactId,
      firstName: firstStr,
      lastName: lastStr,
      rsvpResponse: rsvpStr,
      bringingChild: Boolean(bringingChild),
      bringingPet: Boolean(bringingPet),
      bringingPlusOne: Boolean(bringingPlusOne),
      who: who != null ? String(who).trim() : '',
      familySelection: familyStr,
      team: teamStr,
      rsvpAt: new Date(),
    });
    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error('NY Grad Party RSVP error:', err);
    return res.status(500).json({ ok: false, error: 'Could not save RSVP' });
  }
});

app.post('/api/ja-grad-party-rsvp', async (req, res) => {
  try {
    const { userId, phone, attendance, stayOvernight } = req.body || {};
    const attendanceStr = (attendance != null ? String(attendance).trim() : '').toLowerCase();
    if (!['yes', 'no', 'maybe'].includes(attendanceStr)) {
      return res.status(400).json({ ok: false, error: 'attendance must be yes, no, or maybe' });
    }
    const stayStr = (stayOvernight != null ? String(stayOvernight).trim() : '').toLowerCase();
    if (!['yes', 'no'].includes(stayStr)) {
      return res.status(400).json({ ok: false, error: 'stayOvernight must be yes or no' });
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
    await JaGradPartyRsvp.create({
      userId: contactId,
      attendance: attendanceStr,
      stayOvernight: stayStr,
      rsvpAt: new Date(),
    });
    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error('JA Grad Party RSVP error:', err);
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

// --- Plan accordions (sections per plan page) ---
app.get('/api/plan-accordions', async (req, res) => {
  try {
    const planPrefixStr = (req.query.planPrefix != null && String(req.query.planPrefix).trim()) || '';
    if (!planPrefixStr) {
      return res.status(400).json({ ok: false, error: 'planPrefix is required' });
    }
    const list = await PlanAccordion.find({ planPrefix: planPrefixStr }).sort({ order: 1 });
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    return res.json({ ok: true, accordions: list });
  } catch (err) {
    console.error('Plan accordions GET error:', err);
    return res.status(500).json({ ok: false, error: 'Could not load accordions' });
  }
});

app.post('/api/plan-accordions/ensure', async (req, res) => {
  try {
    const planPrefixStr = (req.body && req.body.planPrefix != null) ? String(req.body.planPrefix).trim() : '';
    if (!planPrefixStr) {
      return res.status(400).json({ ok: false, error: 'planPrefix is required' });
    }
    const defaults = DEFAULT_ACCORDIONS[planPrefixStr] || [];
    for (let i = 0; i < defaults.length; i++) {
      const { sectionId, label } = defaults[i];
      await PlanAccordion.findOneAndUpdate(
        { planPrefix: planPrefixStr, sectionId },
        { $setOnInsert: { planPrefix: planPrefixStr, sectionId, label, order: i } },
        { upsert: true }
      );
    }
    const list = await PlanAccordion.find({ planPrefix: planPrefixStr }).sort({ order: 1 });
    return res.json({ ok: true, accordions: list });
  } catch (err) {
    console.error('Plan accordions ensure error:', err);
    return res.status(500).json({ ok: false, error: 'Could not ensure accordions' });
  }
});

app.put('/api/plan-accordions/:id', async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid accordion id' });
    }
    const { label, order } = req.body || {};
    const update = {};
    if (typeof label === 'string' && label.trim()) update.label = label.trim();
    if (typeof order === 'number') update.order = order;
    const acc = await PlanAccordion.findByIdAndUpdate(id, update, { new: true });
    if (!acc) return res.status(404).json({ ok: false, error: 'Accordion not found' });
    return res.json({ ok: true, accordion: acc });
  } catch (err) {
    console.error('Plan accordions PUT error:', err);
    return res.status(500).json({ ok: false, error: 'Could not update accordion' });
  }
});

app.post('/api/plan-accordions', async (req, res) => {
  try {
    const { planPrefix, sectionId, label } = req.body || {};
    const planPrefixStr = (planPrefix != null && String(planPrefix).trim()) || '';
    const sectionIdStr = (sectionId != null && String(sectionId).trim()) || '';
    const labelStr = (label != null && String(label).trim()) || '';
    if (!planPrefixStr || !sectionIdStr || !labelStr) {
      return res.status(400).json({ ok: false, error: 'planPrefix, sectionId, and label are required' });
    }
    const count = await PlanAccordion.countDocuments({ planPrefix: planPrefixStr });
    const acc = await PlanAccordion.create({
      planPrefix: planPrefixStr,
      sectionId: sectionIdStr,
      label: labelStr,
      order: count,
    });
    return res.status(201).json({ ok: true, accordion: acc });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ ok: false, error: 'Accordion with this sectionId already exists' });
    }
    console.error('Plan accordions POST error:', err);
    return res.status(500).json({ ok: false, error: 'Could not create accordion' });
  }
});

app.delete('/api/plan-accordions/:id', async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid accordion id' });
    }
    const acc = await PlanAccordion.findByIdAndDelete(id);
    if (!acc) return res.status(404).json({ ok: false, error: 'Accordion not found' });
    await PlanTodo.deleteMany({ accordionId: id });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Plan accordions DELETE error:', err);
    return res.status(500).json({ ok: false, error: 'Could not delete accordion' });
  }
});

// --- Plan todos (global, one doc per todo) ---
app.get('/api/plan-todos', async (req, res) => {
  try {
    const planPrefixStr = (req.query.planPrefix != null && String(req.query.planPrefix).trim()) || '';
    if (!planPrefixStr) {
      return res.status(400).json({ ok: false, error: 'planPrefix is required' });
    }
    const list = await PlanTodo.find({ planPrefix: planPrefixStr }).sort({ order: 1 });
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    return res.json({ ok: true, todos: list });
  } catch (err) {
    console.error('Plan todos GET error:', err);
    return res.status(500).json({ ok: false, error: 'Could not load todos' });
  }
});

app.post('/api/plan-todos', async (req, res) => {
  try {
    const { planPrefix, accordionId, text, checked, order } = req.body || {};
    const planPrefixStr = (planPrefix != null && String(planPrefix).trim()) || '';
    const textStr = (text != null && String(text).trim()) || '';
    const accordionIdStr = accordionId != null ? String(accordionId).trim() : '';
    if (!planPrefixStr || !accordionIdStr || !mongoose.Types.ObjectId.isValid(accordionIdStr)) {
      return res.status(400).json({ ok: false, error: 'planPrefix and valid accordionId are required' });
    }
    if (!textStr) {
      return res.status(400).json({ ok: false, error: 'text is required' });
    }
    const accordionIdObj = new mongoose.Types.ObjectId(accordionIdStr);
    const accordion = await PlanAccordion.findOne({ _id: accordionIdObj, planPrefix: planPrefixStr });
    if (!accordion) {
      return res.status(400).json({ ok: false, error: 'Accordion not found for this plan' });
    }
    let todoOrder = typeof order === 'number' && Number.isFinite(order) ? order : (await PlanTodo.countDocuments({ planPrefix: planPrefixStr, accordionId: accordionIdObj }));
    if (!Number.isFinite(todoOrder)) todoOrder = 0;
    todoOrder = Math.floor(todoOrder);
    const todo = await PlanTodo.create({
      planPrefix: planPrefixStr,
      accordionId: accordionIdObj,
      text: textStr,
      checked: Boolean(checked),
      order: todoOrder,
    });
    const raw = todo.toObject ? todo.toObject() : todo;
    const todoObj = {
      _id: raw._id,
      planPrefix: raw.planPrefix,
      accordionId: (raw.accordionId && raw.accordionId.toString) ? raw.accordionId.toString() : String(raw.accordionId),
      text: raw.text,
      checked: Boolean(raw.checked),
      order: raw.order,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    };
    return res.status(201).json({ ok: true, todo: todoObj });
  } catch (err) {
    console.error('Plan todos POST error:', err && err.message, err && err.stack);
    const body = { ok: false, error: 'Could not create todo' };
    if (err && err.message) body.detail = err.message;
    return res.status(500).json(body);
  }
});

app.patch('/api/plan-todos/:id', async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid todo id' });
    }
    const { text, checked } = req.body || {};
    const update = {};
    if (typeof text === 'string') update.text = text.trim();
    if (typeof checked === 'boolean') update.checked = checked;
    const todo = await PlanTodo.findByIdAndUpdate(id, update, { new: true });
    if (!todo) return res.status(404).json({ ok: false, error: 'Todo not found' });
    return res.json({ ok: true, todo });
  } catch (err) {
    console.error('Plan todos PATCH error:', err);
    return res.status(500).json({ ok: false, error: 'Could not update todo' });
  }
});

app.delete('/api/plan-todos/:id', async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid todo id' });
    }
    const todo = await PlanTodo.findByIdAndDelete(id);
    if (!todo) return res.status(404).json({ ok: false, error: 'Todo not found' });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Plan todos DELETE error:', err);
    return res.status(500).json({ ok: false, error: 'Could not delete todo' });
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

app.post('/api/record-forgot-login', async (req, res) => {
  try {
    const { name, phone } = req.body || {};
    const nameStr = (name != null && String(name).trim()) ? String(name).trim() : '';
    const phoneStr = (phone != null && String(phone).trim()) ? String(phone).replace(/\D/g, '').trim() : '';
    if (!nameStr || phoneStr.length < 10) {
      return res.status(400).json({ ok: false, error: 'Name and a valid phone number (at least 10 digits) are required.' });
    }
    await ForgotLoginRequest.create({
      name: nameStr,
      phone: phoneStr,
      requestedAt: new Date(),
    });
    return res.status(201).json({ ok: true, message: 'Thank you. Ananda will contact you to troubleshoot.' });
  } catch (err) {
    console.error('Record forgot-login error:', err);
    return res.status(500).json({ ok: false, error: 'Could not submit. Try again.' });
  }
});

app.get('/api/contacts', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const page = Math.max(0, parseInt(req.query.page, 10) || 0);
    const limit = Math.min(1000, Math.max(1, parseInt(req.query.limit, 10) || 100));
    const skip = page * limit;
    const [contacts, total] = await Promise.all([
      Contact.find().sort({ firstName: 1, lastName: 1 }).skip(skip).limit(limit).lean(),
      Contact.countDocuments(),
    ]);
    return res.json({ ok: true, contacts, total, page, limit });
  } catch (err) {
    console.error('Contacts list error:', err);
    return res.status(500).json({ ok: false, error: 'Could not load contacts' });
  }
});

app.get('/api/admin/contacts-meta', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const [birthday, gradweek, ny, ja, requests] = await Promise.all([
      BirthdayRsvp.find({}).select('userId').lean(),
      GradweekRsvp.find({}).select('userId').lean(),
      NyGradPartyRsvp.find({}).select('userId').lean(),
      JaGradPartyRsvp.find({}).select('userId').lean(),
      InvitationRequest.find({}).select('userId eventKey').lean(),
    ]);

    const toSet = (arr) => new Set((arr || []).map((d) => (d.userId && d.userId.toString ? d.userId.toString() : String(d.userId))));
    const rsvp = {
      invitedToBirthday: toSet(birthday),
      invitedToBoston: toSet(gradweek),
      invitedToNY: toSet(ny),
      invitedToJamaica: toSet(ja),
      invitedToZanzibar: new Set(),
      invitedToInauguration: new Set(),
    };

    const requested = {
      invitedToBirthday: new Set(),
      invitedToBoston: new Set(),
      invitedToNY: new Set(),
      invitedToJamaica: new Set(),
      invitedToZanzibar: new Set(),
      invitedToInauguration: new Set(),
    };
    (requests || []).forEach((r) => {
      const k = String(r.eventKey || '').trim();
      if (!EVENT_KEYS.includes(k)) return;
      const id = (r.userId && r.userId.toString) ? r.userId.toString() : String(r.userId);
      requested[k].add(id);
    });

    // serialize Sets for JSON
    const serialize = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, Array.from(v)]));
    return res.json({ ok: true, rsvp: serialize(rsvp), requested: serialize(requested) });
  } catch (err) {
    console.error('Contacts meta error:', err);
    return res.status(500).json({ ok: false, error: 'Could not load contacts meta' });
  }
});

app.get('/api/admin/rsvp-details', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const [birthday, gradweek, ny, ja, requests] = await Promise.all([
      BirthdayRsvp.find({}).lean(),
      GradweekRsvp.find({}).lean(),
      NyGradPartyRsvp.find({}).lean(),
      JaGradPartyRsvp.find({}).lean(),
      InvitationRequest.find({}).select('userId eventKey').lean(),
    ]);
    return res.json({
      ok: true,
      birthdayRsvps: birthday || [],
      gradweekRsvps: gradweek || [],
      nyGradPartyRsvps: ny || [],
      jaGradPartyRsvps: ja || [],
      invitationRequests: (requests || []).map((r) => ({
        userId: r.userId && r.userId.toString ? r.userId.toString() : String(r.userId),
        eventKey: r.eventKey,
      })),
    });
  } catch (err) {
    console.error('RSVP details error:', err);
    return res.status(500).json({ ok: false, error: 'Could not load RSVP details' });
  }
});

app.get('/api/admin/forgot-login-requests', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const list = await ForgotLoginRequest.find({})
      .sort({ requestedAt: -1 })
      .lean();
    return res.json({
      ok: true,
      requests: (list || []).map((r) => ({
        name: r.name || '',
        phone: r.phone || '',
        requestedAt: r.requestedAt ? r.requestedAt.toISOString() : null,
      })),
    });
  } catch (err) {
    console.error('Forgot-login-requests error:', err);
    return res.status(500).json({ ok: false, error: 'Could not load forgot-login requests' });
  }
});

app.get('/api/gifts', async (req, res) => {
  try {
    const items = await GiftItem.find({}).sort({ order: 1, createdAt: 1 }).lean();
    return res.json({ ok: true, gifts: items || [] });
  } catch (err) {
    console.error('Gifts list error:', err);
    return res.status(500).json({ ok: false, error: 'Could not load gifts' });
  }
});

app.post('/api/admin/gifts', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    if (!title) {
      return res.status(400).json({ ok: false, error: 'title is required' });
    }
    const nextOrder = await GiftItem.countDocuments({});
    const gift = await GiftItem.create({
      title,
      description: body.description != null ? String(body.description).trim() : '',
      url: body.url != null ? String(body.url).trim() : '',
      amount: body.amount != null ? String(body.amount).trim() : '',
      order: typeof body.order === 'number' ? Math.floor(body.order) : nextOrder,
    });
    return res.status(201).json({ ok: true, gift });
  } catch (err) {
    console.error('Create gift error:', err);
    return res.status(500).json({ ok: false, error: 'Could not create gift item' });
  }
});

app.patch('/api/admin/gifts/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid gift id' });
    }
    const body = req.body || {};
    const updates = {};
    if (body.title !== undefined) {
      const title = String(body.title || '').trim();
      if (!title) return res.status(400).json({ ok: false, error: 'title cannot be empty' });
      updates.title = title;
    }
    if (body.description !== undefined) updates.description = String(body.description || '').trim();
    if (body.url !== undefined) updates.url = String(body.url || '').trim();
    if (body.amount !== undefined) updates.amount = String(body.amount || '').trim();
    if (body.order !== undefined && Number.isFinite(body.order)) updates.order = Math.floor(body.order);
    const gift = await GiftItem.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
    if (!gift) return res.status(404).json({ ok: false, error: 'Gift item not found' });
    return res.json({ ok: true, gift });
  } catch (err) {
    console.error('Update gift error:', err);
    return res.status(500).json({ ok: false, error: 'Could not update gift item' });
  }
});

app.delete('/api/admin/gifts/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid gift id' });
    }
    const gift = await GiftItem.findByIdAndDelete(id);
    if (!gift) return res.status(404).json({ ok: false, error: 'Gift item not found' });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Delete gift error:', err);
    return res.status(500).json({ ok: false, error: 'Could not delete gift item' });
  }
});

app.get('/api/contacts/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid contact id' });
    }
    const contact = await Contact.findById(id).lean();
    if (!contact) return res.status(404).json({ ok: false, error: 'Contact not found' });
    const contactId = contact._id.toString();
    const [birthdayRsvp, gradweekRsvp, nyRsvp, jaRsvp, noPasswordClicks] = await Promise.all([
      BirthdayRsvp.findOne({ userId: contactId }).lean(),
      GradweekRsvp.findOne({ userId: contactId }).lean(),
      NyGradPartyRsvp.findOne({ userId: contactId }).lean(),
      JaGradPartyRsvp.findOne({ userId: contactId }).lean(),
      NoPasswordClick.find({ userId: contactId }).sort({ clickedAt: -1 }).lean(),
    ]);
    return res.json({
      ok: true,
      contact,
      birthdayRsvp: birthdayRsvp || null,
      gradweekRsvp: gradweekRsvp || null,
      nyGradPartyRsvp: nyRsvp || null,
      jaGradPartyRsvp: jaRsvp || null,
      noPasswordClicks: (noPasswordClicks || []).map((c) => ({ pageId: c.pageId, clickedAt: c.clickedAt })),
    });
  } catch (err) {
    console.error('Contact detail error:', err);
    return res.status(500).json({ ok: false, error: 'Could not load contact' });
  }
});

app.patch('/api/contacts/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid contact id' });
    }
    const body = req.body || {};
    const updates = {};
    const boolFields = ['invitedToBirthday', 'invitedToBoston', 'invitedToNY', 'invitedToJamaica', 'invitedToZanzibar', 'invitedToInauguration'];
    for (const f of boolFields) {
      if (typeof body[f] === 'boolean') updates[f] = body[f];
    }
    if (Object.keys(updates).length === 0) {
      return res.json({ ok: true });
    }
    const contact = await Contact.findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
    if (!contact) return res.status(404).json({ ok: false, error: 'Contact not found' });
    return res.json({ ok: true, contact });
  } catch (err) {
    console.error('Contact update error:', err);
    return res.status(500).json({ ok: false, error: 'Could not update contact' });
  }
});

app.patch('/api/admin/contacts/:id/rsvps/:eventKey', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = req.params.id;
    const eventKey = String(req.params.eventKey || '').trim();
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ ok: false, error: 'Invalid contact id' });
    }
    const allowedEvents = ['birthday', 'boston', 'ny', 'jamaica'];
    if (!allowedEvents.includes(eventKey)) {
      return res.status(400).json({ ok: false, error: 'Invalid RSVP event key' });
    }
    const contact = await Contact.findById(id).select('_id').lean();
    if (!contact) {
      return res.status(404).json({ ok: false, error: 'Contact not found' });
    }

    const userId = contact._id.toString();
    const body = req.body || {};

    if (eventKey === 'birthday') {
      const attendance = String(body.attendance || '').trim().toLowerCase();
      const plusOnesInterest = String(body.plusOnesInterest || '').trim().toLowerCase();
      if (!['yes', 'no', 'maybe'].includes(attendance)) {
        return res.status(400).json({ ok: false, error: 'attendance must be yes, no, or maybe' });
      }
      if (!['yes', 'no'].includes(plusOnesInterest)) {
        return res.status(400).json({ ok: false, error: 'plusOnesInterest must be yes or no' });
      }
      const plusOnesCount = plusOnesInterest === 'yes'
        ? Math.max(0, parseInt(body.plusOnesCount, 10) || 0)
        : 0;
      const rsvp = await BirthdayRsvp.findOneAndUpdate(
        { userId },
        {
          $set: {
            userId,
            attendance,
            plusOnesInterest,
            plusOnesCount,
            rsvpAt: new Date(),
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      ).lean();
      return res.json({ ok: true, eventKey, rsvp });
    }

    if (eventKey === 'boston') {
      const attendance = String(body.attendance || '').trim().toLowerCase();
      if (!['yes', 'no', 'maybe'].includes(attendance)) {
        return res.status(400).json({ ok: false, error: 'attendance must be yes, no, or maybe' });
      }
      const datesInterested = Array.isArray(body.datesInterested)
        ? body.datesInterested.map((d) => String(d).trim()).filter(Boolean)
        : [];
      const rsvp = await GradweekRsvp.findOneAndUpdate(
        { userId },
        {
          $set: {
            userId,
            attendance,
            datesInterested,
            rsvpAt: new Date(),
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      ).lean();
      return res.json({ ok: true, eventKey, rsvp });
    }

    if (eventKey === 'ny') {
      const rsvpResponse = String(body.rsvpResponse || '').trim().toLowerCase();
      const familySelection = String(body.familySelection || '').trim();
      const team = String(body.team || '').trim();
      if (!['yes', 'no', 'maybe'].includes(rsvpResponse)) {
        return res.status(400).json({ ok: false, error: 'rsvpResponse must be yes, no, or maybe' });
      }
      if (!['Francis', 'Smith-Rickards', 'Parker', 'Friend'].includes(familySelection)) {
        return res.status(400).json({ ok: false, error: 'familySelection must be Francis, Smith-Rickards, Parker, or Friend' });
      }
      if (!['Francis', 'Smith-Rickard', 'Parker'].includes(team)) {
        return res.status(400).json({ ok: false, error: 'team must be Francis, Smith-Rickard, or Parker' });
      }
      const rsvp = await NyGradPartyRsvp.findOneAndUpdate(
        { userId },
        {
          $set: {
            userId,
            firstName: body.firstName != null ? String(body.firstName).trim() : '',
            lastName: body.lastName != null ? String(body.lastName).trim() : '',
            rsvpResponse,
            bringingChild: Boolean(body.bringingChild),
            bringingPet: Boolean(body.bringingPet),
            bringingPlusOne: Boolean(body.bringingPlusOne),
            who: body.who != null ? String(body.who).trim() : '',
            familySelection,
            team,
            rsvpAt: new Date(),
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      ).lean();
      return res.json({ ok: true, eventKey, rsvp });
    }

    const attendance = String(body.attendance || '').trim().toLowerCase();
    const stayOvernight = String(body.stayOvernight || '').trim().toLowerCase();
    if (!['yes', 'no', 'maybe'].includes(attendance)) {
      return res.status(400).json({ ok: false, error: 'attendance must be yes, no, or maybe' });
    }
    if (!['yes', 'no'].includes(stayOvernight)) {
      return res.status(400).json({ ok: false, error: 'stayOvernight must be yes or no' });
    }
    const rsvp = await JaGradPartyRsvp.findOneAndUpdate(
      { userId },
      {
        $set: {
          userId,
          attendance,
          stayOvernight,
          rsvpAt: new Date(),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    return res.json({ ok: true, eventKey, rsvp });
  } catch (err) {
    console.error('Admin RSVP update error:', err);
    return res.status(500).json({ ok: false, error: 'Could not update RSVP' });
  }
});

app.delete('/api/contacts/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const id = req.params.id;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ ok: false, error: 'Invalid contact id' });
    const oid = new mongoose.Types.ObjectId(id);
    await Promise.all([
      Contact.deleteOne({ _id: oid }),
      BirthdayRsvp.deleteMany({ userId: oid }),
      GradweekRsvp.deleteMany({ userId: oid }),
      NyGradPartyRsvp.deleteMany({ userId: oid }),
      JaGradPartyRsvp.deleteMany({ userId: oid }),
      InvitationRequest.deleteMany({ userId: oid }),
      PageUnlock.deleteMany({ userId: oid }),
      NoPasswordClick.deleteMany({ userId: oid }),
    ]);
    return res.json({ ok: true });
  } catch (err) {
    console.error('Delete contact error:', err);
    return res.status(500).json({ ok: false, error: 'Could not delete contact' });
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
