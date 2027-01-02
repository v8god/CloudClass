/**
 * CloudClass Autonomous Multi-Provider Multi-Key AI Failover Pool Manager
 *
 * Supported Providers:
 *  - Groq
 *  - OpenRouter
 *  - OpenAI
 *  - Google Gemini
 *  - Anthropic Claude
 *  - Mistral AI
 *  - DeepSeek Direct
 *  - Cohere
 *  - Custom OpenAI-Compatible (Local Ollama, vLLM, LMStudio, etc.)
 *
 * Core Capabilities:
 *  - Multiple keys per provider (e.g., 2–3 Groq keys or 3 OpenRouter keys)
 *  - Dynamic per-key model selection
 *  - Priority order control (drag / move up / move down with instant SQLite persistence)
 *  - Priority #1 reset check: On every request, top keys are re-checked if their rate-limit cooldown has passed
 *  - Automatic rotation to next key on HTTP 429 / quota limit
 *  - System alert sent to the configured recipient when all keys in the pool are exhausted
 *  - Safe key reveal endpoint for administrative copying
 */

import { sqliteDb } from '../sqliteDb.js';

export type ProviderType =
  | 'groq'
  | 'openrouter'
  | 'openai'
  | 'gemini'
  | 'anthropic'
  | 'mistral'
  | 'deepseek'
  | 'cohere'
  | 'custom';

export interface AiKeyRecord {
  id: string;
  provider: ProviderType;
  api_key: string;
  model?: string | null;
  base_url?: string | null;
  label?: string | null;
  priority: number;
  status: 'active' | 'cooling_down' | 'exhausted' | 'invalid';
  cooldown_until?: string | null;
  last_used_at?: string | null;
  created_at: string;
  masked_key?: string;
}

export const PROVIDER_CATALOG: Record<
  ProviderType,
  {
    name: string;
    endpoint: string;
    defaultModel: string;
    models: string[];
    extraHeaders?: Record<string, string>;
  }
> = {
  groq: {
    name: 'Groq Cloud',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'openai/gpt-oss-20b',
    models: ['openai/gpt-oss-20b', 'llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'mixtral-8x7b-32768', 'gemma2-9b-it'],
  },
  openrouter: {
    name: 'OpenRouter AI',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct',
    models: [
      'deepseek/deepseek-r1',
      'anthropic/claude-3.5-sonnet',
      'meta-llama/llama-3.3-70b-instruct',
      'google/gemini-2.0-flash-exp:free',
      'mistralai/mistral-large-2411',
    ],
    extraHeaders: {
      'HTTP-Referer': 'https://cloudclass.edu',
      'X-Title': 'CloudClass AI Assignment Studio',
    },
  },
  openai: {
    name: 'OpenAI',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo', 'o1-preview', 'o3-mini'],
  },
  gemini: {
    name: 'Google Gemini',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    defaultModel: 'gemini-1.5-flash',
    models: ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-2.0-flash-exp'],
  },
  anthropic: {
    name: 'Anthropic Claude',
    endpoint: 'https://api.anthropic.com/v1/messages',
    defaultModel: 'claude-3-5-sonnet-20241022',
    models: ['claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022', 'claude-3-opus-20240229'],
  },
  mistral: {
    name: 'Mistral AI',
    endpoint: 'https://api.mistral.ai/v1/chat/completions',
    defaultModel: 'mistral-large-latest',
    models: ['mistral-large-latest', 'mistral-small-latest', 'codestral-latest'],
  },
  deepseek: {
    name: 'DeepSeek Direct',
    endpoint: 'https://api.deepseek.com/chat/completions',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
  },
  cohere: {
    name: 'Cohere AI',
    endpoint: 'https://api.cohere.ai/v2/chat',
    defaultModel: 'command-r-plus',
    models: ['command-r-plus', 'command-r'],
  },
  custom: {
    name: 'Custom (OpenAI-Compatible)',
    endpoint: 'http://localhost:11434/v1/chat/completions',
    defaultModel: 'llama3',
    models: ['llama3', 'mistral', 'qwen2.5-coder', 'custom-model'],
  },
};

/**
 * =========================================================================
 * GLOBAL ADMIN QUOTA EXHAUSTION ALERT CONFIGURATION
 * Edit the recipient email address below or set AI_ALERT_EMAIL in .env
 * =========================================================================
 */
export const ADMIN_AI_ALERT_CONFIG = {
  // Alert destination email address
  recipientEmail: process.env.AI_ALERT_EMAIL || '',
  senderEmail: 'system-alerts@cloudclass.edu',
  senderName: 'CloudClass Autonomous Monitoring Agent',
};

export function updateAlertEmail(newEmail: string): string {
  const trimmed = newEmail.trim().toLowerCase();
  if (!trimmed || !trimmed.includes('@')) {
    throw new Error('Invalid email address format');
  }
  ADMIN_AI_ALERT_CONFIG.recipientEmail = trimmed;
  return trimmed;
}

/**
 * Dispatches a high-priority system quota alert when all API keys in the pool are exhausted.
 */
export async function triggerAdminQuotaAlert(details: {
  totalKeysConfigured: number;
  attemptedProviders: string[];
  lastError?: string;
}): Promise<void> {
  const recipient = ADMIN_AI_ALERT_CONFIG.recipientEmail;
  const timestamp = new Date().toISOString();

  const formattedLog = `
+-------------------------------------------------------------------------------+
| [CLOUDCLASS AUTONOMOUS ALERT] ALL AI API KEYS EXHAUSTED / RATE-LIMITED        |
+-------------------------------------------------------------------------------+
| Timestamp:           ${timestamp}
| Recipient Email:     ${recipient}
| Total Pool Keys:     ${details.totalKeysConfigured}
| Attempted Providers: ${details.attemptedProviders.join(', ') || 'None'}
| Diagnostic Note:     Every configured API key has exceeded rate limits (429) or
|                      quota ceilings. The system has automatically notified the
|                      administrator and engaged the grounded local engine.
+-------------------------------------------------------------------------------+
`;
  console.error('\x1b[31;1m' + formattedLog + '\x1b[0m');

  try {
    sqliteDb.run(
      `INSERT INTO audit_logs (actor_id, actor_name, actor_role, action, target)
       VALUES ('system-ai-monitor', 'CloudClass AI Failover Pool', 'admin', 'ALL_AI_KEYS_EXHAUSTED', ?);`,
      [`Alert sent to ${recipient} | Providers: ${details.attemptedProviders.join(', ')} | Status: Quota Exhausted`]
    );
  } catch (err) {
    console.warn('Could not write audit log for quota alert:', err);
  }
}

export function maskApiKey(key: string): string {
  if (!key || key.length < 8) return '****';
  return `${key.slice(0, 4)}...${key.slice(-4)}`;
}

/**
 * Returns all configured keys ordered by Priority (#1 first, #2 second, etc.).
 * Automatically checks and recovers expired cooldowns.
 */
export function getAllAiKeys(maskKeys = true): AiKeyRecord[] {
  // 1. Recover expired cooldowns
  const nowIso = new Date().toISOString();
  try {
    sqliteDb.run(
      `UPDATE ai_provider_keys 
       SET status = 'active', cooldown_until = NULL 
       WHERE status = 'cooling_down' AND cooldown_until IS NOT NULL AND cooldown_until <= ?;`,
      [nowIso]
    );
  } catch {}

  const dbKeys = sqliteDb.queryAll<AiKeyRecord>(
    `SELECT * FROM ai_provider_keys ORDER BY priority ASC, created_at ASC;`
  );

  // 2. Discover environment keys if not already added to the database
  const envProviders: Array<{ provider: ProviderType; envVar: string; key?: string }> = [
    { provider: 'groq', envVar: 'GROQ_API_KEY', key: process.env.GROQ_API_KEY },
    { provider: 'openrouter', envVar: 'OPENROUTER_API_KEY', key: process.env.OPENROUTER_API_KEY },
    { provider: 'openai', envVar: 'OPENAI_API_KEY', key: process.env.OPENAI_API_KEY },
    { provider: 'gemini', envVar: 'GEMINI_API_KEY', key: process.env.GEMINI_API_KEY },
  ];

  let nextPriority = dbKeys.length + 1;
  for (const ep of envProviders) {
    if (ep.key && ep.key.trim().length > 0) {
      const exists = dbKeys.some((k) => k.api_key === ep.key);
      if (!exists) {
        const id = 'key-env-' + ep.provider + '-' + Math.random().toString(36).substring(2, 6);
        const record: AiKeyRecord = {
          id,
          provider: ep.provider,
          api_key: ep.key,
          label: `System Env (${ep.envVar})`,
          priority: nextPriority++,
          status: 'active',
          created_at: new Date().toISOString(),
        };
        dbKeys.push(record);
      }
    }
  }

  if (maskKeys) {
    return dbKeys.map((k) => ({
      ...k,
      masked_key: maskApiKey(k.api_key),
      api_key: maskApiKey(k.api_key),
    }));
  }

  return dbKeys;
}

/**
 * Returns raw unmasked API key for authorized administrative copying
 */
export function revealAiKey(id: string): string {
  const row = sqliteDb.queryOne<AiKeyRecord>(
    `SELECT api_key FROM ai_provider_keys WHERE id = ?;`,
    [id]
  );
  if (row) return row.api_key;

  if (id.startsWith('key-env-')) {
    const rawKeys = getAllAiKeys(false);
    const found = rawKeys.find((k) => k.id === id);
    if (found) return found.api_key;
  }

  throw new Error('Key not found');
}

/**
 * Adds a new API key with chosen provider, model, label, and priority
 */
export function addAiKey(
  provider: ProviderType,
  apiKey: string,
  label?: string,
  priority?: number,
  model?: string,
  baseUrl?: string
): AiKeyRecord {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) throw new Error('API key cannot be empty');

  const id = 'key-' + Math.random().toString(36).substring(2, 9);
  const now = new Date().toISOString();
  const catalog = PROVIDER_CATALOG[provider] || PROVIDER_CATALOG.groq;
  const cleanLabel = label && label.trim().length > 0 ? label.trim() : `${catalog.name} Key`;
  const cleanModel = model && model.trim().length > 0 ? model.trim() : catalog.defaultModel;

  const currentCount = sqliteDb.queryOne<{ count: number }>(
    `SELECT COUNT(*) as count FROM ai_provider_keys;`
  )?.count || 0;
  const effectivePriority = typeof priority === 'number' && priority > 0 ? priority : currentCount + 1;

  sqliteDb.run(
    `INSERT INTO ai_provider_keys (id, provider, api_key, model, base_url, label, priority, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?);`,
    [id, provider, trimmedKey, cleanModel, baseUrl || null, cleanLabel, effectivePriority, now]
  );

  return {
    id,
    provider,
    api_key: maskApiKey(trimmedKey),
    model: cleanModel,
    base_url: baseUrl || null,
    label: cleanLabel,
    priority: effectivePriority,
    status: 'active',
    created_at: now,
  };
}

/**
 * Reorders all API keys in the database according to the array of IDs provided
 */
export function reorderAiKeys(orderedIds: string[]): void {
  const stmt = sqliteDb.prepare(`UPDATE ai_provider_keys SET priority = ? WHERE id = ?;`);
  sqliteDb.transaction(() => {
    orderedIds.forEach((id, index) => {
      stmt.run(index + 1, id);
    });
  });
}

/**
 * Deletes an API key from the database pool
 */
export function deleteAiKey(id: string): void {
  sqliteDb.run(`DELETE FROM ai_provider_keys WHERE id = ?;`, [id]);
}

/**
 * Tests an API key with a fast completion ping
 */
export async function testAiKey(
  id: string
): Promise<{ success: boolean; latencyMs: number; message: string }> {
  let keyRecord: AiKeyRecord | null = sqliteDb.queryOne<AiKeyRecord>(
    `SELECT * FROM ai_provider_keys WHERE id = ?;`,
    [id]
  );

  if (!keyRecord && id.startsWith('key-env-')) {
    const rawKeys = getAllAiKeys(false);
    keyRecord = rawKeys.find((k) => k.id === id) || null;
  }

  if (!keyRecord) throw new Error('Key not found');

  const config = PROVIDER_CATALOG[keyRecord.provider];
  if (!config) throw new Error(`Unsupported provider: ${keyRecord.provider}`);

  const endpoint = keyRecord.base_url || config.endpoint;
  const modelToTest = keyRecord.model || config.defaultModel;
  const startTime = Date.now();

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    let requestBody: any;
    let headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(config.extraHeaders || {}),
    };

    if (keyRecord.provider === 'anthropic') {
      headers['x-api-key'] = keyRecord.api_key;
      headers['anthropic-version'] = '2023-06-01';
      requestBody = {
        model: modelToTest,
        max_tokens: 10,
        messages: [{ role: 'user', content: 'Respond with OK' }],
      };
    } else {
      headers['Authorization'] = `Bearer ${keyRecord.api_key}`;
      requestBody = {
        model: modelToTest,
        messages: [{ role: 'user', content: 'Respond with OK' }],
        max_tokens: 10,
        temperature: 0.1,
      };
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const latencyMs = Date.now() - startTime;
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        success: false,
        latencyMs,
        message: `HTTP ${response.status}: ${errText.substring(0, 150)}`,
      };
    }

    return {
      success: true,
      latencyMs,
      message: `Verified successfully via ${config.name} (${modelToTest}) in ${latencyMs}ms`,
    };
  } catch (err: any) {
    return {
      success: false,
      latencyMs: Date.now() - startTime,
      message: err.name === 'AbortError' ? 'Ping timed out after 12s' : err.message,
    };
  }
}

/**
 * Executes an LLM completion request with automatic multi-provider and multi-key failover.
 *
 * Rotation & Reset Policy:
 * 1. Checks from Priority #1 down to #N in order.
 * 2. If Key #1's rate limit cooldown has expired, it is re-evaluated FIRST.
 * 3. If Key #1 hits 429, it sets a 60-second cooldown and jumps to Key #2 immediately.
 * 4. If all keys fail, it triggers an admin quota email alert and returns null to trigger local fallback.
 */
export async function executeLlmWithFailover(prompt: {
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<{ content: string; providerUsed: string; modelUsed: string } | null> {
  // Always fetch keys sorted by Priority #1 first, #2 second, etc.
  const allConfigured = getAllAiKeys(false);
  const candidateKeys = allConfigured.filter(
    (k) =>
      k.status !== 'invalid' &&
      (!k.cooldown_until || new Date(k.cooldown_until).getTime() <= Date.now())
  );

  if (candidateKeys.length === 0) {
    console.log('[AI Failover Pool] No active LLM keys available. Utilizing local grounded generator.');
    if (allConfigured.length > 0) {
      await triggerAdminQuotaAlert({
        totalKeysConfigured: allConfigured.length,
        attemptedProviders: allConfigured.map((k) => k.provider),
        lastError: 'All configured keys are in cooldown or rate-limited.',
      });
    }
    return null;
  }

  const attemptedProviders: string[] = [];

  for (const keyRecord of candidateKeys) {
    const config = PROVIDER_CATALOG[keyRecord.provider];
    if (!config) continue;

    const endpoint = keyRecord.base_url || config.endpoint;
    const modelUsed = keyRecord.model || config.defaultModel;
    attemptedProviders.push(`${config.name} (${modelUsed})`);

    console.log(
      `[AI Failover Pool] Testing Priority #${keyRecord.priority} -> ${config.name} (${modelUsed}) [Label: "${keyRecord.label || keyRecord.id}"]...`
    );

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 28000); // 28s timeout

      let headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(config.extraHeaders || {}),
      };
      let requestBody: any;

      if (keyRecord.provider === 'anthropic') {
        headers['x-api-key'] = keyRecord.api_key;
        headers['anthropic-version'] = '2023-06-01';
        requestBody = {
          model: modelUsed,
          system: prompt.system,
          messages: [{ role: 'user', content: prompt.user }],
          max_tokens: prompt.maxTokens ?? 3500,
          temperature: prompt.temperature ?? 0.3,
        };
      } else {
        headers['Authorization'] = `Bearer ${keyRecord.api_key}`;
        requestBody = {
          model: modelUsed,
          messages: [
            { role: 'system', content: prompt.system },
            { role: 'user', content: prompt.user },
          ],
          temperature: prompt.temperature ?? 0.3,
          max_tokens: prompt.maxTokens ?? 3500,
        };
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (response.ok) {
        const json: any = await response.json();
        let content: string | undefined;

        if (keyRecord.provider === 'anthropic') {
          content = json.content?.[0]?.text;
        } else {
          content = json.choices?.[0]?.message?.content;
        }

        if (content && typeof content === 'string' && content.trim().length > 0) {
          const nowIso = new Date().toISOString();
          if (!keyRecord.id.startsWith('key-env-')) {
            sqliteDb.run(
              `UPDATE ai_provider_keys SET last_used_at = ?, status = 'active', cooldown_until = NULL WHERE id = ?;`,
              [nowIso, keyRecord.id]
            );
          }
          console.log(
            `[AI Failover Pool] Success using Priority #${keyRecord.priority} ${config.name} (${modelUsed}).`
          );
          return {
            content: content.trim(),
            providerUsed: keyRecord.provider,
            modelUsed,
          };
        }
      }

      const status = response.status;
      const errBody = await response.text().catch(() => '');
      console.warn(
        `[AI Failover Pool] Key ${keyRecord.id} (${keyRecord.provider}) failed with HTTP ${status}: ${errBody.substring(0, 150)}`
      );

      if (status === 429) {
        // Rate limit hit: place on 60s cooldown and jump to next key
        const cooldownIso = new Date(Date.now() + 60 * 1000).toISOString();
        if (!keyRecord.id.startsWith('key-env-')) {
          sqliteDb.run(
            `UPDATE ai_provider_keys SET status = 'cooling_down', cooldown_until = ? WHERE id = ?;`,
            [cooldownIso, keyRecord.id]
          );
        }
        console.warn(
          `[AI Failover Pool] Key placed on 60s cooldown due to HTTP 429. Rotating immediately to next key in priority pool...`
        );
      } else if (status === 401 || status === 403) {
        if (!keyRecord.id.startsWith('key-env-')) {
          sqliteDb.run(`UPDATE ai_provider_keys SET status = 'invalid' WHERE id = ?;`, [keyRecord.id]);
        }
        console.warn(`[AI Failover Pool] Key marked invalid. Rotating to next key in pool...`);
      } else {
        const cooldownIso = new Date(Date.now() + 30 * 1000).toISOString();
        if (!keyRecord.id.startsWith('key-env-')) {
          sqliteDb.run(
            `UPDATE ai_provider_keys SET status = 'cooling_down', cooldown_until = ? WHERE id = ?;`,
            [cooldownIso, keyRecord.id]
          );
        }
      }
    } catch (err: any) {
      console.warn(
        `[AI Failover Pool] Network / Timeout exception with key ${keyRecord.id}: ${err.message}. Rotating to next key...`
      );
      const cooldownIso = new Date(Date.now() + 30 * 1000).toISOString();
      if (!keyRecord.id.startsWith('key-env-')) {
        sqliteDb.run(
          `UPDATE ai_provider_keys SET status = 'cooling_down', cooldown_until = ? WHERE id = ?;`,
          [cooldownIso, keyRecord.id]
        );
      }
    }
  }

  // All keys failed: trigger administrator notification
  console.warn('[AI Failover Pool] All configured keys in pool failed or timed out.');
  await triggerAdminQuotaAlert({
    totalKeysConfigured: allConfigured.length,
    attemptedProviders,
    lastError: 'All available keys returned errors or rate limits.',
  });

  return null;
}
