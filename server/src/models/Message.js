import mongoose from 'mongoose';

const sourceSchema = new mongoose.Schema(
  {
    sourceId: { type: String }, // "S1", "S2"… — matches inline markers in the answer
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    documentTitle: { type: String },
    pageNumber: { type: Number },
    chunkId: { type: mongoose.Schema.Types.ObjectId },
    excerpt: { type: String },
    score: { type: Number },
  },
  { _id: false },
);

const messageSchema = new mongoose.Schema(
  {
    chatId: { type: mongoose.Schema.Types.ObjectId, ref: 'Chat', required: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    sources: { type: [sourceSchema], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

messageSchema.index({ chatId: 1, createdAt: 1 });

messageSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

export const Message = mongoose.model('Message', messageSchema);
