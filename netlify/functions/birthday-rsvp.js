const { MongoClient, ObjectId } = require('mongodb');

const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(body, statusCode = 200) {
  return { statusCode, headers, body: JSON.stringify(body) };
}

function isValidObjectId(str) {
  if (typeof str !== 'string' || str.length !== 24) return false;
  return /^[a-f0-9]{24}$/i.test(str);
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return json({ ok: false }, 405);
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI not set');
    return json({ ok: false }, 500);
  }

  let data;
  try {
    data = JSON.parse(event.body || '{}');
  } catch {
    return json({ ok: false, error: 'Invalid JSON' }, 400);
  }

  const attendance = data.attendance != null ? String(data.attendance).trim().toLowerCase() : '';
  if (!['yes', 'no', 'maybe'].includes(attendance)) {
    return json({ ok: false, error: 'attendance must be yes, no, or maybe' }, 400);
  }

  const plusOnesInterest = data.plusOnesInterest != null ? String(data.plusOnesInterest).trim().toLowerCase() : '';
  if (!['yes', 'no'].includes(plusOnesInterest)) {
    return json({ ok: false, error: 'plusOnesInterest must be yes or no' }, 400);
  }

  const plusOnesCount = plusOnesInterest === 'yes'
    ? Math.max(0, parseInt(data.plusOnesCount, 10) || 0)
    : 0;

  let contactId = null;
  if (data.userId && isValidObjectId(data.userId)) {
    contactId = data.userId;
  } else if (data.phone && typeof data.phone === 'string') {
    const client = new MongoClient(uri);
    try {
      await client.connect();
      const db = client.db('gradzilla-palooza');
      const contact = await db.collection('contacts').findOne({ phone: String(data.phone).trim() });
      if (contact && contact._id) contactId = contact._id.toString();
    } finally {
      await client.close();
    }
  }

  if (!contactId) {
    return json({ ok: false, error: 'userId or phone required' }, 400);
  }

  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db('gradzilla-palooza');
    await db.collection('birthday-rsvps').insertOne({
      userId: new ObjectId(contactId),
      attendance,
      plusOnesInterest,
      plusOnesCount,
      rsvpAt: new Date(),
    });
    return json({ ok: true }, 201);
  } catch (err) {
    console.error('Birthday RSVP error:', err);
    return json({ ok: false }, 500);
  } finally {
    await client.close();
  }
};
