import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

export const AUTH_COOKIE = 'documind_token';

const ms = (value) => {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const n = Number(match[1]);
  return n * { s: 1e3, m: 6e4, h: 3.6e6, d: 8.64e7 }[match[2]];
};

export function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), tv: user.tokenVersion ?? 0 }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

export function verifyToken(token) {
  return jwt.verify(token, config.jwtSecret);
}

function cookieOptions() {
  const sameSite = config.cookieSameSite;
  return {
    httpOnly: true,
    // SameSite=None requires Secure; always Secure in production.
    secure: config.isProd || sameSite === 'none',
    sameSite,
    path: '/',
  };
}

export function setAuthCookie(res, user) {
  res.cookie(AUTH_COOKIE, signToken(user), { ...cookieOptions(), maxAge: ms(config.jwtExpiresIn) });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions());
}
