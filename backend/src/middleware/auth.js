const fs = require('fs');
const admin = require('firebase-admin');
const env = require('../config/env');
const User = require('../models/User');
const { isDbConnected } = require('../config/db');

let firebaseInitialized = false;

function initFirebase() {
  if (firebaseInitialized || admin.apps.length > 0) {
    firebaseInitialized = true;
    return true;
  }
  try {
    let serviceAccount = null;
    if (env.firebaseServiceAccountJson) {
      serviceAccount = JSON.parse(env.firebaseServiceAccountJson);
    } else if (env.firebaseServiceAccountPath && fs.existsSync(env.firebaseServiceAccountPath)) {
      serviceAccount = JSON.parse(fs.readFileSync(env.firebaseServiceAccountPath, 'utf8'));
    }
    if (!serviceAccount) {
      console.warn('[Auth] Firebase Service Account not configured yet.');
      return false;
    }
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    firebaseInitialized = true;
    console.log('[Auth] Firebase Admin initialized');
    return true;
  } catch (err) {
    console.error('[Auth] Firebase Admin init failed:', err.message);
    return false;
  }
}

async function verifyTokenString(idToken) {
  if (!firebaseInitialized && !initFirebase()) {
    throw new Error('Firebase Admin is not configured on this server');
  }
  return admin.auth().verifyIdToken(idToken);
}

async function findOrCreateUser(decoded) {
  let user = await User.findOne({ firebaseUid: decoded.uid });
  if (user) return user;

  try {
    user = await User.findOneAndUpdate(
      { firebaseUid: decoded.uid },
      {
        $setOnInsert: {
          firebaseUid: decoded.uid,
          email: decoded.email || `${decoded.uid}@firebase.local`,
          displayName: decoded.name || '',
          balance: 100000,
          role: 'user',
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (err) {
    if (err && err.code === 11000) {
      user = await User.findOne({ firebaseUid: decoded.uid });
    } else {
      throw err;
    }
  }
  return user;
}

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ error: 'Missing Authorization Bearer token' });
  }
  if (!isDbConnected()) {
    return res.status(503).json({ error: 'Database (MongoDB Atlas) is not connected yet' });
  }

  let decoded;
  try {
    decoded = await verifyTokenString(token);
  } catch (err) {
    return res.status(401).json({ error: 'Unauthorized', details: err.message });
  }

  try {
    const user = await findOrCreateUser(decoded);
    if (!user) {
      return res.status(500).json({ error: 'Failed to initialize user profile' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load user profile', details: err.message });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin role required' });
  }
  next();
}

module.exports = { initFirebase, verifyTokenString, findOrCreateUser, requireAuth, requireAdmin };
