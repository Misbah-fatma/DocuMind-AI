import { Chat, Document, DocumentChunk, Message } from '../models/index.js';
import { aiClient } from './aiClient.js';
import { storage } from './storageService.js';

/**
 * Runs the AI pipeline for a document in the background.
 * Status transitions: uploaded -> processing -> ready | failed
 */
export async function processDocument(documentId, buffer) {
  const document = await Document.findById(documentId).select('+storageKey');
  if (!document) return;

  try {
    document.status = 'processing';
    document.errorMessage = '';
    await document.save();

    const fileBuffer = buffer ?? (await storage.read(document.storageKey));
    const result = await aiClient.processDocument({
      documentId: document._id,
      workspaceId: document.workspaceId,
      fileType: document.fileType,
      fileName: document.originalName,
      buffer: fileBuffer,
    });

    // The document may have been deleted while it was processing.
    const updated = await Document.findByIdAndUpdate(documentId, {
      status: 'ready',
      totalPages: result.totalPages ?? 0,
      totalChunks: result.totalChunks ?? 0,
      processedAt: new Date(),
      errorMessage: '',
    });
    if (!updated) await aiClient.deleteDocument(documentId).catch(() => {});
  } catch (err) {
    console.error(`[documents] processing failed for ${documentId}:`, err.message);
    await Document.findByIdAndUpdate(documentId, {
      status: 'failed',
      errorMessage: err.message || 'Processing failed',
    });
  }
}

/** Removes a document, its file, its chunks/vectors, and references from chats. */
export async function deleteDocumentCompletely(document) {
  // Ask the AI service to remove vectors; also delete directly as a safety net
  // (same collection) in case the AI service is down.
  await aiClient.deleteDocument(document._id).catch((err) => {
    console.warn(`[documents] AI service vector cleanup failed for ${document._id}: ${err.message}`);
  });
  await DocumentChunk.deleteMany({ documentId: document._id });
  await storage.remove(document.storageKey).catch((err) => {
    console.warn(`[documents] file cleanup failed for ${document._id}: ${err.message}`);
  });
  await Chat.updateMany({ documentIds: document._id }, { $pull: { documentIds: document._id } });
  await Document.deleteOne({ _id: document._id });
}

export async function deleteWorkspaceData(workspaceId) {
  const documents = await Document.find({ workspaceId }).select('+storageKey');
  for (const doc of documents) {
    await deleteDocumentCompletely(doc);
  }
  const chats = await Chat.find({ workspaceId }).select('_id');
  await Message.deleteMany({ chatId: { $in: chats.map((c) => c._id) } });
  await Chat.deleteMany({ workspaceId });
}

/** Documents left mid-pipeline by a crash/restart would otherwise spin forever. */
export async function failInterruptedDocuments() {
  const { modifiedCount } = await Document.updateMany(
    { status: { $in: ['uploaded', 'processing'] } },
    { status: 'failed', errorMessage: 'Processing was interrupted. Use "Retry processing" to try again.' },
  );
  if (modifiedCount) console.warn(`[documents] marked ${modifiedCount} interrupted document(s) as failed`);
}
