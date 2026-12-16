import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config/env.js';

/**
 * Storage abstraction. `local` writes to UPLOAD_DIR; `cloudinary` stores files as raw assets.
 * Both return { storageKey, fileUrl }. Clients never receive these values directly.
 */

const localDriver = {
  async save(buffer, originalName) {
    await fs.mkdir(config.uploadDir, { recursive: true });
    const storageKey = `${randomUUID()}${path.extname(originalName).toLowerCase()}`;
    await fs.writeFile(path.join(config.uploadDir, storageKey), buffer);
    return { storageKey, fileUrl: `local://${storageKey}` };
  },
  async read(storageKey) {
    return fs.readFile(this.resolvePath(storageKey));
  },
  async remove(storageKey) {
    await fs.rm(this.resolvePath(storageKey), { force: true });
  },
  resolvePath(storageKey) {
    // basename() guards against path traversal even though keys are server-generated.
    return path.join(config.uploadDir, path.basename(storageKey));
  },
};

let cloudinaryClient;
async function getCloudinary() {
  if (!cloudinaryClient) {
    const { v2 } = await import('cloudinary');
    v2.config({
      cloud_name: config.cloudinary.cloudName,
      api_key: config.cloudinary.apiKey,
      api_secret: config.cloudinary.apiSecret,
      secure: true,
    });
    cloudinaryClient = v2;
  }
  return cloudinaryClient;
}

const cloudinaryDriver = {
  async save(buffer, originalName) {
    const cloudinary = await getCloudinary();
    const publicId = `documind/${randomUUID()}${path.extname(originalName).toLowerCase()}`;
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream({ resource_type: 'raw', public_id: publicId, type: 'authenticated' }, (err, res) =>
          err ? reject(err) : resolve(res),
        )
        .end(buffer);
    });
    return { storageKey: result.public_id, fileUrl: result.secure_url };
  },
  async read(storageKey) {
    const cloudinary = await getCloudinary();
    const url = cloudinary.utils.private_download_url(storageKey, '', {
      resource_type: 'raw',
      type: 'authenticated',
      expires_at: Math.floor(Date.now() / 1000) + 300,
    });
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to download file from storage (${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  },
  async remove(storageKey) {
    const cloudinary = await getCloudinary();
    await cloudinary.uploader.destroy(storageKey, { resource_type: 'raw', type: 'authenticated' });
  },
};

export const storage = config.storageDriver === 'cloudinary' ? cloudinaryDriver : localDriver;
export const isLocalStorage = storage === localDriver;
