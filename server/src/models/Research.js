import mongoose from 'mongoose';

export const STEP_DEFS = [
  { key: 'search', label: 'Search Agent' },
  { key: 'read', label: 'Reader Agent' },
  { key: 'write', label: 'Writer Chain' },
  { key: 'critic', label: 'Critic Chain' },
];

const stepSchema = new mongoose.Schema(
  {
    key: String,
    label: String,
    status: { type: String, enum: ['pending', 'running', 'done', 'failed'], default: 'pending' },
    output: { type: String, default: '' },
    durationMs: Number,
    startedAt: Date,
  },
  { _id: false }
);

const researchSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topic: { type: String, required: true, trim: true, minlength: 3, maxlength: 200 },
    status: { type: String, enum: ['running', 'completed', 'failed', 'cancelled'], default: 'running', index: true },
    steps: { type: [stepSchema], default: () => STEP_DEFS.map((s) => ({ ...s })) },
    report: { type: String, default: '' },
    feedback: { type: String, default: '' },
    score: Number,
    error: String,
  },
  { timestamps: true }
);

researchSchema.index({ user: 1, createdAt: -1 });

export default mongoose.model('Research', researchSchema);

