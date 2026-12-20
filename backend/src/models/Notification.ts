import mongoose, { Schema, Document } from 'mongoose';

export type NotificationType =
  | 'OVERDUE_ALERT'
  | 'UPCOMING_DUE'
  | 'PAYMENT_RECORDED'
  | 'REVERSAL_ALERT'
  | 'SYSTEM';

export interface INotification extends Document {
  _id: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  entityId?: mongoose.Types.ObjectId;
  dedupeKey?: string;
  readByUserIds: mongoose.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    type: {
      type: String,
      enum: ['OVERDUE_ALERT', 'UPCOMING_DUE', 'PAYMENT_RECORDED', 'REVERSAL_ALERT', 'SYSTEM'],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    link: { type: String, trim: true, maxlength: 200 },
    entityId: { type: Schema.Types.ObjectId },
    dedupeKey: { type: String, trim: true },
    readByUserIds: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

notificationSchema.index({ businessId: 1, createdAt: -1 });
notificationSchema.index(
  { businessId: 1, dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string', $gt: '' } } }
);

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
