require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const Contact = require('./models/Contact');
const PagePassword = require('./models/PagePassword');
const PageUnlock = require('./models/PageUnlock');
const BirthdayRsvp = require('./models/BirthdayRsvp');
const GradweekRsvp = require('./models/GradweekRsvp');
const NyGradPartyRsvp = require('./models/NyGradPartyRsvp');
const JaGradPartyRsvp = require('./models/JaGradPartyRsvp');
const NoPasswordClick = require('./models/NoPasswordClick');
const PlanAccordion = require('./models/PlanAccordion');
const PlanTodo = require('./models/PlanTodo');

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

app.get('/api/contacts', async (req, res) => {
  try {
    const page = Math.max(0, parseInt(req.query.page, 10) || 0);
    const limit = Math.min(1000, Math.max(1, parseInt(req.query.limit, 10) || 100));
    const skip = page * limit;
    const [contacts, total] = await Promise.all([
      Contact.find().sort({ lastName: 1, firstName: 1 }).skip(skip).limit(limit).lean(),
      Contact.countDocuments(),
    ]);
    return res.json({ ok: true, contacts, total, page, limit });
  } catch (err) {
    console.error('Contacts list error:', err);
    return res.status(500).json({ ok: false, error: 'Could not load contacts' });
  }
});

app.get('/api/contacts/:id', async (req, res) => {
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

app.patch('/api/contacts/:id', async (req, res) => {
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
