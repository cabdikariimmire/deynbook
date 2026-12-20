import crypto from 'crypto';
import { OtpPurpose, OtpVerification } from '../models/index.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { whatsappGateway } from './whatsappService.js';

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = env.isTest ? 0 : 30 * 1000;

function hashOtp(phoneNormalized: string, purpose: OtpPurpose, code: string): string {
  return crypto
    .createHash('sha256')
    .update(`${phoneNormalized}:${purpose}:${code}:${env.JWT_ACCESS_SECRET}`)
    .digest('hex');
}

export async function issueWhatsAppOtp(params: {
  phoneNormalized: string;
  purpose: OtpPurpose;
  payload?: Record<string, unknown>;
}): Promise<{ expiresInSeconds: number; via: 'WHATSAPP' | 'TEST_CAPTURE' }> {
  if (RESEND_COOLDOWN_MS > 0) {
    const recent = await OtpVerification.findOne({
      phoneNormalized: params.phoneNormalized,
      purpose: params.purpose,
      createdAt: { $gt: new Date(Date.now() - RESEND_COOLDOWN_MS) },
      consumedAt: { $exists: false },
    }).lean();
    if (recent) {
      throw new AppError(
        429,
        'OTP_COOLDOWN',
        'Please wait 30 seconds before requesting another OTP code.'
      );
    }
  }

  const code = String(crypto.randomInt(100_000, 1_000_000));
  const codeHash = hashOtp(params.phoneNormalized, params.purpose, code);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  const message =
    params.purpose === 'REGISTER'
      ? `DeynBook — Koodhkaaga xaqiijinta (Verification OTP) waa: *${code}*\n\nWuxuu dhacayaa 5 daqiiqo gudahood. Ha la wadaagin cid kale.`
      : `DeynBook — Koodhkaaga dib-u-soo-gelista (Password Recovery OTP) waa: *${code}*\n\nWuxuu dhacayaa 5 daqiiqo gudahood. Ha la wadaagin cid kale.`;

  // Send via Superadmin's connected WhatsApp BEFORE saving active OTP
  const delivery = await whatsappGateway.sendTextMessage(params.phoneNormalized, message);

  // Invalidate any previous unconsumed OTPs for this phone + purpose
  await OtpVerification.updateMany(
    {
      phoneNormalized: params.phoneNormalized,
      purpose: params.purpose,
      consumedAt: { $exists: false },
    },
    { $set: { consumedAt: new Date() } }
  );

  await OtpVerification.create({
    phoneNormalized: params.phoneNormalized,
    purpose: params.purpose,
    codeHash,
    attempts: 0,
    maxAttempts: 5,
    payload: params.payload,
    expiresAt,
  });

  return { expiresInSeconds: Math.floor(OTP_TTL_MS / 1000), via: delivery.via };
}

export async function verifyAndConsumeOtp(params: {
  phoneNormalized: string;
  purpose: OtpPurpose;
  code: string;
}): Promise<{ payload?: Record<string, unknown> }> {
  const record = await OtpVerification.findOne({
    phoneNormalized: params.phoneNormalized,
    purpose: params.purpose,
    consumedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  if (!record) {
    throw new AppError(400, 'OTP_INVALID_OR_EXPIRED', 'OTP code is invalid or has expired.');
  }

  if (record.attempts >= record.maxAttempts) {
    record.consumedAt = new Date();
    await record.save();
    throw new AppError(
      429,
      'OTP_MAX_ATTEMPTS',
      'Too many invalid OTP attempts. Please request a new code.'
    );
  }

  const candidateHash = hashOtp(params.phoneNormalized, params.purpose, params.code.trim());
  const valid =
    candidateHash.length === record.codeHash.length &&
    crypto.timingSafeEqual(Buffer.from(candidateHash), Buffer.from(record.codeHash));

  if (!valid) {
    record.attempts += 1;
    await record.save();
    throw new AppError(400, 'OTP_INVALID', 'Invalid OTP code. Please check your WhatsApp message.');
  }

  record.consumedAt = new Date();
  await record.save();

  return { payload: record.payload };
}
