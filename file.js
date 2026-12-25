import { open } from 'node:fs/promises';
import { parseCompatiblePODS, MAX_BYTES } from './index.js';

export async function readPODSFile(path, options) {
  const handle = await open(path, 'r');
  try {
    if (!(await handle.stat()).isFile()) throw new Error('Expected a regular file');
    const data = Buffer.alloc(MAX_BYTES + 1);
    let used = 0;
    while (used < data.length) {
      const { bytesRead } = await handle.read(data, used, data.length - used);
      if (!bytesRead) break;
      used += bytesRead;
    }
    if (used > MAX_BYTES) throw new Error('File exceeds 4 MiB');
    const text = new TextDecoder('utf-8', { fatal: true }).decode(data.subarray(0, used));
    return parseCompatiblePODS(text, options);
  } finally {
    await handle.close();
  }
}
