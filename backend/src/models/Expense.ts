import mongoose, { Document, Schema } from 'mongoose';
import type { PaymentMethod } from './Payment.js';

export type ExpenseCategory =
  | 'RENT'
  | 'UTILITIES'
  | 'SALARY'
  | 'STOCK_PURCHASE'
  | 'TRANSPORT'
  | 'MAINTENANCE'
  | 'OTHER';

export interface IExpense extends Document {
  _id: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  expenseCode: string;
  category: ExpenseCategory;
  amountMinor: number;
  method: PaymentMethod;
  description: string;
  expenseDate: Date;
  notes?: string;
  recordedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const expenseSchema = new Schema<IExpense>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    expenseCode: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['RENT', 'UTILITIES', 'SALARY', 'STOCK_PURCHASE', 'TRANSPORT', 'MAINTENANCE', 'OTHER'],
      required: true,
      default: 'OTHER',
      index: true,
    },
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
      default: 'CASH',
    },
    description: { type: String, required: true, trim: true, maxlength: 240 },
    expenseDate: { type: Date, required: true, default: () => new Date(), index: true },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

expenseSchema.index({ businessId: 1, expenseCode: 1 }, { unique: true });
expenseSchema.index({ businessId: 1, expenseDate: -1 });

export const Expense = mongoose.model<IExpense>('Expense', expenseSchema);
