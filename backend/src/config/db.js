const mongoose = require('mongoose');
const env = require('./env');

let connected = false;

async function connectDB() {
  if (!env.mongodbUri) {
    console.warn('[DB] MONGODB_URI is not set. Running in Proxmox-only mode until configured.');
    return false;
  }
  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 8000,
    });
    connected = true;
    console.log('[DB] Connected to MongoDB Atlas');
    return true;
  } catch (err) {
    console.error('[DB] MongoDB connection failed:', err.message);
    return false;
  }
}

function isDbConnected() {
  return connected && mongoose.connection.readyState === 1;
}

module.exports = { connectDB, isDbConnected };
