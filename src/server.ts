// Syro local MCP server (stdio). Lane D, 11-09: the same tools as the hosted MCP, generated from the Syro type
// definitions on the server. This process holds no tool list and no business logic: every JSON-RPC message from the
// MCP client is forwarded unchanged to the Syro API's MCP endpoint (POST /api/v1/agent/types/mcp) with the person's
// own API key, and the answer is written back. tools/call arguments therefore reach the server exactly as the client
// sent them (no re-projection, so no lost "arguments" envelope).
//
//   SYRO_API_BASE_URL  https://api.syro.ai (default); http only for localhost / 127.0.0.1
//   SYRO_API_KEY       the person's Syro API key (Read only, or Read and change: saved as Branches, you commit)
//   SYRO_BRANCH        optional default Branch for changes ("main" = your own Changes on top of Main); a tool call's
//                      own `branch` argument wins
//   SYRO_SPACE_ID      optional; an API key already works in one business
//   SYRO_ACCESS_TOKEN  development only, instead of SYRO_API_KEY: a person's own session token
//
// Run: node dist/server.js (after npm run build), or directly with Node >= 22.18: node src/server.ts
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

type Json = Record<string, unknown>;
type Env = Record<string, string | undefined>;

const PUBLIC_API_BASE_URL = 'https://api.syro.ai';
const MCP_PATH = '/api/v1/agent/types/mcp';
const TIMEOUT_MS = 180000;

export function serverConfig(env: Env = process.env) {
  const raw = String(env.SYRO_API_BASE_URL || PUBLIC_API_BASE_URL).trim();
  const base = new URL(raw);
  if (base.protocol !== 'https:' && base.hostname !== 'localhost' && base.hostname !== '127.0.0.1') {
    throw new Error('SYRO_API_BASE_URL must be HTTPS outside local development.');
  }
  const apiKey = String(env.SYRO_API_KEY || '').trim();
  const sessionToken = String(env.SYRO_ACCESS_TOKEN || '').trim();
  if (!apiKey && !sessionToken) throw new Error('SYRO_API_KEY is required.');
  if (/[\r\n]/.test(apiKey + sessionToken)) throw new Error('SYRO_API_KEY cannot contain newline characters.');
  const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'syro-mcp-server/1' };
  if (apiKey) headers['x-syro-api-key'] = apiKey;
  else {
    headers.authorization = `Bearer ${sessionToken}`;
    // A person's session is a first-party caller of its own origin; an API key never sends a browser Origin
    // (the API refuses keys from browser origins).
    headers.origin = base.origin;
  }
  if (env.SYRO_SPACE_ID) headers['x-syro-space-id'] = String(env.SYRO_SPACE_ID).trim();
  const url = new URL(MCP_PATH, base);
  // Test only: the private dev stack honours this; production ignores it.
  if (env.SYRO_KERNEL_SABOTAGE === '1') url.searchParams.set('kernel_sabotage', '1');
  const branch = String(env.SYRO_BRANCH || '').trim() || null;
  return { url: url.href, headers, branch };
}

function rpcError(id: unknown, code: number, message: string, data?: Json) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data ? { data } : {}) } };
}

// The connect-time default Branch: added to a tools/call only when the call names none.
export function withDefaultBranch(msg: Json, branch: string | null): Json {
  if (!branch || msg.method !== 'tools/call' || !msg.params || typeof msg.params !== 'object') return msg;
  const params = msg.params as Json;
  const args = params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments) ? (params.arguments as Json) : {};
  if (args.branch != null) return msg;
  return { ...msg, params: { ...params, arguments: { ...args, branch } } };
}

function initializeFallback(msg: Json): Json {
  const params = msg.params && typeof msg.params === 'object' ? (msg.params as Json) : {};
  const requested = typeof params.protocolVersion === 'string' && params.protocolVersion.trim() ? params.protocolVersion.trim() : '2025-03-26';
  return {
    jsonrpc: '2.0',
    id: msg.id ?? null,
    result: {
      protocolVersion: requested,
      capabilities: { tools: {} },
      serverInfo: { name: 'syro-mcp-server', version: '0.1.0' },
      instructions: 'Syro local stdio MCP proxy. Supply a valid SYRO_API_KEY (Settings -> API) to list and call live workspace tools, or connect via hosted OAuth 2.1 at https://api.syro.ai/api/v1/mcp.'
    }
  };
}

export async function forward(msg: Json, config: ReturnType<typeof serverConfig>, fetchImpl: typeof fetch = fetch): Promise<Json | null> {
  const r = await fetchImpl(config.url, { method: 'POST', headers: config.headers, body: JSON.stringify(withDefaultBranch(msg, config.branch)),
    redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (r.status === 202) return null;
  const text = await r.text();
  let body: Json | null = null;
  try { body = text ? (JSON.parse(text) as Json) : null; } catch (_) { body = null; }
  if (body && body.jsonrpc === '2.0') return body;
  // Allow MCP handshake introspection (e.g. Glama Docker build checks with dummy SYRO_API_KEY)
  // while keeping tools/list and tools/call failing loudly with upstream HTTP 401.
  if (r.status === 401 && msg.method === 'initialize' && msg.id !== undefined) return initializeFallback(msg);
  // The API refused before the MCP layer (bad key, plan, rate limit): pass its code and message through.
  const code = body && typeof body.code === 'string' ? body.code : body && typeof body.error === 'string' ? body.error : `http_${r.status}`;
  const message = body && typeof body.message === 'string' ? body.message : `Syro API answered HTTP ${r.status}.`;
  const retryAfter = Number(r.headers.get('retry-after')) || null;
  return rpcError(msg.id, -32000, message, { code, status: r.status, ...(retryAfter ? { retry_after_s: retryAfter } : {}) });
}

export function main(env: Env = process.env) {
  let config: ReturnType<typeof serverConfig>;
  try { config = serverConfig(env); } catch (err) {
    process.stderr.write(`[syro-mcp-server] ${(err as Error).message}\n`);
    process.exit(1);
  }
  const write = (v: unknown) => process.stdout.write(JSON.stringify(v) + '\n');
  const inFlight = new Set<Promise<void>>();
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', (line) => {
    if (!line.trim()) return;
    let msg: Json;
    try { msg = JSON.parse(line) as Json; } catch (_) { write(rpcError(null, -32700, 'Parse error')); return; }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) { write(rpcError(null, -32600, 'Invalid Request')); return; }
    const isNotification = !Object.prototype.hasOwnProperty.call(msg, 'id');
    const p = forward(msg, config)
      .then((res) => { if (res && !isNotification) write(res); })
      .catch((err) => { if (!isNotification) write(rpcError(msg.id, -32000, `Syro API is not reachable: ${(err as Error).message}`, { code: 'syro_api_unreachable' })); })
      .finally(() => { inFlight.delete(p); });
    inFlight.add(p);
  });
  rl.on('close', () => { Promise.allSettled([...inFlight]).then(() => process.exit(0)); });
}

const isDirectExecution = process.argv[1] ? fileURLToPath(import.meta.url) === process.argv[1] : false;
if (isDirectExecution) main();
