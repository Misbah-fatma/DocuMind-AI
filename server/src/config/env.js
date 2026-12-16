import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const env = process.env.NODE_ENV || 'development';
const isProd = env === 'production';
const isTest = env === 'test';

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.startsWith('replace_with')) {
  if (isProd) {
    throw new Error('JWT_SECRET must be set in production');
  }
  jwtSecret = 'dev-only-insecure-jwt-secret-change-me-before-deploying';
  if (!isTest) console.warn('[config] JWT_SECRET not set — using an insecure development secret');
}
if (isProd && jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production');
}

export const config = {
  env,
  isProd,
  isTest,
  port: Number(process.env.PORT) || 5001,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/documind?directConnection=true',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  aiServiceUrl: (process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/$/, ''),
  aiServiceKey: process.env.AI_SERVICE_KEY || '',
  maxFileSizeMb: Number(process.env.MAX_FILE_SIZE_MB) || 20,
  storageDriver: process.env.STORAGE_DRIVER || 'local',
  uploadDir: path.resolve(process.env.UPLOAD_DIR || 'uploads'),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  cookieSameSite: process.env.COOKIE_SAMESITE || 'lax',
};
