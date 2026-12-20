import mongoose, { Schema, Document } from 'mongoose';

export type ReversalTargetType = 'DEBT' | 'PAYMENT';

export interface IFinancialReversal extends Document {
  _id: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  reversalCode: string;
  targetType: ReversalTargetType;
  targetId: mongoose.Types.ObjectId;
  targetCode: string;
  currency: string;
  amountMinor: number;
  reason: string;
  authorizedBy: mongoose.Types.ObjectId;
  reversedAt: Date;
  ledgerSeq: number;
  createdAt: Date;
  updatedAt: Date;
}

const financialReversalSchema = new Schema<IFinancialReversal>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    reversalCode: { type: String, required: true, trim: true },
    targetType: { type: String, enum: ['DEBT', 'PAYMENT'], required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    targetCode: { type: String, required: true, trim: true },
    currency: { type: String, required: true, uppercase: true, default: 'USD' },
    amountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: 'amountMinor must be an integer' },
    },
    reason: { type: String, required: true, trim: true, minlength: 5, maxlength: 500 },
    authorizedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reversedAt: { type: Date, required: true, default: () => new Date() },
    ledgerSeq: { type: Number, required: true },
  },
  { timestamps: true }
);

financialReversalSchema.index({ businessId: 1, reversalCode: 1 }, { unique: true });
financialReversalSchema.index({ businessId: 1, targetType: 1, targetId: 1 }, { unique: true });
financialReversalSchema.index({ businessId: 1, customerId: 1, reversedAt: 1, ledgerSeq: 1 });

export const FinancialReversal = mongoose.model<IFinancialReversal>(
  'FinancialReversal',
  financialReversalSchema
);
