import { createHash, createVerify } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const INTEGRITY_MANIFEST_PATH = 'integrity/syro-mcp-server-integrity.json';
export const DETACHED_SIGNATURE_PATH = 'integrity/syro-mcp-server-integrity.json.sig';
export const PUBLIC_KEY_ENV = 'SYRO_MCP_INTEGRITY_PUBLIC_KEY';
export const REQUIRE_SIGNATURE_ENV = 'SYRO_MCP_INTEGRITY_REQUIRE_SIGNATURE';
export const INTEGRITY_SCHEMA = 'syro-mcp-package-integrity.v1';

const INCLUDED_PACKAGE_PATHS = Object.freeze([
  'README.md',
  'examples',
  'package.json',
  'scripts',
  'smoke',
  'src',
  'tsconfig.json'
]);

function toPosixPath(path) {
  return path.split(sep).join('/');
}

function resolveInsidePackage(root, relativePath) {
  const absolute = resolve(root, relativePath);
  if (absolute !== root && !absolute.startsWith(`${root}${sep}`)) {
    throw new Error(`Refusing to read path outside package root: ${relativePath}`);
  }
  return absolute;
}

async function listFiles(root, relativePath) {
  const absolute = resolveInsidePackage(root, relativePath);
  const entries = await readdir(absolute, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const childRelativePath = toPosixPath(relative(root, join(absolute, entry.name)));
    if (entry.isDirectory()) {
      files.push(...await listFiles(root, childRelativePath));
    } else if (entry.isFile()) {
      files.push(childRelativePath);
    }
  }
  return files;
}

async function collectPackageFiles(root) {
  const files = [];
  for (const path of INCLUDED_PACKAGE_PATHS) {
    const absolute = resolveInsidePackage(root, path);
    const entry = await stat(absolute).catch(() => null);
    if (!entry) throw new Error(`Integrity input is missing: ${path}`);
    if (entry.isDirectory()) {
      files.push(...await listFiles(root, path));
    } else if (entry.isFile()) {
      files.push(path);
    }
  }
  return [...new Set(files)].sort((a, b) => a.localeCompare(b));
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function canonicalTreeInput(files) {
  return files.map((file) => `${file.sha256}  ${file.path}\n`).join('');
}

export async function buildPackageIntegrityManifest(root = PACKAGE_ROOT) {
  const packageJson = JSON.parse(await readFile(resolveInsidePackage(root, 'package.json'), 'utf8'));
  const filePaths = await collectPackageFiles(root);
  const files = [];
  for (const path of filePaths) {
    const bytes = await readFile(resolveInsidePackage(root, path));
    files.push({
      path,
      bytes: bytes.length,
      sha256: sha256(bytes)
    });
  }

  return {
    schema: INTEGRITY_SCHEMA,
    package: {
      name: packageJson.name,
      version: packageJson.version
    },
    hashAlgorithm: 'sha256',
    signature: {
      algorithm: 'sha256-detached-signature',
      detachedSignatureFile: DETACHED_SIGNATURE_PATH,
      publicKeyEnv: PUBLIC_KEY_ENV,
      requireSignatureEnv: REQUIRE_SIGNATURE_ENV,
      requiredForPublicRelease: true
    },
    files,
    treeHash: sha256(Buffer.from(canonicalTreeInput(files), 'utf8'))
  };
}

export function serializeIntegrityManifest(manifest) {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function shouldRequireSignature(env = process.env) {
  const raw = String(env[REQUIRE_SIGNATURE_ENV] || '').trim().toLowerCase();
  return ['1', 'true', 'yes', 'on', 'required'].includes(raw);
}

export async function verifyPackageIntegrityManifest({
  root = PACKAGE_ROOT,
  env = process.env,
  requireSignature = shouldRequireSignature(env),
  publicKeyPem = env[PUBLIC_KEY_ENV]
} = {}) {
  const expected = await buildPackageIntegrityManifest(root);
  const manifestPath = resolveInsidePackage(root, INTEGRITY_MANIFEST_PATH);
  const manifestText = await readFile(manifestPath, 'utf8');
  const expectedText = serializeIntegrityManifest(expected);

  const failures = [];
  if (manifestText !== expectedText) {
    failures.push('Integrity manifest is out of date. Run `npm run integrity:write` from mcp/syro-mcp-server.');
  }

  const signature = {
    required: Boolean(requireSignature),
    checked: false,
    valid: null
  };

  if (requireSignature) {
    if (!publicKeyPem) {
      failures.push(`${PUBLIC_KEY_ENV} is required when ${REQUIRE_SIGNATURE_ENV}=true.`);
    } else {
      try {
        const signatureText = await readFile(resolveInsidePackage(root, DETACHED_SIGNATURE_PATH), 'utf8');
        const verifier = createVerify('sha256');
        verifier.update(manifestText);
        verifier.end();
        signature.checked = true;
        signature.valid = verifier.verify(publicKeyPem, Buffer.from(signatureText.trim(), 'base64'));
        if (!signature.valid) failures.push('Detached integrity manifest signature is invalid.');
      } catch (error) {
        failures.push(error instanceof Error ? error.message : 'Detached integrity manifest signature could not be verified.');
      }
    }
  }

  if (failures.length > 0) {
    const error = new Error(failures.join(' '));
    error.failures = failures;
    throw error;
  }

  return {
    manifest: expected,
    signature
  };
}
