import path from 'node:path';
import multer from 'multer';
import { config } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export const ALLOWED_TYPES = {
  '.pdf': { fileType: 'pdf', mimes: ['application/pdf'] },
  '.docx': {
    fileType: 'docx',
    mimes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/octet-stream'],
  },
  '.txt': { fileType: 'txt', mimes: ['text/plain'] },
};

export const uploadSingle = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxFileSizeMb * 1024 * 1024, files: 1 },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ALLOWED_TYPES[ext];
    if (!allowed || !allowed.mimes.includes(file.mimetype)) {
      return cb(ApiError.badRequest('Unsupported file type. Upload a PDF, DOCX, or TXT file.'));
    }
    cb(null, true);
  },
}).single('file');

/**
 * Verifies the file content matches its extension (magic bytes), so a renamed
 * binary cannot masquerade as a PDF/DOCX. Returns the normalized file type.
 */
export function detectFileType(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  const { fileType } = ALLOWED_TYPES[ext] ?? {};
  const head = file.buffer.subarray(0, 5);

  if (fileType === 'pdf' && head.toString('latin1').startsWith('%PDF')) return 'pdf';
  // DOCX is a ZIP container: "PK\x03\x04"
  if (fileType === 'docx' && head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) {
    return 'docx';
  }
  if (fileType === 'txt' && !file.buffer.subarray(0, 8000).includes(0)) return 'txt';

  throw ApiError.badRequest('File content does not match its extension, or the file is corrupted.');
}
