import type { PODSDocument, ReadOptions } from './index.js';
export function readPODSFile(path: string | URL, options?: ReadOptions): Promise<PODSDocument>;
