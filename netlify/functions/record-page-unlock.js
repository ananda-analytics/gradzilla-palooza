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

  const pageId = data.pageId != null ? String(data.pageId).trim() : '';
  if (!pageId) {
    return json({ ok: false, error: 'pageId is required' }, 400);
  }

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
    return json({ ok: false, error: 'userId or phone required to identify user' }, 400);
  }

  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db('gradzilla-palooza');
    await db.collection('page-unlocks').insertOne({
      userId: new ObjectId(contactId),
      pageId,
      unlockedAt: new Date(),
    });
    return json({ ok: true }, 201);
  } catch (err) {
    console.error('Record page unlock error:', err);
    return json({ ok: false }, 500);
  } finally {
    await client.close();
  }
};
