import multer from 'multer';
import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({ message: err.message, details: err.details });
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ message: `File exceeds the ${config.maxFileSizeMb} MB limit` });
    }
    return res.status(400).json({ message: err.message });
  }

  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: `Invalid ${err.path}` });
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      message: 'Validation failed',
      details: Object.values(err.errors).map((e) => ({ path: e.path, message: e.message })),
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({ message: 'A record with that value already exists' });
  }

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Malformed JSON body' });
  }

  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body too large' });
  }

  // http-errors from Express internals (e.g. res.sendFile on a missing file)
  if (err?.expose && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ message: err.status === 404 ? 'File not found' : err.message });
  }

  console.error('[error]', err);
  return res.status(500).json({
    message: config.isProd ? 'Something went wrong' : err?.message || 'Something went wrong',
  });
}
