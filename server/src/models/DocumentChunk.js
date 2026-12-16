import mongoose from 'mongoose';

// Chunks are written by the Python AI service (collection: "documentchunks").
// The Node API only reads counts and performs cleanup.
const documentChunkSchema = new mongoose.Schema(
  {
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document', required: true },
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
    chunkIndex: { type: Number, required: true },
    pageNumber: { type: Number, required: true },
    content: { type: String, required: true },
    embedding: { type: [Number], select: false },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: 'documentchunks' },
);

documentChunkSchema.index({ documentId: 1, chunkIndex: 1 });
documentChunkSchema.index({ workspaceId: 1 });

export const DocumentChunk = mongoose.model('DocumentChunk', documentChunkSchema);
