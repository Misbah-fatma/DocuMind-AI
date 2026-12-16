import mongoose from 'mongoose';

const chatSchema = new mongoose.Schema(
  {
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Empty array = search every ready document in the workspace.
    documentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
    title: { type: String, default: 'New chat', trim: true, maxlength: 120 },
    lastMessageAt: { type: Date },
  },
  { timestamps: true },
);

chatSchema.index({ workspaceId: 1, userId: 1, updatedAt: -1 });

chatSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.__v;
    return ret;
  },
});

export const Chat = mongoose.model('Chat', chatSchema);
