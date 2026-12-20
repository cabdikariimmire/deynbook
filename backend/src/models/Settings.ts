import mongoose, { Schema, Document } from 'mongoose';

export const DEFAULT_SOMALI_REMINDER =
  'Asc {customerName}, waxaan ku xasuusineynaa in lacagta deynta kugu harsan ay tahay {remainingBalance}. Fadlan nagu soo hagaaji marka aad awooddo. Mahadsanid.';

export const DEFAULT_ENGLISH_REMINDER =
  'Hello {customerName}, this is a reminder from {businessName} that your remaining debt balance is {remainingBalance}. Please arrange payment when convenient. Thank you.';

export interface IReminderTemplate {
  key: string;
  name: string;
  language: 'so' | 'en';
  body: string;
}

export interface ISettings extends Document {
  _id: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  receiptFooter: string;
  upcomingReminderDays: number;
  somaliReminderTemplate: string;
  englishReminderTemplate: string;
  customTemplates: IReminderTemplate[];
  createdAt: Date;
  updatedAt: Date;
}

const reminderTemplateSchema = new Schema<IReminderTemplate>(
  {
    key: { type: String, required: true, trim: true, maxlength: 50 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    language: { type: String, enum: ['so', 'en'], default: 'so' },
    body: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const settingsSchema = new Schema<ISettings>(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: 'Business',
      required: true,
      unique: true,
      index: true,
    },
    receiptFooter: {
      type: String,
      trim: true,
      maxlength: 300,
      default: 'Mahadsanid / Thank you for your payment — DeynBook',
    },
    upcomingReminderDays: {
      type: Number,
      default: 3,
      min: 1,
      max: 30,
      validate: { validator: Number.isInteger, message: 'upcomingReminderDays must be an integer' },
    },
    somaliReminderTemplate: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: DEFAULT_SOMALI_REMINDER,
    },
    englishReminderTemplate: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: DEFAULT_ENGLISH_REMINDER,
    },
    customTemplates: { type: [reminderTemplateSchema], default: [] },
  },
  { timestamps: true }
);

export const Settings = mongoose.model<ISettings>('Settings', settingsSchema);
