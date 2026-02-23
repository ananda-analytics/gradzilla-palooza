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
    return json({ ok: false }, 400);
  }

  const pageId = data.pageId != null ? String(data.pageId).trim() : '';
  const password = data.password;
  if (!pageId || password === undefined) {
    return json({ ok: false });
  }

  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db('gradzilla-palooza');
    const collection = db.collection('page-passwords');
    const doc = await collection.findOne({ pageId: pageId });
    await client.close();
    if (!doc) return json({ ok: false });
    const match = String(password).trim() === (doc.password || '');
    return json({ ok: match });
  } catch (err) {
    console.error('Check page password error:', err);
    return json({ ok: false }, 500);
  }
};
