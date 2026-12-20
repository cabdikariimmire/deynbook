import mongoose, { Schema, Document } from 'mongoose';

export type OtpPurpose = 'REGISTER' | 'FORGOT_PASSWORD';

export interface IOtpVerification extends Document {
  _id: mongoose.Types.ObjectId;
  phoneNormalized: string;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  maxAttempts: number;
  payload?: Record<string, unknown>;
  expiresAt: Date;
  consumedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const otpVerificationSchema = new Schema<IOtpVerification>(
  {
    phoneNormalized: { type: String, required: true, index: true },
    purpose: { type: String, enum: ['REGISTER', 'FORGOT_PASSWORD'], required: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    payload: { type: Schema.Types.Mixed },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date },
  },
  { timestamps: true }
);

otpVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
otpVerificationSchema.index({ phoneNormalized: 1, purpose: 1, createdAt: -1 });

export const OtpVerification = mongoose.model<IOtpVerification>(
  'OtpVerification',
  otpVerificationSchema
);
