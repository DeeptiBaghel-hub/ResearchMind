import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import Research from '../models/Research.js';
import { requireAuth } from '../middleware/auth.js';
import { bus, cancelRun, startRun } from '../services/pipelineRunner.js';

const router = Router();
router.use(requireAuth); // every research route needs a signed-in user

// Each run costs real API credits, so limit how often one user can start them.
const createLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => req.userId, // per account, not per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many research runs. Please try again later.' },
});

const validId = (req, res, next) =>
  mongoose.isValidObjectId(req.params.id) ? next() : res.status(400).json({ error: 'Invalid id' });

// A public demo spends your OpenAI/Tavily credits, so cap total runs per rolling 24 hours across all users.
// Set MAX_RUNS_PER_DAY=0 to disable the cap.
const DAILY_CAP = Number(process.env.MAX_RUNS_PER_DAY ?? 100);

router.post('/', createLimiter, async (req, res, next) => {
  try {
    const topic = String(req.body?.topic ?? '').trim();
    if (topic.length < 3 || topic.length > 200) {
      return res.status(400).json({ error: 'Topic must be between 3 and 200 characters.' });
    }
    if (DAILY_CAP > 0) {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
      if ((await Research.countDocuments({ createdAt: { $gte: since } })) >= DAILY_CAP) {
        return res.status(429).json({ error: 'This demo has reached its daily limit of research runs. Please try again tomorrow.' });
      }
    }
    const doc = await Research.create({ topic, user: req.userId });
    startRun(doc);
    res.status(202).json({ id: doc._id });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const items = await Research.find({ user: req.userId }).select('topic status score createdAt').sort({ createdAt: -1 }).limit(50);
    res.json(items);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', validId, async (req, res, next) => {
  try {
    const doc = await Research.findOne({ _id: req.params.id, user: req.userId });
    doc ? res.json(doc) : res.status(404).json({ error: 'Not found' });
  } catch (err) {
    next(err);
  }
});

// Server-Sent Events: pushes the full run state after every pipeline step.
router.get('/:id/stream', validId, async (req, res, next) => {
  try {
    const id = req.params.id;
    const doc = await Research.findOne({ _id: id, user: req.userId });
    if (!doc) return res.status(404).json({ error: 'Not found' });

    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-store, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // ask proxies not to buffer the stream
    });
    res.flushHeaders();

    const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);
    send(doc.toJSON());

    if (doc.status !== 'running') return res.end();

    const onUpdate = (data) => send(data);
    const onFinished = () => res.end();
    const heartbeat = setInterval(() => res.write(': ping\n\n'), 15000);

    bus.on(id, onUpdate);
    bus.once(`${id}:finished`, onFinished);

    req.on('close', () => {
      clearInterval(heartbeat);
      bus.off(id, onUpdate);
      bus.off(`${id}:finished`, onFinished);
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel', validId, async (req, res, next) => {
  try {
    const doc = await Research.findOne({ _id: req.params.id, user: req.userId });
    if (!doc) return res.status(404).json({ error: 'Not found' });
    if (doc.status !== 'running' || !cancelRun(String(doc._id))) {
      return res.status(409).json({ error: 'This research is not running.' });
    }
    res.status(202).json({ stopping: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', validId, async (req, res, next) => {
  try {
    const doc = await Research.findOneAndDelete({ _id: req.params.id, user: req.userId });
    doc ? res.status(204).end() : res.status(404).json({ error: 'Not found' });
  } catch (err) {
    next(err);
  }
});

export default router;

