import mongoose, { Schema, Document } from 'mongoose';

export type AllocationStatus = 'ACTIVE' | 'REVERSED';

export interface IPaymentAllocation extends Document {
  _id: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  paymentId: mongoose.Types.ObjectId;
  debtId: mongoose.Types.ObjectId;
  amountMinor: number;
  status: AllocationStatus;
  reversedAt?: Date;
  reversalId?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const paymentAllocationSchema = new Schema<IPaymentAllocation>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    debtId: { type: Schema.Types.ObjectId, ref: 'Debt', required: true, index: true },
    amountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: 'amountMinor must be an integer' },
    },
    status: { type: String, enum: ['ACTIVE', 'REVERSED'], required: true, default: 'ACTIVE' },
    reversedAt: { type: Date },
    reversalId: { type: Schema.Types.ObjectId, ref: 'FinancialReversal' },
  },
  { timestamps: true }
);

paymentAllocationSchema.index({ businessId: 1, debtId: 1, status: 1 });
paymentAllocationSchema.index({ businessId: 1, paymentId: 1, status: 1 });

export const PaymentAllocation = mongoose.model<IPaymentAllocation>(
  'PaymentAllocation',
  paymentAllocationSchema
);
