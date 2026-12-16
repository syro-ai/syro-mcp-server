import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import {
  INTEGRITY_MANIFEST_PATH,
  PACKAGE_ROOT,
  buildPackageIntegrityManifest,
  serializeIntegrityManifest
} from './integrity-common.mjs';

const manifest = await buildPackageIntegrityManifest(PACKAGE_ROOT);
const manifestPath = join(PACKAGE_ROOT, INTEGRITY_MANIFEST_PATH);

await mkdir(dirname(manifestPath), { recursive: true });
await writeFile(manifestPath, serializeIntegrityManifest(manifest));

process.stdout.write(`${JSON.stringify({
  ok: true,
  manifest: INTEGRITY_MANIFEST_PATH,
  file_count: manifest.files.length,
  tree_hash: manifest.treeHash
}, null, 2)}\n`);
