import mongoose, { Schema, Document } from 'mongoose';

export type UserRole = 'SUPERADMIN' | 'OWNER' | 'MANAGER' | 'EMPLOYEE';
export type CustomerAccessMode = 'ALL' | 'ASSIGNED';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  fullName: string;
  email: string;
  phone?: string;
  phoneNormalized?: string;
  phoneVerified: boolean;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  customerAccessMode: CustomerAccessMode;
  permittedCustomerIds: mongoose.Types.ObjectId[];
  resetPasswordTokenHash?: string;
  resetPasswordExpiresAt?: Date;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true, maxlength: 160 },
    phone: { type: String, trim: true, maxlength: 40, default: '' },
    phoneNormalized: { type: String, trim: true },
    phoneVerified: { type: Boolean, default: false },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['SUPERADMIN', 'OWNER', 'MANAGER', 'EMPLOYEE'], required: true },
    isActive: { type: Boolean, default: true },
    customerAccessMode: { type: String, enum: ['ALL', 'ASSIGNED'], default: 'ALL' },
    permittedCustomerIds: [{ type: Schema.Types.ObjectId, ref: 'Customer' }],
    resetPasswordTokenHash: { type: String, select: false },
    resetPasswordExpiresAt: { type: Date },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.index({ businessId: 1, role: 1 });
userSchema.index(
  { phoneNormalized: 1 },
  { unique: true, partialFilterExpression: { phoneNormalized: { $type: 'string', $gt: '' } } }
);

export const User = mongoose.model<IUser>('User', userSchema);
