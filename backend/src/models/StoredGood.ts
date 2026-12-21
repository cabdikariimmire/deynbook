import mongoose, { Document, Schema } from 'mongoose';

export type StoredGoodStatus = 'ACTIVE' | 'COMPLETED';

export interface IStoredGoodWithdrawal {
  _id?: mongoose.Types.ObjectId;
  quantity: number;
  takenAt: Date;
  note?: string;
  recordedBy: mongoose.Types.ObjectId;
}

export interface IStoredGood extends Document {
  _id: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  productId?: mongoose.Types.ObjectId | null;
  productName: string;
  baseUnit: string;
  packLabel?: string;
  packCount?: number;
  unitsPerPack?: number;
  totalQuantity: number;
  remainingQuantity: number;
  status: StoredGoodStatus;
  notes?: string;
  depositedAt: Date;
  withdrawals: IStoredGoodWithdrawal[];
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const withdrawalSchema = new Schema<IStoredGoodWithdrawal>(
  {
    quantity: { type: Number, required: true, min: 0.001 },
    takenAt: { type: Date, required: true, default: () => new Date() },
    note: { type: String, trim: true, default: '' },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: true }
);

const storedGoodSchema = new Schema<IStoredGood>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    productName: { type: String, required: true, trim: true, maxlength: 140 },
    baseUnit: { type: String, required: true, trim: true, maxlength: 40, default: 'kg' },
    packLabel: { type: String, trim: true, maxlength: 60, default: '' },
    packCount: { type: Number, min: 0, default: 0 },
    unitsPerPack: { type: Number, min: 0, default: 0 },
    totalQuantity: { type: Number, required: true, min: 0.001 },
    remainingQuantity: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['ACTIVE', 'COMPLETED'], default: 'ACTIVE', index: true },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
    depositedAt: { type: Date, required: true, default: () => new Date() },
    withdrawals: { type: [withdrawalSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

storedGoodSchema.index({ businessId: 1, status: 1, depositedAt: -1 });
storedGoodSchema.index({ businessId: 1, customerId: 1, status: 1 });

export const StoredGood = mongoose.model<IStoredGood>('StoredGood', storedGoodSchema);
