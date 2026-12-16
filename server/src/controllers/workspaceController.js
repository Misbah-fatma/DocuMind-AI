import { Chat, Document, Message, User, Workspace } from '../models/index.js';
import { requireWorkspaceMember } from '../services/accessService.js';
import { deleteWorkspaceData } from '../services/documentService.js';
import { ApiError } from '../utils/ApiError.js';

const withRole = (workspace, userId) => {
  const json = workspace.toJSON();
  json.role = workspace.members.find((m) => m.userId.equals(userId))?.role;
  json.memberCount = workspace.members.length;
  return json;
};

export async function createWorkspace(req, res) {
  const workspace = await Workspace.create({
    name: req.validated.body.name,
    ownerId: req.user._id,
    members: [{ userId: req.user._id, role: 'owner' }],
  });
  res.status(201).json({ workspace: withRole(workspace, req.user._id) });
}

export async function listWorkspaces(req, res) {
  const workspaces = await Workspace.find({ 'members.userId': req.user._id }).sort({ createdAt: 1 });
  res.json({ workspaces: workspaces.map((w) => withRole(w, req.user._id)) });
}

export async function getWorkspace(req, res) {
  const { workspace } = await requireWorkspaceMember(req.validated.params.id, req.user._id);
  await workspace.populate('members.userId', 'name email avatar');

  const json = withRole(workspace, req.user._id);
  json.role = workspace.members.find((m) => m.userId._id.equals(req.user._id))?.role;
  json.members = workspace.members.map((m) => ({ user: m.userId, role: m.role }));
  res.json({ workspace: json });
}

export async function updateWorkspace(req, res) {
  const { workspace } = await requireWorkspaceMember(req.validated.params.id, req.user._id, ['owner', 'admin']);
  workspace.name = req.validated.body.name;
  await workspace.save();
  res.json({ workspace: withRole(workspace, req.user._id) });
}

export async function deleteWorkspace(req, res) {
  const { workspace } = await requireWorkspaceMember(req.validated.params.id, req.user._id, ['owner']);

  const count = await Workspace.countDocuments({ 'members.userId': req.user._id });
  if (count <= 1) throw ApiError.badRequest('You must keep at least one workspace');

  await deleteWorkspaceData(workspace._id);
  await workspace.deleteOne();
  res.json({ message: 'Workspace deleted' });
}

export async function getWorkspaceStats(req, res) {
  const { workspace } = await requireWorkspaceMember(req.validated.params.id, req.user._id);

  const [byStatus, pages, chats] = await Promise.all([
    Document.aggregate([{ $match: { workspaceId: workspace._id } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Document.aggregate([
      { $match: { workspaceId: workspace._id, status: 'ready' } },
      { $group: { _id: null, pages: { $sum: '$totalPages' }, chunks: { $sum: '$totalChunks' }, bytes: { $sum: '$fileSize' } } },
    ]),
    Chat.find({ workspaceId: workspace._id, userId: req.user._id }).select('_id'),
  ]);

  const statusCounts = Object.fromEntries(byStatus.map((s) => [s._id, s.count]));
  const questions = await Message.countDocuments({ chatId: { $in: chats.map((c) => c._id) }, role: 'user' });

  res.json({
    stats: {
      documents: Object.values(statusCounts).reduce((a, b) => a + b, 0),
      readyDocuments: statusCounts.ready ?? 0,
      processingDocuments: (statusCounts.processing ?? 0) + (statusCounts.uploaded ?? 0),
      failedDocuments: statusCounts.failed ?? 0,
      totalPages: pages[0]?.pages ?? 0,
      totalChunks: pages[0]?.chunks ?? 0,
      storageBytes: pages[0]?.bytes ?? 0,
      chats: chats.length,
      questions,
    },
  });
}

export async function addMember(req, res) {
  const { workspace, role: actorRole } = await requireWorkspaceMember(req.validated.params.id, req.user._id, [
    'owner',
    'admin',
  ]);
  const { email, role } = req.validated.body;

  if (role === 'admin' && actorRole !== 'owner') throw ApiError.forbidden('Only the owner can add admins');

  const user = await User.findOne({ email });
  if (!user) throw ApiError.notFound('No user with that email. Ask them to create an account first.');
  if (workspace.members.some((m) => m.userId.equals(user._id))) {
    throw ApiError.conflict('This user is already a member');
  }

  workspace.members.push({ userId: user._id, role });
  await workspace.save();
  res.status(201).json({ member: { user, role } });
}

export async function updateMember(req, res) {
  const { workspace } = await requireWorkspaceMember(req.validated.params.id, req.user._id, ['owner']);
  const member = workspace.members.find((m) => m.userId.equals(req.validated.params.userId));
  if (!member) throw ApiError.notFound('Member not found');
  if (member.role === 'owner') throw ApiError.badRequest("The owner's role cannot be changed");

  member.role = req.validated.body.role;
  await workspace.save();
  res.json({ member: { userId: member.userId, role: member.role } });
}

export async function removeMember(req, res) {
  const { workspace, role: actorRole } = await requireWorkspaceMember(req.validated.params.id, req.user._id);
  const targetId = req.validated.params.userId;
  const target = workspace.members.find((m) => m.userId.equals(targetId));
  if (!target) throw ApiError.notFound('Member not found');

  const isSelf = req.user._id.equals(targetId);
  if (target.role === 'owner') throw ApiError.badRequest('The owner cannot be removed from the workspace');
  if (!isSelf) {
    if (actorRole === 'member') throw ApiError.forbidden();
    if (actorRole === 'admin' && target.role !== 'member') throw ApiError.forbidden('Admins can only remove members');
  }

  workspace.members = workspace.members.filter((m) => !m.userId.equals(targetId));
  await workspace.save();
  res.json({ message: isSelf ? 'You left the workspace' : 'Member removed' });
}
