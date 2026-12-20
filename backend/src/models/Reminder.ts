import mongoose, { Schema, Document } from 'mongoose';

export type ReminderType = 'UPCOMING' | 'OVERDUE' | 'CUSTOM';
export type ReminderChannel = 'WHATSAPP' | 'IN_APP';
export type ReminderStatus = 'DRAFTED' | 'REVIEWED_AND_OPENED';

export interface IReminder extends Document {
  _id: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  debtId?: mongoose.Types.ObjectId;
  type: ReminderType;
  channel: ReminderChannel;
  templateName?: string;
  recipientPhone: string;
  messageBody: string;
  whatsappUrl: string;
  remainingBalanceMinor: number;
  status: ReminderStatus;
  reviewedBy: mongoose.Types.ObjectId;
  openedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const reminderSchema = new Schema<IReminder>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    debtId: { type: Schema.Types.ObjectId, ref: 'Debt' },
    type: { type: String, enum: ['UPCOMING', 'OVERDUE', 'CUSTOM'], required: true },
    channel: { type: String, enum: ['WHATSAPP', 'IN_APP'], default: 'WHATSAPP' },
    templateName: { type: String, trim: true, maxlength: 80 },
    recipientPhone: { type: String, required: true, trim: true, maxlength: 40 },
    messageBody: { type: String, required: true, trim: true, maxlength: 1500 },
    whatsappUrl: { type: String, required: true, trim: true, maxlength: 3000 },
    remainingBalanceMinor: {
      type: Number,
      required: true,
      min: 0,
      validate: { validator: Number.isInteger, message: 'remainingBalanceMinor must be an integer' },
    },
    status: {
      type: String,
      enum: ['DRAFTED', 'REVIEWED_AND_OPENED'],
      required: true,
      default: 'REVIEWED_AND_OPENED',
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    openedAt: { type: Date },
  },
  { timestamps: true }
);

reminderSchema.index({ businessId: 1, createdAt: -1 });

export const Reminder = mongoose.model<IReminder>('Reminder', reminderSchema);
