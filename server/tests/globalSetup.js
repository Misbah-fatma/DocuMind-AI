import fs from 'node:fs/promises';
import path from 'node:path';

export async function teardown() {
  await fs.rm(path.resolve('.test-uploads'), { recursive: true, force: true });
}
