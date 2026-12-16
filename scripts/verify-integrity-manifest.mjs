import {
  INTEGRITY_MANIFEST_PATH,
  PACKAGE_ROOT,
  verifyPackageIntegrityManifest
} from './integrity-common.mjs';

try {
  const requireSignature = process.argv.includes('--require-signature')
    || process.argv.includes('--release');
  const result = await verifyPackageIntegrityManifest({
    root: PACKAGE_ROOT,
    ...(requireSignature ? { requireSignature: true } : {})
  });
  process.stdout.write(`${JSON.stringify({
    ok: true,
    manifest: INTEGRITY_MANIFEST_PATH,
    file_count: result.manifest.files.length,
    tree_hash: result.manifest.treeHash,
    signature_required: result.signature.required,
    signature_checked: result.signature.checked
  }, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${JSON.stringify({
    ok: false,
    error: error instanceof Error ? error.name : 'IntegrityVerificationError',
    message: error instanceof Error ? error.message : 'MCP package integrity verification failed.'
  }, null, 2)}\n`);
  process.exitCode = 1;
}
