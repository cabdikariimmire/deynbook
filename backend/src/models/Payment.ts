import mongoose, { Schema, Document } from 'mongoose';

export type PaymentMethod =
  | 'EVC_PLUS'
  | 'ZAAD'
  | 'SAHAL'
  | 'CASH'
  | 'BANK_TRANSFER'
  | 'OTHER';

export type AllocationMode = 'FIFO_AUTO' | 'SPECIFIC_DEBT';

export interface IPayment extends Document {
  _id: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  paymentCode: string;
  receiptNumber: string;
  currency: string;
  amountMinor: number;
  method: PaymentMethod;
  reference?: string;
  paidAt: Date;
  notes?: string;
  targetDebtId?: mongoose.Types.ObjectId;
  allocationMode: AllocationMode;
  isReversed: boolean;
  reversedAt?: Date;
  reversalId?: mongoose.Types.ObjectId;
  idempotencyKey: string;
  ledgerSeq: number;
  recordedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    paymentCode: { type: String, required: true, trim: true },
    receiptNumber: { type: String, required: true, trim: true },
    currency: { type: String, required: true, uppercase: true, default: 'USD' },
    amountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: 'amountMinor must be an integer' },
    },
    method: {
      type: String,
      enum: ['EVC_PLUS', 'ZAAD', 'SAHAL', 'CASH', 'BANK_TRANSFER', 'OTHER'],
      required: true,
    },
    reference: { type: String, trim: true, maxlength: 120, default: '' },
    paidAt: { type: Date, required: true, default: () => new Date() },
    notes: { type: String, trim: true, maxlength: 1500, default: '' },
    targetDebtId: { type: Schema.Types.ObjectId, ref: 'Debt' },
    allocationMode: {
      type: String,
      enum: ['FIFO_AUTO', 'SPECIFIC_DEBT'],
      required: true,
      default: 'FIFO_AUTO',
    },
    isReversed: { type: Boolean, required: true, default: false },
    reversedAt: { type: Date },
    reversalId: { type: Schema.Types.ObjectId, ref: 'FinancialReversal' },
    idempotencyKey: { type: String, required: true, trim: true },
    ledgerSeq: { type: Number, required: true },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

paymentSchema.index({ businessId: 1, paymentCode: 1 }, { unique: true });
paymentSchema.index({ businessId: 1, receiptNumber: 1 }, { unique: true });
paymentSchema.index({ businessId: 1, idempotencyKey: 1 }, { unique: true });
paymentSchema.index({ businessId: 1, customerId: 1, isReversed: 1, paidAt: 1, ledgerSeq: 1 });

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
