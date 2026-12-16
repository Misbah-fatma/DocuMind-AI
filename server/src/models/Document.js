import mongoose from 'mongoose';

export const DOCUMENT_STATUSES = ['uploaded', 'processing', 'ready', 'failed'];

const documentSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    originalName: { type: String, required: true },
    fileUrl: { type: String, required: true },
    // Internal storage key (local filename or Cloudinary public_id). Never sent to clients.
    storageKey: { type: String, required: true },
    fileType: { type: String, enum: ['pdf', 'docx', 'txt'], required: true },
    mimeType: { type: String },
    fileSize: { type: Number, required: true },
    status: { type: String, enum: DOCUMENT_STATUSES, default: 'uploaded' },
    totalPages: { type: Number, default: 0 },
    totalChunks: { type: Number, default: 0 },
    errorMessage: { type: String, default: '' },
    processedAt: { type: Date },
  },
  { timestamps: true },
);

documentSchema.index({ workspaceId: 1, createdAt: -1 });

documentSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.storageKey;
    delete ret.__v;
    // Clients fetch files through the authenticated /file endpoint, not the raw storage URL.
    ret.fileUrl = `/api/documents/${ret._id}/file`;
    return ret;
  },
});

export const Document = mongoose.model('Document', documentSchema);
