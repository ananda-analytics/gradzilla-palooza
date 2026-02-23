const { MongoClient } = require('mongodb');

const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(body, statusCode = 200) {
  return { statusCode, headers, body: JSON.stringify(body) };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return json({ ok: false, error: 'Method not allowed' }, 405);
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI not set');
    return json({ ok: false, error: 'Server configuration error' }, 500);
  }

  let data;
  try {
    data = JSON.parse(event.body || '{}');
  } catch {
    return json({ ok: false, error: 'Invalid JSON' }, 400);
  }

  const firstName = data.firstName && String(data.firstName).trim();
  const lastName = data.lastName && String(data.lastName).trim();
  const phone = data.phone && String(data.phone).trim();
  const email = data.email && String(data.email).trim().toLowerCase();

  if (!firstName || !lastName || !phone || !email) {
    return json({ ok: false, error: 'First name, last name, phone, and email are required.' }, 400);
  }

  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db('gradzilla-palooza');
    const collection = db.collection('contacts');
    await collection.insertOne({
      firstName,
      lastName,
      phone,
      email,
      createdAt: new Date(),
    });
    return json({ ok: true }, 201);
  } catch (err) {
    console.error('MongoDB error:', err);
    // Duplicate key (e.g. same email already registered) — treat as success so gate closes
    if (err.code === 11000) {
      return json({ ok: true }, 200);
    }
    // All other MongoDB errors: point to the two most common fixes (Atlas Network Access + MONGODB_URI)
    const errorMsg =
      'Could not save. In Netlify, set MONGODB_URI. In MongoDB Atlas, open Network Access and add 0.0.0.0/0 (Allow from anywhere), then redeploy.';
    return json({ ok: false, error: errorMsg }, 500);
  } finally {
    await client.close();
  }
};
