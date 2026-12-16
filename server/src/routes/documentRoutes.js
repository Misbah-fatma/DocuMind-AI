import { Router } from 'express';
import * as docs from '../controllers/documentController.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadLimiter } from '../middleware/rateLimiters.js';
import { uploadSingle } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import { listDocumentsQuery, uploadBodySchema } from '../validators/documentValidators.js';

export const documentRouter = Router();

documentRouter.use(requireAuth);

documentRouter.post(
  '/upload',
  uploadLimiter,
  uploadSingle,
  validate({ body: uploadBodySchema }),
  docs.uploadDocument,
);
documentRouter.get('/', validate({ query: listDocumentsQuery }), docs.listDocuments);
documentRouter.get('/:id', validate({ params: idParams }), docs.getDocument);
documentRouter.get('/:id/status', validate({ params: idParams }), docs.getDocumentStatus);
documentRouter.get('/:id/file', validate({ params: idParams }), docs.getDocumentFile);
documentRouter.post('/:id/reprocess', uploadLimiter, validate({ params: idParams }), docs.reprocessDocument);
documentRouter.delete('/:id', validate({ params: idParams }), docs.deleteDocument);
