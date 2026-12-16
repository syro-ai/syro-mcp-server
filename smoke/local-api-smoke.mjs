import { randomUUID } from 'node:crypto';

const DEFAULT_BASE_URL = 'http://127.0.0.1:8888';
const DEFAULT_API_VERSION = 'v1';
const DEFAULT_PROFILE_ID = 'read_only_auditor';
const USER_AGENT = 'syro-mcp-local-api-smoke/0.1.0';

const SECRET_KEYS = new Set([
  'authorization',
  'x-syro-api-key',
  'api_key',
  'key',
  'secret',
  'token',
  'access_token',
  'refresh_token',
  'password',
  'signed_url',
  'provider_idempotency_key'
]);

function asBoolean(value, fallback = true) {
  if (value === undefined || value === null || value === '') return fallback;
  const normalized = String(value).trim().toLowerCase();
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
  return fallback;
}

function normalizeBaseUrl(value) {
  const raw = String(value || DEFAULT_BASE_URL).trim();
  const parsed = new URL(raw);
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('SYRO_API_BASE_URL must be http or https.');
  }
  if (parsed.protocol === 'http:' && !['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)) {
    throw new Error('HTTP smoke targets are allowed only for localhost.');
  }
  return parsed.toString().replace(/\/+$/, '');
}

function normalizeApiKey(value) {
  const apiKey = String(value || '').trim();
  if (!apiKey) throw new Error('SYRO_API_KEY is required for the MCP local API smoke test.');
  if (/[\r\n]/.test(apiKey)) throw new Error('SYRO_API_KEY cannot contain newline characters.');
  return apiKey;
}

export function smokeConfigFromEnv(env = process.env) {
  return {
    baseUrl: normalizeBaseUrl(env.SYRO_API_BASE_URL || DEFAULT_BASE_URL),
    apiVersion: String(env.SYRO_API_VERSION || DEFAULT_API_VERSION).trim() || DEFAULT_API_VERSION,
    apiKey: normalizeApiKey(env.SYRO_API_KEY),
    profileId: String(env.SYRO_MCP_SMOKE_PROFILE_ID || DEFAULT_PROFILE_ID).trim() || DEFAULT_PROFILE_ID,
    projectId: String(env.SYRO_MCP_SMOKE_PROJECT_ID || '').trim(),
    createRun: asBoolean(env.SYRO_MCP_SMOKE_CREATE_RUN, true),
    idempotencyPrefix: String(env.SYRO_MCP_SMOKE_IDEMPOTENCY_PREFIX || 'mcp-local-smoke').trim() || 'mcp-local-smoke',
    prompt: String(env.SYRO_MCP_SMOKE_PROMPT || 'MCP local API smoke test. Do not perform external writes.').slice(0, 1000)
  };
}

function redact(value) {
  if (value == null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.slice(0, 20).map(redact);
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (SECRET_KEYS.has(key.toLowerCase())) {
      out[key] = '[redacted]';
    } else if (item && typeof item === 'object') {
      out[key] = redact(item);
    } else {
      out[key] = item;
    }
  }
  return out;
}

function responseSummary(payload) {
  const value = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
  return redact({
    ok: value.ok,
    count: value.count,
    run_id: value.run_id || value.run?.id,
    session_id: value.session_id || value.session?.id,
    approval_count: Array.isArray(value.approvals) ? value.approvals.length : undefined,
    event_count: Array.isArray(value.events) ? value.events.length : value.count
  });
}

function idempotencyKey(config, label) {
  return `${config.idempotencyPrefix}:${label}:${randomUUID()}`;
}

async function apiRequest(config, fetchImpl, method, path, {
  body,
  query,
  idempotencyKey: requestIdempotencyKey
} = {}) {
  const url = new URL(`/api/${config.apiVersion}${path}`, `${config.baseUrl}/`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      url.searchParams.set(key, String(value));
    }
  }

  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'User-Agent': USER_AGENT,
    'Syro-Api-Version': config.apiVersion,
    'Syro-Execution-Mode': 'mcp',
    'X-Syro-Api-Key': config.apiKey
  };
  if (requestIdempotencyKey) headers['Idempotency-Key'] = requestIdempotencyKey;

  const response = await fetchImpl(url, {
    method,
    headers,
    body: method === 'POST' ? JSON.stringify(body || {}) : undefined
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const error = new Error(`Syro API smoke step failed: ${method} ${path} returned ${response.status}.`);
    error.status = response.status;
    error.payload = redact(payload);
    throw error;
  }

  return payload;
}

async function runStep(summary, name, operation) {
  const startedAt = Date.now();
  const payload = await operation();
  const step = {
    name,
    ok: true,
    duration_ms: Date.now() - startedAt,
    response: responseSummary(payload)
  };
  summary.steps.push(step);
  return payload;
}

function tenantContext(config) {
  return config.projectId ? { project_id: config.projectId } : {};
}

export async function runLocalApiSmoke({
  env = process.env,
  fetchImpl = globalThis.fetch
} = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('A fetch implementation is required for the MCP local API smoke test.');
  }
  const config = smokeConfigFromEnv(env);
  const summary = {
    ok: true,
    base_url: config.baseUrl,
    api_version: config.apiVersion,
    create_run: config.createRun,
    steps: []
  };

  await runStep(summary, 'capabilities.list', () => apiRequest(config, fetchImpl, 'GET', '/capabilities', {
    query: { projection: 'mcp' }
  }));
  await runStep(summary, 'capabilities.namespaces', () => apiRequest(config, fetchImpl, 'GET', '/capabilities/namespaces', {
    query: { projection: 'mcp' }
  }));

  if (config.createRun) {
    const session = await runStep(summary, 'agent.session.create', () => apiRequest(config, fetchImpl, 'POST', '/agent/sessions', {
      body: {
        title: 'MCP local smoke',
        active_agent: 'general',
        context: {
          tenant_context: tenantContext(config)
        }
      }
    }));
    const sessionId = session?.session?.id || session?.session_id;
    if (!sessionId) throw new Error('Session create response did not include a session id.');

    const runIdempotencyKey = idempotencyKey(config, 'run');
    const run = await runStep(summary, 'agent.run.start', () => apiRequest(config, fetchImpl, 'POST', '/agent/runs', {
      idempotencyKey: runIdempotencyKey,
      body: {
        session_id: sessionId,
        profile_id: config.profileId,
        idempotency_key: runIdempotencyKey,
        prompt: config.prompt,
        tenant_context: tenantContext(config),
        max_tool_calls: 1,
        max_wall_clock_ms: 60000
      }
    }));
    const runId = run?.run?.id || run?.run_id;
    if (!runId) throw new Error('Run create response did not include a run id.');

    await runStep(summary, 'agent.run.events', () => apiRequest(config, fetchImpl, 'GET', `/agent/runs/${encodeURIComponent(runId)}/events`, {
      query: { after_seq: 0, limit: 25 }
    }));
    await runStep(summary, 'agent.approvals.pending', () => apiRequest(config, fetchImpl, 'GET', '/agent/approvals', {
      query: { status: 'pending', limit: 25 }
    }));
  }

  return summary;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runLocalApiSmoke()
    .then((summary) => {
      process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
    })
    .catch((error) => {
      process.stderr.write(`${JSON.stringify(redact({
        ok: false,
        error: error.name || 'SmokeError',
        message: error.message,
        status: error.status || null,
        payload: error.payload || null
      }), null, 2)}\n`);
      process.exitCode = 1;
    });
}
