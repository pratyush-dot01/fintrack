require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./app');
const { startReminderScheduler } = require('./services/reminderScheduler');

// ── MongoDB connection + server start ──────────────────────────────────────
const PORT = process.env.PORT || 5000;

async function startServer() {
  let mongoUri = process.env.MONGO_URI;

  // Auto-fallback: if MONGO_URI is localhost and connection fails,
  // spin up an in-process MongoDB via mongodb-memory-server (dev only)
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 4000 });
    console.log('✅  MongoDB connected →', mongoUri.split('@').pop() || mongoUri);
  } catch (primaryErr) {
    console.warn('⚠️   Could not reach primary MongoDB:', primaryErr.message);

    if (process.env.NODE_ENV === 'production') {
      console.error('❌  Aborting — MONGO_URI unreachable in production.');
      process.exit(1);
    }

    console.log('🔄  Falling back to in-memory MongoDB (dev only)…');
    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create();
      mongoUri = mongod.getUri();
      await mongoose.connect(mongoUri);
      console.log('✅  In-memory MongoDB started →', mongoUri);
      console.log('   ⚡ Data resets on every server restart.');
    } catch (fallbackErr) {
      console.error('❌  In-memory MongoDB also failed:', fallbackErr.message);
      process.exit(1);
    }
  }

  app.listen(PORT, () => {
    console.log(`🚀  Server running on http://localhost:${PORT}`);
    startReminderScheduler();
  });
}

startServer();
