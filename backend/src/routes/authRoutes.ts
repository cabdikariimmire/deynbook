import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { User, Business } from '../models/index.js';
import {
  authenticate,
  clearAuthCookies,
  REFRESH_COOKIE,
  setAuthCookies,
  setCsrfCookie,
} from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  changePasswordSchema,
  forgotOtpRequestSchema,
  forgotOtpVerifySchema,
  forgotPasswordSchema,
  loginSchema,
  registerRequestOtpSchema,
  registerVerifyOtpSchema,
  resetPasswordSchema,
  setupOwnerSchema,
  updateProfileSchema,
} from '../validators/schemas.js';
import {
  changeUserPassword,
  createBusinessAndOwner,
  loginUser,
  requestForgotPasswordOtp,
  requestPasswordReset,
  requestRegistrationOtp,
  resetPasswordWithToken,
  revokeRefreshToken,
  rotateRefreshToken,
  serializeBusiness,
  serializeUser,
  verifyForgotPasswordOtpAndLogin,
  verifyRegistrationOtpAndCreateTenant,
} from '../services/authService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Please try later.' },
  },
});

router.get('/csrf', (req: Request, res: Response) => {
  const token = setCsrfCookie(res, req.cookies?.deynbook_csrf);
  return sendSuccess(res, { csrfToken: token });
});

router.get('/setup-status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userCount = await User.countDocuments();
    const csrfToken = setCsrfCookie(res, req.cookies?.deynbook_csrf);
    return sendSuccess(res, { needsSetup: userCount === 0, csrfToken });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/setup',
  authLimiter,
  validateBody(setupOwnerSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await createBusinessAndOwner({
        ...req.body,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        requireEmptyDatabase: true,
      });
      const csrfToken = setAuthCookies(res, result.accessToken, result.refreshToken);
      return sendSuccess(
        res,
        { user: result.user, business: result.business, csrfToken },
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/register-business',
  authLimiter,
  validateBody(setupOwnerSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await createBusinessAndOwner({
        ...req.body,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        requireEmptyDatabase: false,
      });
      const csrfToken = setAuthCookies(res, result.accessToken, result.refreshToken);
      return sendSuccess(
        res,
        { user: result.user, business: result.business, csrfToken },
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/login',
  authLimiter,
  validateBody(loginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const identifier = req.body.identifier || req.body.phone || req.body.email;
      const result = await loginUser({
        identifier,
        password: req.body.password,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      const csrfToken = setAuthCookies(res, result.accessToken, result.refreshToken);
      return sendSuccess(res, { user: result.user, business: result.business, csrfToken });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/register/request-otp',
  authLimiter,
  validateBody(registerRequestOtpSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await requestRegistrationOtp(req.body);
      return sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/register/verify-otp',
  authLimiter,
  validateBody(registerVerifyOtpSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await verifyRegistrationOtpAndCreateTenant({
        phone: req.body.phone,
        otp: req.body.otp,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      const csrfToken = setAuthCookies(res, result.accessToken, result.refreshToken);
      return sendSuccess(
        res,
        { user: result.user, business: result.business, csrfToken },
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/forgot-password/request-otp',
  authLimiter,
  validateBody(forgotOtpRequestSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await requestForgotPasswordOtp(req.body.phone);
      return sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/forgot-password/verify-otp',
  authLimiter,
  validateBody(forgotOtpVerifySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await verifyForgotPasswordOtpAndLogin({
        phone: req.body.phone,
        otp: req.body.otp,
        newPassword: req.body.newPassword || undefined,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      const csrfToken = setAuthCookies(res, result.accessToken, result.refreshToken);
      return sendSuccess(res, { user: result.user, business: result.business, csrfToken });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/refresh', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE];
    if (!rawRefreshToken) {
      clearAuthCookies(res);
      throw new AppError(401, 'NO_REFRESH_TOKEN', 'Refresh token missing.');
    }
    const result = await rotateRefreshToken({
      rawRefreshToken,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
    const csrfToken = setAuthCookies(res, result.accessToken, result.refreshToken);
    return sendSuccess(res, { user: result.user, business: result.business, csrfToken });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
});

router.post('/logout', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE];
    await revokeRefreshToken(rawRefreshToken);
    clearAuthCookies(res);
    return sendSuccess(res, { loggedOut: true });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [user, business] = await Promise.all([
      User.findById(req.user!.userId),
      Business.findById(req.user!.businessId),
    ]);
    if (!user || !business) {
      throw new AppError(401, 'UNAUTHORIZED', 'Session no longer valid.');
    }
    const csrfToken = setCsrfCookie(res, req.cookies?.deynbook_csrf);
    return sendSuccess(res, {
      user: serializeUser(user),
      business: serializeBusiness(business),
      csrfToken,
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/profile',
  authenticate,
  validateBody(updateProfileSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await User.findById(req.user!.userId);
      if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      if (req.body.fullName !== undefined) user.fullName = req.body.fullName;
      if (req.body.phone !== undefined) user.phone = req.body.phone;
      await user.save();
      return sendSuccess(res, { user: serializeUser(user) });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/change-password',
  authenticate,
  validateBody(changePasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await changeUserPassword(req.user!.userId, req.body.currentPassword, req.body.newPassword);
      clearAuthCookies(res);
      return sendSuccess(res, { passwordChanged: true });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/forgot-password',
  authLimiter,
  validateBody(forgotPasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await requestPasswordReset(req.body.email);
      return sendSuccess(res, {
        message: 'If an active account matches that email, a password reset token has been generated.',
        ...(result.resetToken ? { devResetToken: result.resetToken } : {}),
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/reset-password',
  authLimiter,
  validateBody(resetPasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await resetPasswordWithToken(req.body.token, req.body.newPassword);
      return sendSuccess(res, { passwordReset: true });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
