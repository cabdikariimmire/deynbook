import mongoose, { Schema, Document, ClientSession } from 'mongoose';

export type CounterKey = 'CUS' | 'DBT' | 'PAY' | 'RCT' | 'REV' | 'EXP' | 'LEDGER';

export interface ICounter extends Document {
  businessId: mongoose.Types.ObjectId;
  key: CounterKey;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
  key: { type: String, enum: ['CUS', 'DBT', 'PAY', 'RCT', 'REV', 'EXP', 'LEDGER'], required: true },
  seq: { type: Number, required: true, default: 0 },
});

counterSchema.index({ businessId: 1, key: 1 }, { unique: true });

export const Counter = mongoose.model<ICounter>('Counter', counterSchema);

export async function nextSequenceNumber(
  businessId: mongoose.Types.ObjectId,
  key: CounterKey,
  session?: ClientSession
): Promise<number> {
  const doc = await Counter.findOneAndUpdate(
    { businessId, key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, session }
  );
  return doc.seq;
}

export async function nextReadableCode(
  businessId: mongoose.Types.ObjectId,
  prefix: Exclude<CounterKey, 'LEDGER'>,
  session?: ClientSession
): Promise<string> {
  const seq = await nextSequenceNumber(businessId, prefix, session);
  return `${prefix}-${String(seq).padStart(6, '0')}`;
}
