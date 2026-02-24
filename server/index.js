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
const PushSubscription = require('./models/PushSubscription');
const webPush = require('web-push');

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
    await sendPushToContact(
      contactId,
      'Thank you for RSVPing for 24th Birthday Party!',
      'Stay tuned for more information.',
      '/birthday-party.html'
    );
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
    await sendPushToContact(
      contactId,
      'Thank you for RSVPing for Gradweek in Boston!',
      'Stay tuned for more information.',
      '/gradweek-boston.html'
    );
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
    await sendPushToContact(
      contactId,
      'Thank you for RSVPing for Grad Party in NY!',
      'Stay tuned for more information.',
      '/ny-grad-party.html'
    );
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
    if (!['yes', 'no', 'maybe'].includes(stayStr)) {
      return res.status(400).json({ ok: false, error: 'stayOvernight must be yes, no, or maybe' });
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

// --- Push notifications (VAPID / Web Push) ---
const VAPID_PUBLIC = process.env.VAPID_PUBLIC_KEY || '';
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY || '';
const VAPID_EMAIL = process.env.VAPID_EMAIL || 'mailto:admin@example.com';
const ADMIN_SECRET = process.env.ADMIN_SECRET || '';

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  webPush.setVapidDetails(VAPID_EMAIL, VAPID_PUBLIC, VAPID_PRIVATE);
}

/** Send a push notification to all subscriptions for a contact. No throw; logs errors. */
async function sendPushToContact(contactId, title, body, url) {
  if (!contactId || !VAPID_PUBLIC || !VAPID_PRIVATE) return;
  try {
    const subs = await PushSubscription.find({ userId: contactId }).lean();
    const payload = JSON.stringify({ title, body, url: url || '/' });
    for (const sub of subs) {
      try {
        await webPush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } },
          payload,
          { TTL: 86400 }
        );
      } catch (e) {
        if (e.statusCode === 410 || e.statusCode === 404) {
          try { await PushSubscription.deleteOne({ endpoint: sub.endpoint }); } catch (_) {}
        }
      }
    }
  } catch (err) {
    console.error('sendPushToContact error:', err);
  }
}

function requireAdminSecret(req, res, next) {
  const secret = (req.headers['x-admin-secret'] || req.query.adminSecret || '').trim();
  if (!ADMIN_SECRET || secret !== ADMIN_SECRET) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }
  next();
}

app.get('/api/push-vapid-public', (req, res) => {
  if (!VAPID_PUBLIC) return res.status(503).json({ ok: false, error: 'Push not configured' });
  res.json({ ok: true, publicKey: VAPID_PUBLIC });
});

app.post('/api/push-subscribe', async (req, res) => {
  try {
    const { subscription, userId, email } = req.body || {};
    if (!subscription || typeof subscription !== 'object' || !subscription.endpoint) {
      return res.status(400).json({ ok: false, error: 'subscription with endpoint is required' });
    }
    let contactId = null;
    if (userId && typeof userId === 'string' && mongoose.Types.ObjectId.isValid(userId)) {
      contactId = userId;
    }
    if (!contactId && email && typeof email === 'string') {
      const contact = await Contact.findOne({ email: String(email).trim().toLowerCase() });
      if (contact) contactId = contact._id.toString();
    }
    if (!contactId) {
      return res.status(400).json({ ok: false, error: 'userId or email required to link subscription' });
    }
    const endpoint = String(subscription.endpoint);
    const keys = subscription.keys || {};
    const p256dh = keys.p256dh ? String(keys.p256dh) : '';
    const auth = keys.auth ? String(keys.auth) : '';
    if (!p256dh || !auth) {
      return res.status(400).json({ ok: false, error: 'subscription.keys.p256dh and keys.auth required' });
    }
    const userAgent = (req.headers['user-agent'] || '').slice(0, 512);
    const doc = await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        userId: contactId,
        endpoint,
        keys: { p256dh, auth },
        userAgent,
        updatedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    // Send welcome notification: "Your information has been stored. Ananda is excited to celebrate with you!"
    if (VAPID_PUBLIC && VAPID_PRIVATE && doc) {
      const contact = await Contact.findById(contactId).select('firstName').lean();
      const firstName = (contact && contact.firstName) ? String(contact.firstName).trim() : '';
      const welcomeTitle = "You're in! 🎉";
      const welcomeBody = firstName
        ? `${firstName}, your information has been stored. Ananda is excited to celebrate with you!`
        : 'Your information has been stored. Ananda is excited to celebrate with you!';
      const welcomePayload = JSON.stringify({ title: welcomeTitle, body: welcomeBody, url: '/' });
      try {
        await webPush.sendNotification(
          { endpoint: doc.endpoint, keys: { p256dh: doc.keys.p256dh, auth: doc.keys.auth } },
          welcomePayload,
          { TTL: 86400 }
        );
      } catch (e) {
        if (e.statusCode === 410 || e.statusCode === 404) {
          try { await PushSubscription.deleteOne({ endpoint: doc.endpoint }); } catch (_) {}
        }
      }
    }

    return res.status(201).json({ ok: true });
  } catch (err) {
    console.error('Push subscribe error:', err);
    return res.status(500).json({ ok: false, error: 'Could not save subscription' });
  }
});

app.get('/api/push-stats', requireAdminSecret, async (req, res) => {
  try {
    const total = await PushSubscription.countDocuments();
    const byUser = await PushSubscription.distinct('userId');
    res.json({ ok: true, totalSubscriptions: total, uniqueUsers: byUser.length });
  } catch (err) {
    console.error('Push stats error:', err);
    return res.status(500).json({ ok: false, error: 'Could not load stats' });
  }
});

const CAMPAIGN_TEMPLATES = {
  'rsvp-reminder': {
    title: '🎉 Birthday Party Reminder',
    body: 'Hey [firstName], we\'re 2 weeks away! Can you confirm your attendance?',
    url: '/birthday-party.html#rsvp',
  },
  'team-change': {
    title: '🎨 Team Assignment Updated',
    body: 'Hey [firstName], you\'re now on TEAM PARKER (Yellow)!',
    url: '/ny-grad-party.html',
  },
  custom: null,
};

app.post('/api/push-send', requireAdminSecret, async (req, res) => {
  try {
    if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
      return res.status(503).json({ ok: false, error: 'VAPID keys not configured' });
    }
    const { campaign, filters = {}, titleTemplate, bodyTemplate, url: payloadUrl, testEmail } = req.body || {};
    let title = titleTemplate && String(titleTemplate).trim();
    let body = bodyTemplate && String(bodyTemplate).trim();
    let url = payloadUrl && String(payloadUrl).trim();
    if (campaign && CAMPAIGN_TEMPLATES[campaign]) {
      const t = CAMPAIGN_TEMPLATES[campaign];
      if (t) {
        if (!title) title = t.title;
        if (!body) body = t.body;
        if (!url) url = t.url;
      }
    }
    if (!title || !body) {
      return res.status(400).json({ ok: false, error: 'title and body (or campaign template) required' });
    }
    const eventFilter = filters.eventType; // e.g. 'birthday', 'boston', 'ny'
    const hasSubscriptionOnly = filters.hasSubscription === true;
    let contactIds = null;
    if (testEmail && typeof testEmail === 'string') {
      const contact = await Contact.findOne({ email: String(testEmail).trim().toLowerCase() });
      if (!contact) return res.status(400).json({ ok: false, error: 'Test contact not found' });
      contactIds = [contact._id.toString()];
    } else {
      const query = {};
      if (eventFilter === 'birthday') query.invitedToBirthday = true;
      else if (eventFilter === 'boston') query.invitedToBoston = true;
      else if (eventFilter === 'ny') query.invitedToNY = true;
      else if (eventFilter === 'jamaica') query.invitedToJamaica = true;
      else if (eventFilter === 'zanzibar') query.invitedToZanzibar = true;
      else if (eventFilter === 'inauguration') query.invitedToInauguration = true;
      if (Object.keys(query).length > 0) {
        const contacts = await Contact.find(query).select('_id').lean();
        contactIds = contacts.map((c) => c._id.toString());
      }
    }
    const subQuery = contactIds ? { userId: { $in: contactIds } } : {};
    const subs = await PushSubscription.find(subQuery).lean();
    const contactIdsWithSubs = [...new Set(subs.map((s) => s.userId.toString()))];
    const contacts = await Contact.find({ _id: { $in: contactIdsWithSubs } }).select('firstName').lean();
    const nameBy = {};
    contacts.forEach((c) => { nameBy[c._id.toString()] = (c.firstName || '').trim() || 'there'; });
    let sent = 0;
    let failed = 0;
    const payload = { url: url || '/' };
    for (const sub of subs) {
      const firstName = nameBy[sub.userId.toString()] || 'there';
      const payloadTitle = title.replace(/\[firstName\]/gi, firstName);
      const payloadBody = body.replace(/\[firstName\]/gi, firstName);
      const pushPayload = JSON.stringify({ ...payload, title: payloadTitle, body: payloadBody });
      try {
        await webPush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
          },
          pushPayload,
          { TTL: 86400 }
        );
        sent++;
      } catch (e) {
        failed++;
        if (e.statusCode === 410 || e.statusCode === 404) {
          try {
            await PushSubscription.deleteOne({ endpoint: sub.endpoint });
          } catch (_) {}
        }
      }
    }
    res.json({ ok: true, sent, failed });
  } catch (err) {
    console.error('Push send error:', err);
    return res.status(500).json({ ok: false, error: 'Could not send' });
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
