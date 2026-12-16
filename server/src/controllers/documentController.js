import path from 'node:path';
import { Document } from '../models/index.js';
import { detectFileType } from '../middleware/upload.js';
import { getAccessibleDocument, requireWorkspaceMember } from '../services/accessService.js';
import { deleteDocumentCompletely, processDocument } from '../services/documentService.js';
import { isLocalStorage, storage } from '../services/storageService.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/helpers.js';

const CONTENT_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain; charset=utf-8',
};

export async function uploadDocument(req, res) {
  if (!req.file) throw ApiError.badRequest('No file uploaded. Attach a file in the "file" field.');
  const { workspaceId, title } = req.validated.body;
  await requireWorkspaceMember(workspaceId, req.user._id);

  const fileType = detectFileType(req.file);
  if (req.file.size === 0) throw ApiError.badRequest('The uploaded file is empty');

  const { storageKey, fileUrl } = await storage.save(req.file.buffer, req.file.originalname);
  const document = await Document.create({
    workspaceId,
    uploadedBy: req.user._id,
    title: title || path.parse(req.file.originalname).name,
    originalName: req.file.originalname,
    fileUrl,
    storageKey,
    fileType,
    mimeType: req.file.mimetype,
    fileSize: req.file.size,
    status: 'uploaded',
  });

  // Fire-and-forget: the client polls /status for progress.
  processDocument(document._id, req.file.buffer);

  res.status(201).json({ document });
}

export async function listDocuments(req, res) {
  const { workspaceId, search, status } = req.validated.query;
  await requireWorkspaceMember(workspaceId, req.user._id);

  const filter = { workspaceId };
  if (status) filter.status = status;
  if (search) filter.title = { $regex: escapeRegex(search), $options: 'i' };

  const documents = await Document.find(filter).sort({ createdAt: -1 }).populate('uploadedBy', 'name email').limit(500);
  res.json({ documents });
}

export async function getDocument(req, res) {
  const { document } = await getAccessibleDocument(req.validated.params.id, req.user._id);
  await document.populate('uploadedBy', 'name email');
  res.json({ document });
}

export async function getDocumentStatus(req, res) {
  const { document } = await getAccessibleDocument(req.validated.params.id, req.user._id);
  res.json({
    id: document._id,
    status: document.status,
    totalPages: document.totalPages,
    totalChunks: document.totalChunks,
    errorMessage: document.errorMessage,
  });
}

export async function getDocumentFile(req, res) {
  const { document } = await getAccessibleDocument(req.validated.params.id, req.user._id);
  const disposition = document.fileType === 'docx' ? 'attachment' : 'inline';

  res.setHeader('Content-Type', CONTENT_TYPES[document.fileType]);
  res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(document.originalName)}"`);
  res.setHeader('Cache-Control', 'private, max-age=300');

  if (isLocalStorage) {
    // dotfiles: allow — UPLOAD_DIR itself may live under a dot-directory.
    return res.sendFile(storage.resolvePath(document.storageKey), { dotfiles: 'allow' });
  }
  res.send(await storage.read(document.storageKey));
}

export async function deleteDocument(req, res) {
  const { document, role } = await getAccessibleDocument(req.validated.params.id, req.user._id);
  const isUploader = document.uploadedBy.equals(req.user._id);
  if (!isUploader && role === 'member') {
    throw ApiError.forbidden('Only the uploader or a workspace admin can delete this document');
  }

  await deleteDocumentCompletely(document);
  res.json({ message: 'Document deleted' });
}

export async function reprocessDocument(req, res) {
  const { document } = await getAccessibleDocument(req.validated.params.id, req.user._id);
  if (document.status === 'processing') throw ApiError.conflict('Document is already processing');

  document.status = 'uploaded';
  document.errorMessage = '';
  await document.save();
  processDocument(document._id);

  res.status(202).json({ document });
}
