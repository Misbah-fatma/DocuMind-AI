import bcrypt from 'bcryptjs';
import { User, Workspace } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { clearAuthCookie, setAuthCookie } from '../utils/authCookie.js';

const BCRYPT_ROUNDS = 12;

export async function register(req, res) {
  const { name, email, password } = req.validated.body;

  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS) });
  await Workspace.create({
    name: `${name.split(' ')[0]}'s Workspace`,
    ownerId: user._id,
    members: [{ userId: user._id, role: 'owner' }],
  });

  setAuthCookie(res, user);
  res.status(201).json({ user });
}

export async function login(req, res) {
  const { email, password } = req.validated.body;
  const user = await User.findOne({ email }).select('+passwordHash +tokenVersion');

  // Same message for unknown email and wrong password to prevent account enumeration.
  const valid = user && (await bcrypt.compare(password, user.passwordHash));
  if (!valid) throw ApiError.unauthorized('Invalid email or password');

  setAuthCookie(res, user);
  res.json({ user });
}

export function logout(_req, res) {
  clearAuthCookie(res);
  res.json({ message: 'Logged out' });
}

export function me(req, res) {
  res.json({ user: req.user });
}

export async function updateProfile(req, res) {
  Object.assign(req.user, req.validated.body);
  await req.user.save();
  res.json({ user: req.user });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.validated.body;
  const user = await User.findById(req.user._id).select('+passwordHash +tokenVersion');

  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw ApiError.badRequest('Current password is incorrect');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1; // signs out other sessions
  await user.save();

  setAuthCookie(res, user);
  res.json({ message: 'Password updated' });
}
