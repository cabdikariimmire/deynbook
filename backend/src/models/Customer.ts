import mongoose, { Schema, Document } from 'mongoose';

export type CustomerStatus = 'ACTIVE' | 'ARCHIVED';

export interface ICustomer extends Document {
  _id: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  customerCode: string;
  fullName: string;
  phone: string;
  altPhone?: string;
  address?: string;
  profileImage?: string;
  notes?: string;
  status: CustomerStatus;
  totalDebtMinor: number;
  totalPaidMinor: number;
  outstandingBalanceMinor: number;
  lastTransactionAt?: Date;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    customerCode: { type: String, required: true, trim: true },
    fullName: { type: String, required: true, trim: true, maxlength: 140 },
    phone: { type: String, required: true, trim: true, maxlength: 40 },
    altPhone: { type: String, trim: true, maxlength: 40, default: '' },
    address: { type: String, trim: true, maxlength: 250, default: '' },
    profileImage: { type: String, trim: true, maxlength: 350_000 },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
    status: { type: String, enum: ['ACTIVE', 'ARCHIVED'], default: 'ACTIVE' },
    totalDebtMinor: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: 'totalDebtMinor must be an integer' },
    },
    totalPaidMinor: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: 'totalPaidMinor must be an integer' },
    },
    outstandingBalanceMinor: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: 'outstandingBalanceMinor must be an integer' },
    },
    lastTransactionAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

customerSchema.index({ businessId: 1, customerCode: 1 }, { unique: true });
customerSchema.index({ businessId: 1, status: 1, outstandingBalanceMinor: -1 });
customerSchema.index({ businessId: 1, phone: 1 });
customerSchema.index({ businessId: 1, fullName: 1 });

export const Customer = mongoose.model<ICustomer>('Customer', customerSchema);
