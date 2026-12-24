import mongoose from 'mongoose';
import { createHash } from 'node:crypto';

const schema = new mongoose.Schema({
  _id: String,
  count: Number,
  expiresAt: { type: Date, expires: 0 }
});
const Bucket = mongoose.models.AuthBucket || mongoose.model('AuthBucket', schema);

// One atomic counter per fixed window across serverless instances. TTL is cleanup only.
export async function takeAttempt(action, subject, limit, windowMs = 3600000) {
  const window = Math.floor(Date.now() / windowMs);
  const _id = createHash('sha256').update(JSON.stringify([action, subject, window])).digest('hex');
  try {
    await Bucket.findOneAndUpdate({ _id, count: { $lt: limit } }, {
      $inc: { count: 1 },
      $setOnInsert: { expiresAt: new Date((window + 1) * windowMs) }
    }, { upsert: true });
    return true;
  } catch (error) {
    // Once full, the predicate misses and the unique bucket ID prevents an extra insert.
    if (error.code === 11000) return false;
    throw error;
  }
}
