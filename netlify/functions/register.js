const { MongoClient } = require('mongodb');

const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(body, statusCode = 200) {
  return { statusCode, headers, body: JSON.stringify(body) };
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
  const inviteCodeStr = data.inviteCode ? String(data.inviteCode).trim() : '';
  const invites = parseInviteCode(inviteCodeStr);

  if (!firstName || !lastName || !phone || !email) {
    return json({ ok: false, error: 'First name, last name, phone, and email are required.' }, 400);
  }

  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db('gradzilla-palooza');
    const collection = db.collection('contacts');
    const result = await collection.insertOne({
      firstName,
      lastName,
      phone,
      email,
      createdAt: new Date(),
      inviteCode: inviteCodeStr || undefined,
      invitedToBirthday: invites.invitedToBirthday,
      invitedToBoston: invites.invitedToBoston,
      invitedToNY: invites.invitedToNY,
      invitedToJamaica: invites.invitedToJamaica,
      invitedToZanzibar: invites.invitedToZanzibar,
      invitedToInauguration: invites.invitedToInauguration,
    });
    const userId = result.insertedId ? result.insertedId.toString() : undefined;
    return json({ ok: true, userId, invites }, 201);
  } catch (err) {
    console.error('MongoDB error:', err);
    if (err.code === 11000) {
      const existing = await collection.findOne({ phone });
      const userId = existing && existing._id ? existing._id.toString() : undefined;
      return json({ ok: true, userId, invites }, 200);
    }
    const errorMsg =
      'Could not save. In Netlify, set MONGODB_URI. In MongoDB Atlas, open Network Access and add 0.0.0.0/0 (Allow from anywhere), then redeploy.';
    return json({ ok: false, error: errorMsg }, 500);
  } finally {
    await client.close();
  }
};
