export type JsonObject = Record<string, unknown>;

export type SyroApiClientConfig = {
  baseUrl: string;
  apiKey: string;
  apiVersion?: string;
  mcpProfile?: string;
  timeoutMs?: number;
  userAgent?: string;
  fetchImpl?: typeof fetch;
};

export type SyroApiRequestOptions = {
  query?: Record<string, string | number | boolean | null | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  idempotencyKey?: string;
};

const PUBLIC_API_BASE_URL = 'https://api.syro.ai';

export class SyroApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly payload: unknown;

  constructor(message: string, options: { status: number; code: string; payload: unknown }) {
    super(message);
    this.name = 'SyroApiError';
    this.status = options.status;
    this.code = options.code;
    this.payload = options.payload;
  }
}

const SECRET_KEYS = new Set([
  'authorization',
  'token',
  'access_token',
  'accesstoken',
  'refresh_token',
  'refreshtoken',
  'api_key',
  'apikey',
  'accesskey',
  'key_hash',
  'keyhash',
  'secret',
  'client_secret',
  'clientsecret',
  'password',
  'signed_url',
  'signedurl',
  'download_url',
  'downloadurl',
  'secret_ciphertext',
  'secretciphertext',
  'payload_ciphertext',
  'payloadciphertext',
  'provider_idempotency_key',
  'provideridempotencykey'
]);

function normalizeBaseUrl(value: string): string {
  const trimmed = String(value || '').trim();
  if (!trimmed) throw new Error('SYRO_API_BASE_URL is required.');
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    throw new Error('SYRO_API_BASE_URL must be HTTPS outside local development.');
  }
  return parsed.toString().replace(/\/+$/, '');
}

function normalizeApiKey(value: string): string {
  const trimmed = String(value || '').trim();
  if (!trimmed) throw new Error('SYRO_API_KEY is required.');
  if (/[\r\n]/.test(trimmed)) throw new Error('SYRO_API_KEY cannot contain newline characters.');
  return trimmed;
}

function boundedTimeout(value: number | undefined): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return 30000;
  return Math.min(Math.max(parsed, 1000), 120000);
}

function normalizeMcpProfile(value: string | undefined): string | null {
  const raw = String(value || '').trim().toLowerCase().replace(/\s+/g, '_');
  if (!raw) return null;
  const aliases: Record<string, string> = {
    readonly: 'read_only',
    'read-only': 'read_only',
    read: 'read_only',
    all: 'full',
    full_access: 'full',
    fullaccess: 'full'
  };
  const normalized = aliases[raw] || raw;
  return ['general', 'edit', 'marketing', 'processes', 'read_only', 'full'].includes(normalized)
    ? normalized
    : null;
}

function redactPayload(value: unknown): unknown {
  if (value == null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.slice(0, 20).map(redactPayload);

  const output: JsonObject = {};
  for (const [key, item] of Object.entries(value as JsonObject)) {
    const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (SECRET_KEYS.has(key.toLowerCase()) || SECRET_KEYS.has(normalizedKey) || /(?:token|secret|password|credential|authorization|signedurl|apikey|jwt|cookie|session)/i.test(normalizedKey)) {
      output[key] = '[redacted]';
    } else if (item && typeof item === 'object') {
      output[key] = redactPayload(item);
    } else {
      output[key] = item;
    }
  }
  return output;
}

function truncateText(value: string, maxLength = 1000): string {
  return value.length > maxLength ? `${value.slice(0, maxLength)}...[truncated]` : value;
}

const PROTECTED_HEADERS = new Set([
  'authorization',
  'content-type',
  'idempotency-key',
  'syro-api-version',
  'syro-execution-mode',
  'syro-mcp-profile',
  'x-syro-api-key'
]);

function safeCallerHeaders(headers: Record<string, string> | undefined): Record<string, string> {
  const output: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers || {})) {
    if (PROTECTED_HEADERS.has(key.toLowerCase())) continue;
    output[key] = value;
  }
  return output;
}

function appendQuery(url: URL, query: SyroApiRequestOptions['query']): void {
  if (!query) return;
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    url.searchParams.set(key, String(value));
  }
}

export class SyroApiClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly mcpProfile: string | null;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly userAgent: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: SyroApiClientConfig) {
    this.baseUrl = normalizeBaseUrl(config.baseUrl);
    this.apiKey = normalizeApiKey(config.apiKey);
    this.apiVersion = String(config.apiVersion || 'v1').trim() || 'v1';
    this.mcpProfile = normalizeMcpProfile(config.mcpProfile);
    this.timeoutMs = boundedTimeout(config.timeoutMs);
    this.userAgent = String(config.userAgent || 'syro-mcp-server/0.1.0').slice(0, 160);
    this.fetchImpl = config.fetchImpl || fetch;
  }

  async get<T = unknown>(path: string, options: SyroApiRequestOptions = {}): Promise<T> {
    return this.request<T>('GET', path, options);
  }

  async post<T = unknown>(path: string, options: SyroApiRequestOptions = {}): Promise<T> {
    return this.request<T>('POST', path, options);
  }

  async patch<T = unknown>(path: string, options: SyroApiRequestOptions = {}): Promise<T> {
    return this.request<T>('PATCH', path, options);
  }

  async delete<T = unknown>(path: string, options: SyroApiRequestOptions = {}): Promise<T> {
    return this.request<T>('DELETE', path, options);
  }

  async request<T = unknown>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, options: SyroApiRequestOptions = {}): Promise<T> {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`/api/${this.apiVersion}${normalizedPath}`, `${this.baseUrl}/`);
    appendQuery(url, options.query);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const headers: Record<string, string> = {
        ...safeCallerHeaders(options.headers),
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': this.userAgent,
        'Syro-Api-Version': this.apiVersion,
        'Syro-Execution-Mode': 'mcp',
        'X-Syro-Api-Key': this.apiKey,
        ...(this.mcpProfile ? { 'Syro-MCP-Profile': this.mcpProfile } : {})
      };
      if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;

      const response = await this.fetchImpl(url, {
        method,
        headers,
        signal: controller.signal,
        body: method === 'GET' ? undefined : JSON.stringify(options.body ?? {})
      });
      const text = await response.text();
      let payload: unknown = null;
      if (text) {
        try {
          payload = JSON.parse(text);
        } catch (_) {
          throw new SyroApiError(`Syro API returned a non-JSON response with ${response.status}.`, {
            status: response.status,
            code: 'invalid_json_response',
            payload: {
              ok: false,
              error: 'invalid_json_response',
              status: response.status,
              raw_text_truncated: truncateText(text)
            }
          });
        }
      }

      if (!response.ok) {
        const safePayload = redactPayload(payload);
        const code = typeof (safePayload as JsonObject | null)?.error === 'string'
          ? String((safePayload as JsonObject).error)
          : `http_${response.status}`;
        throw new SyroApiError(`Syro API request failed with ${response.status}.`, {
          status: response.status,
          code,
          payload: safePayload
        });
      }

      return payload as T;
    } finally {
      clearTimeout(timeout);
    }
  }
}

export function createSyroApiClientFromEnv(env: NodeJS.ProcessEnv = process.env): SyroApiClient {
  return new SyroApiClient({
    baseUrl: env.SYRO_API_BASE_URL || PUBLIC_API_BASE_URL,
    apiKey: env.SYRO_API_KEY || '',
    apiVersion: env.SYRO_API_VERSION || 'v1',
    mcpProfile: env.SYRO_MCP_PROFILE,
    timeoutMs: env.SYRO_API_TIMEOUT_MS ? Number(env.SYRO_API_TIMEOUT_MS) : undefined
  });
}
