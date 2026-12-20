import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User, UserRole, CustomerAccessMode } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

export const ACCESS_COOKIE = 'deynbook_access';
export const REFRESH_COOKIE = 'deynbook_refresh';
export const CSRF_COOKIE = 'deynbook_csrf';

export interface AuthUserContext {
  userId: mongoose.Types.ObjectId;
  businessId: mongoose.Types.ObjectId;
  role: UserRole;
  fullName: string;
  email: string;
  customerAccessMode: CustomerAccessMode;
  permittedCustomerIds: mongoose.Types.ObjectId[];
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUserContext;
  }
}

export function setCsrfCookie(res: Response, existingToken?: string): string {
  const token = existingToken || crypto.randomBytes(32).toString('hex');
  res.cookie(CSRF_COOKIE, token, {
    httpOnly: false,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/',
    domain: env.COOKIE_DOMAIN,
    maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  });
  return token;
}

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string): string {
  res.cookie(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/',
    domain: env.COOKIE_DOMAIN,
    maxAge: 15 * 60 * 1000,
  });

  res.cookie(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/api/v1/auth',
    domain: env.COOKIE_DOMAIN,
    maxAge: env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  });

  return setCsrfCookie(res);
}

export function clearAuthCookies(res: Response): void {
  const baseOpts = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax' as const,
    domain: env.COOKIE_DOMAIN,
  };
  res.clearCookie(ACCESS_COOKIE, { ...baseOpts, path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...baseOpts, path: '/api/v1/auth' });
  res.clearCookie(CSRF_COOKIE, {
    httpOnly: false,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    domain: env.COOKIE_DOMAIN,
    path: '/',
  });
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[ACCESS_COOKIE];
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }

    let payload: { sub: string; bid: string; role: UserRole };
    try {
      payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
        sub: string;
        bid: string;
        role: UserRole;
      };
    } catch (err: any) {
      if (err?.name === 'TokenExpiredError') {
        throw new AppError(401, 'TOKEN_EXPIRED', 'Access token has expired.');
      }
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token.');
    }

    const user = await User.findById(payload.sub).lean();
    if (!user || !user.isActive || user.businessId.toString() !== payload.bid) {
      throw new AppError(401, 'UNAUTHORIZED', 'Account is inactive or invalid.');
    }

    req.user = {
      userId: user._id,
      businessId: user.businessId,
      role: user.role,
      fullName: user.fullName,
      email: user.email,
      customerAccessMode: user.customerAccessMode,
      permittedCustomerIds: user.permittedCustomerIds ?? [],
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          403,
          'FORBIDDEN',
          `Role ${req.user.role} is not permitted to perform this action.`
        )
      );
      return;
    }
    next();
  };
}

const CSRF_EXEMPT_PATHS = new Set([
  '/auth/login',
  '/auth/setup',
  '/auth/register-business',
  '/auth/register/request-otp',
  '/auth/register/verify-otp',
  '/auth/forgot-password',
  '/auth/forgot-password/request-otp',
  '/auth/forgot-password/verify-otp',
  '/auth/reset-password',
]);

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const hasSessionCookie = Boolean(req.cookies?.[ACCESS_COOKIE] || req.cookies?.[REFRESH_COOKIE]);
  if (!hasSessionCookie && CSRF_EXEMPT_PATHS.has(req.path)) {
    next();
    return;
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.get('x-csrf-token');
  if (!cookieToken || !headerToken || cookieToken.length !== headerToken.length) {
    next(new AppError(403, 'CSRF_INVALID', 'Missing or invalid CSRF token.'));
    return;
  }

  const valid = crypto.timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken));
  if (!valid) {
    next(new AppError(403, 'CSRF_INVALID', 'Missing or invalid CSRF token.'));
    return;
  }

  next();
}
