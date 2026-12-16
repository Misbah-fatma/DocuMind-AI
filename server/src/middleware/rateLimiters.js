import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { config } from '../config/env.js';

const userOrIpKey = (req) => (req.user ? `user:${req.user._id}` : ipKeyGenerator(req.ip));

const make = (options) =>
  rateLimit({
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => config.isTest,
    ...options,
  });

export const apiLimiter = make({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  message: { message: 'Too many requests, please slow down.' },
});

export const authLimiter = make({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { message: 'Too many login attempts. Try again in a few minutes.' },
});

// Applied after requireAuth so limits are per user.
export const uploadLimiter = make({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: userOrIpKey,
  message: { message: 'Upload limit reached. Try again later.' },
});

export const queryLimiter = make({
  windowMs: 60 * 1000,
  limit: 15,
  keyGenerator: userOrIpKey,
  message: { message: 'You are asking questions too quickly. Wait a moment and try again.' },
});
