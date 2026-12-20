import mongoose, { Schema, Document } from 'mongoose';

export type DebtCategory = 'CASH_LOAN' | 'PRODUCT_PURCHASE' | 'SERVICE' | 'OTHER';
export type DebtPaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export interface IDebt extends Document {
  _id: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  debtCode: string;
  currency: string;
  originalAmountMinor: number;
  allocatedAmountMinor: number;
  remainingAmountMinor: number;
  category: DebtCategory;
  description: string;
  notes?: string;
  issuedAt: Date;
  dueDate?: Date;
  dueDateLocal?: string;
  paymentStatus: DebtPaymentStatus;
  isReversed: boolean;
  reversedAt?: Date;
  reversalId?: mongoose.Types.ObjectId;
  idempotencyKey?: string;
  ledgerSeq: number;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const debtSchema = new Schema<IDebt>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    debtCode: { type: String, required: true, trim: true },
    currency: { type: String, required: true, uppercase: true, default: 'USD' },
    originalAmountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: 'originalAmountMinor must be an integer' },
    },
    allocatedAmountMinor: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: 'allocatedAmountMinor must be an integer' },
    },
    remainingAmountMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isInteger, message: 'remainingAmountMinor must be an integer' },
    },
    category: {
      type: String,
      enum: ['CASH_LOAN', 'PRODUCT_PURCHASE', 'SERVICE', 'OTHER'],
      required: true,
      default: 'PRODUCT_PURCHASE',
    },
    description: { type: String, required: true, trim: true, maxlength: 300 },
    notes: { type: String, trim: true, maxlength: 1500, default: '' },
    issuedAt: { type: Date, required: true, default: () => new Date() },
    dueDate: { type: Date },
    dueDateLocal: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
    paymentStatus: {
      type: String,
      enum: ['UNPAID', 'PARTIAL', 'PAID'],
      required: true,
      default: 'UNPAID',
    },
    isReversed: { type: Boolean, required: true, default: false },
    reversedAt: { type: Date },
    reversalId: { type: Schema.Types.ObjectId, ref: 'FinancialReversal' },
    idempotencyKey: { type: String, trim: true },
    ledgerSeq: { type: Number, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

debtSchema.index({ businessId: 1, debtCode: 1 }, { unique: true });
debtSchema.index(
  { businessId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string', $gt: '' } } }
);
debtSchema.index({ businessId: 1, customerId: 1, isReversed: 1, issuedAt: 1, ledgerSeq: 1 });
debtSchema.index({ businessId: 1, isReversed: 1, dueDateLocal: 1 });

export const Debt = mongoose.model<IDebt>('Debt', debtSchema);
