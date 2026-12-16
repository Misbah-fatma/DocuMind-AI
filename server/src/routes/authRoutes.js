import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/authValidators.js';

export const authRouter = Router();

authRouter.post('/register', authLimiter, validate({ body: registerSchema }), auth.register);
authRouter.post('/login', authLimiter, validate({ body: loginSchema }), auth.login);
authRouter.post('/logout', auth.logout);
authRouter.get('/me', requireAuth, auth.me);

export const userRouter = Router();

userRouter.use(requireAuth);
userRouter.patch('/me', validate({ body: updateProfileSchema }), auth.updateProfile);
userRouter.patch('/me/password', authLimiter, validate({ body: changePasswordSchema }), auth.changePassword);
