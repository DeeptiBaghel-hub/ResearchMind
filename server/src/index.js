import 'dotenv/config';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import Research from './models/Research.js';
import authRouter from './routes/auth.js';
import researchRouter from './routes/research.js';

const {
  PORT = 5000,
  MONGODB_URI = 'mongodb://127.0.0.1:27017/researchmind',
  CLIENT_ORIGIN = 'http://localhost:5173',
  JWT_SECRET,
} = process.env;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('JWT_SECRET is missing or too short (min 32 chars). See server/.env.example.');
  process.exit(1);
}

const app = express();
// How many reverse proxies sit in front of this server (used to find the real visitor IP).
// Render alone = 1. Vercel rewriting to Render = 2. Local development = 0.
const proxyHops = process.env.TRUST_PROXY !== undefined ? Number(process.env.TRUST_PROXY) : process.env.NODE_ENV === 'production' ? 1 : 0;
if (proxyHops > 0) app.set('trust proxy', proxyHops);
app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '10kb' }));

// Every API response is private to one user: never let a CDN or browser cache it.
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.get('/api/health', (_req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 }));
app.use('/api/auth', authRouter);
app.use('/api/research', researchRouter);

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

try {
  await mongoose.connect(MONGODB_URI);
  // Runs that were in flight when the server stopped can never finish - mark them failed.
  await Research.updateMany(
    { status: 'running' },
    { $set: { status: 'failed', error: 'Server restarted while this run was in progress.', 'steps.$[s].status': 'failed' } },
    { arrayFilters: [{ 's.status': 'running' }] }
  );
  app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));
} catch (err) {
  console.error('Could not connect to MongoDB:', err.message);
  process.exit(1);
}

