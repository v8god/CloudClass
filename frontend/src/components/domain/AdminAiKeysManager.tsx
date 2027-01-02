import React, { useState, useEffect } from 'react';
import {
  Key,
  Plus,
  Trash2,
  Copy,
  Check,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Mail,
  Eye,
  EyeOff,
} from 'lucide-react';
import { clsx } from 'clsx';
import { Button } from '../ui/Button.js';
import { api } from '../../lib/api.js';

export interface ProviderConfig {
  name: string;
  endpoint: string;
  defaultModel: string;
  models: string[];
}

export const DEFAULT_PROVIDER_CATALOG: Record<string, ProviderConfig> = {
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

export const AdminAiKeysManager: React.FC = () => {
  const [keys, setKeys] = useState<any[]>([]);
  const [providers, setProviders] = useState<Record<string, ProviderConfig>>(DEFAULT_PROVIDER_CATALOG);
  const [loading, setLoading] = useState(true);
  const [alertEmail, setAlertEmail] = useState('');
  const [alertSaveStatus, setAlertSaveStatus] = useState<string | null>(null);
  const [isSavingAlert, setIsSavingAlert] = useState(false);

  // New key form state
  const [selectedProvider, setSelectedProvider] = useState<string>('groq');
  const [modelInput, setModelInput] = useState<string>('llama-3.3-70b-versatile');
  const [baseUrlInput, setBaseUrlInput] = useState('');
  const [keyLabel, setKeyLabel] = useState('');
  const [keyValue, setKeyValue] = useState('');
  const [showKeySecret, setShowKeySecret] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Testing & copy feedback state
  const [testingKeyId, setTestingKeyId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; latencyMs: number; message: string }>>({});
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);

  // Load keys, provider catalog, and alert email
  const loadData = async () => {
    setLoading(true);
    try {
      const [keysData, providersData, alertConfig] = await Promise.all([
        api.getAiKeys().catch(() => []),
        api.getAiProviders().catch(() => null),
        api.getAiAlertConfig().catch(() => ({ recipientEmail: '' })),
      ]);
      if (Array.isArray(keysData)) {
        setKeys(keysData);
      }
      if (providersData && typeof providersData === 'object' && Object.keys(providersData).length > 0) {
        setProviders(providersData);
      }
      if (alertConfig?.recipientEmail) {
        setAlertEmail(alertConfig.recipientEmail);
      }
    } catch (err) {
      console.warn('Failed to load AI keys management data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Update selected model when provider changes
  const handleProviderChange = (newProvider: string) => {
    setSelectedProvider(newProvider);
    const prov = providers[newProvider] || DEFAULT_PROVIDER_CATALOG[newProvider];
    if (prov) {
      setModelInput(prov.defaultModel || (prov.models && prov.models[0]) || '');
    }
  };

  // Handle alert email update
  const handleSaveAlertEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertEmail.trim() || !alertEmail.includes('@')) {
      alert('Please enter a valid email address.');
      return;
    }
    setIsSavingAlert(true);
    setAlertSaveStatus(null);
    try {
      const res = await api.updateAiAlertConfig(alertEmail.trim());
      setAlertSaveStatus(`Alert email updated to ${res.recipientEmail}!`);
      setTimeout(() => setAlertSaveStatus(null), 4000);
    } catch (err: any) {
      alert(`Failed to update alert email: ${err.message}`);
    } finally {
      setIsSavingAlert(false);
    }
  };

  // Add new key
  const handleAddKeySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyValue.trim()) {
      alert('Please enter an API key secret.');
      return;
    }

    const effectiveModel = modelInput.trim() || providers[selectedProvider]?.defaultModel || 'default';

    setIsSubmitting(true);
    try {
      await api.addAiKey({
        provider: selectedProvider,
        apiKey: keyValue.trim(),
        label: keyLabel.trim() || undefined,
        model: effectiveModel,
        baseUrl: selectedProvider === 'custom' && baseUrlInput.trim() ? baseUrlInput.trim() : undefined,
      });

      setKeyValue('');
      setKeyLabel('');
      setBaseUrlInput('');
      await loadData();
    } catch (err: any) {
      alert(`Failed to add key: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Priority Reordering (Move Up / Move Down)
  const handleMoveKey = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= keys.length) return;

    const newKeys = [...keys];
    const [moved] = newKeys.splice(index, 1);
    newKeys.splice(targetIndex, 0, moved);
    setKeys(newKeys);

    try {
      const orderedIds = newKeys.map((k) => k.id);
      await api.reorderAiKeys(orderedIds);
    } catch (err: any) {
      alert(`Reordering failed: ${err.message}`);
      await loadData();
    }
  };

  // Copy full unmasked key to clipboard
  const handleCopyKey = async (id: string) => {
    try {
      const res = await api.revealAiKey(id);
      if (res?.apiKey) {
        await navigator.clipboard.writeText(res.apiKey);
        setCopiedKeyId(id);
        setTimeout(() => setCopiedKeyId(null), 2500);
      }
    } catch (err: any) {
      alert(`Could not copy key: ${err.message}`);
    }
  };

  // Test ping key
  const handleTestKey = async (id: string) => {
    setTestingKeyId(id);
    try {
      const res = await api.testAiKey(id);
      setTestResults((prev) => ({ ...prev, [id]: res }));
    } catch (err: any) {
      setTestResults((prev) => ({
        ...prev,
        [id]: { success: false, latencyMs: 0, message: err.message },
      }));
    } finally {
      setTestingKeyId(null);
    }
  };

  // Delete key
  const handleDeleteKey = async (id: string) => {
    if (!confirm('Are you sure you want to delete this API key from the pool?')) return;
    try {
      await api.deleteAiKey(id);
      await loadData();
    } catch (err: any) {
      alert(`Failed to delete key: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="glass-panel p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-signal/15 text-signal dark:bg-lavender/20 dark:text-lavender">
                <Key className="w-5 h-5" />
              </span>
              <h2 className="text-lg font-serif font-bold text-text-primary">
                AI Provider Keys & Autonomous Failover Pool
              </h2>
            </div>
            <p className="text-xs text-text-secondary leading-relaxed max-w-3xl">
              Enterprise LLM failover management. Priority #1 key is always attempted first whenever its rate limit is reset. If any key hits an HTTP 429 rate limit or quota ceiling, CloudClass automatically transitions to the next key without failing user generation requests.
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            onClick={loadData}
            isLoading={loading}
          >
            Refresh Pool
          </Button>
        </div>

        {/* Quota Exhaustion Alert Email Configuration Banner */}
        <div className="p-4 rounded-2xl bg-signal/10 border border-signal/25 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-mono font-bold text-xs text-signal dark:text-lavender">
                <Mail className="w-4 h-4" />
                <span>Zero-Downtime Alert Notification Recipient</span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                If all configured API keys in the pool hit quota limits or 429 rate ceilings, an urgent system alert will be dispatched to this email address.
              </p>
            </div>

            <form onSubmit={handleSaveAlertEmail} className="flex items-center gap-2 shrink-0">
              <input
                type="email"
                required
                value={alertEmail}
                onChange={(e) => setAlertEmail(e.target.value)}
                placeholder="admin@example.com"
                className="w-64 text-xs font-mono px-3 py-1.5 rounded-xl bg-surface border border-border text-text-primary outline-none focus:ring-2 focus:ring-signal/40"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isSavingAlert}
                className="text-xs"
              >
                Save Email
              </Button>
            </form>
          </div>

          {alertSaveStatus && (
            <p className="text-xs font-mono font-semibold text-success animate-fade-in">
              ✓ {alertSaveStatus}
            </p>
          )}
        </div>
      </div>

      {/* Main Grid: Keys List (Left) + Register New Key (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Priority-Ordered Keys Pool (Cols 1-7) */}
        <div className="lg:col-span-7 glass-panel p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold uppercase text-xs text-text-primary">
                Active Priority Pool ({keys.length})
              </span>
              <span className="text-[11px] font-mono text-text-muted">
                (Checked from #1 down to #{keys.length})
              </span>
            </div>
            <span className="text-[10px] font-mono text-signal dark:text-lavender font-bold">
              Auto-Rotates on 429
            </span>
          </div>

          {keys.length === 0 ? (
            <div className="p-8 rounded-2xl bg-surface/50 border border-dashed border-border text-center space-y-2">
              <Key className="w-8 h-8 text-text-muted mx-auto opacity-50" />
              <p className="text-xs font-medium text-text-muted">
                No custom AI keys registered yet. The platform will use local grounded simulation or .env credentials.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {keys.map((k, index) => {
                const testRes = testResults[k.id];
                const isFirst = index === 0;
                const isLast = index === keys.length - 1;
                const isCopied = copiedKeyId === k.id;
                const catalog = providers[k.provider];

                return (
                  <div
                    key={k.id}
                    className="p-4 rounded-2xl bg-surface border border-border/80 shadow-xs space-y-3 transition-all hover:border-signal/40"
                  >
                    {/* Top Row: Priority Badge, Provider, Label, Status, Reorder Buttons */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        {/* Priority Rank Chip */}
                        <span className="px-2.5 py-0.5 rounded-full font-mono text-[10px] font-extrabold bg-signal/15 text-signal dark:bg-lavender/25 dark:text-lavender border border-signal/20">
                          #{index + 1} {index === 0 ? 'Primary' : 'Failover'}
                        </span>

                        <span className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase bg-forest/15 text-forest dark:bg-lavender/20 dark:text-lavender">
                          {catalog?.name || k.provider}
                        </span>

                        <h4 className="font-serif font-bold text-xs text-text-primary">
                          {k.label || `${k.provider} Key`}
                        </h4>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Status Badge */}
                        <span
                          className={clsx(
                            'text-[9px] font-mono font-bold uppercase px-2 py-0.5 rounded-full',
                            k.status === 'active'
                              ? 'bg-success-tint text-success'
                              : k.status === 'cooling_down'
                              ? 'bg-warning-tint text-warning-text'
                              : 'bg-danger-tint text-danger'
                          )}
                        >
                          {k.status === 'cooling_down' ? 'Cooldown (429)' : k.status}
                        </span>

                        {/* Priority Reordering Buttons */}
                        <div className="flex items-center border border-border rounded-lg bg-surface/80 overflow-hidden">
                          <button
                            type="button"
                            onClick={() => handleMoveKey(index, 'up')}
                            disabled={isFirst}
                            className="p-1 hover:bg-surface text-text-muted hover:text-text-primary disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            title="Move Up in Priority Order"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <div className="w-px h-3.5 bg-border" />
                          <button
                            type="button"
                            onClick={() => handleMoveKey(index, 'down')}
                            disabled={isLast}
                            className="p-1 hover:bg-surface text-text-muted hover:text-text-primary disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                            title="Move Down in Priority Order"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Middle Row: Model Info, Masked Secret, Copy Key Action */}
                    <div className="flex items-center justify-between text-xs font-mono text-text-muted gap-2 bg-bg/60 p-2.5 rounded-xl border border-border/60">
                      <div className="flex items-center gap-3 truncate">
                        <span>
                          Model: <strong className="text-text-primary font-bold">{k.model || catalog?.defaultModel || 'Default'}</strong>
                        </span>
                        <span className="text-border">|</span>
                        <span className="truncate">Key: {k.masked_key || k.api_key}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyKey(k.id)}
                        className={clsx(
                          'flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono transition-all cursor-pointer shrink-0 border',
                          isCopied
                            ? 'bg-success-tint border-success/30 text-success font-bold'
                            : 'bg-surface hover:bg-surface/80 border-border text-text-secondary hover:text-text-primary'
                        )}
                        title="Copy raw unmasked API key to clipboard"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy Key</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Bottom Row: Test Status & Action Triggers */}
                    <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                      <div className="min-w-0">
                        {testRes && (
                          <p
                            className={clsx(
                              'text-[11px] font-mono truncate',
                              testRes.success ? 'text-success' : 'text-danger'
                            )}
                          >
                            {testRes.success ? '✓' : '✕'} {testRes.message}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="text-[11px] h-7"
                          onClick={() => handleTestKey(k.id)}
                          isLoading={testingKeyId === k.id}
                        >
                          Ping Test
                        </Button>

                        {!k.id.startsWith('key-env-') && (
                          <button
                            type="button"
                            onClick={() => handleDeleteKey(k.id)}
                            className="p-1.5 rounded-lg text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                            title="Delete Key from Pool"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Register New Provider Key Form (Cols 8-12) */}
        <div className="lg:col-span-5 glass-panel p-6 space-y-5">
          <div className="pb-3 border-b border-border">
            <h3 className="font-serif font-bold text-base text-text-primary flex items-center gap-2">
              <Plus className="w-4 h-4 text-signal" />
              <span>Register New Provider API Key</span>
            </h3>
            <p className="text-xs text-text-secondary mt-0.5">
              Add OpenAI, Groq, OpenRouter, Gemini, Anthropic Claude, Mistral, DeepSeek, or custom endpoints.
            </p>
          </div>

          <form onSubmit={handleAddKeySubmit} className="space-y-4 text-xs">
            {/* 1. Provider Selection */}
            <div className="space-y-1">
              <label className="font-semibold text-text-primary block">LLM Provider</label>
              <select
                value={selectedProvider}
                onChange={(e) => handleProviderChange(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-surface border border-border text-text-primary font-medium focus:ring-2 focus:ring-signal/40 outline-none cursor-pointer"
              >
                {Object.entries(providers).map(([pKey, pVal]) => (
                  <option key={pKey} value={pKey} className="bg-surface text-text-primary py-1.5">
                    {pVal.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Target Model (Direct Writable Input + Datalist & Quick Suggestion Chips) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-text-primary">Target Model</label>
                <span className="text-[10px] font-mono text-text-muted">
                  Type any custom model or click a suggestion
                </span>
              </div>

              <input
                type="text"
                required
                list="model-datalist"
                placeholder="e.g. llama-3.3-70b-versatile, gpt-4o, deepseek-chat, or custom..."
                value={modelInput}
                onChange={(e) => setModelInput(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-surface border border-border text-text-primary font-mono text-xs focus:ring-2 focus:ring-signal/40 outline-none"
              />

              <datalist id="model-datalist">
                {(providers[selectedProvider]?.models || []).map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>

              {/* Clickable Quick-Fill Chips for this Provider */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(providers[selectedProvider]?.models || []).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setModelInput(m)}
                    className={clsx(
                      'text-[10px] font-mono px-2 py-0.5 rounded-md border transition-all cursor-pointer',
                      modelInput === m
                        ? 'bg-signal/20 text-signal border-signal/40 font-bold'
                        : 'bg-surface/80 text-text-muted hover:text-text-primary border-border/80 hover:border-signal/30'
                    )}
                    title={`Click to fill ${m}`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Base URL (Only for custom OpenAI-compatible endpoints) */}
            {selectedProvider === 'custom' && (
              <div className="space-y-1">
                <label className="font-semibold text-text-primary block">
                  Custom Base URL (OpenAI-Compatible)
                </label>
                <input
                  type="url"
                  placeholder="http://localhost:11434/v1/chat/completions"
                  value={baseUrlInput}
                  onChange={(e) => setBaseUrlInput(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-surface border border-border text-text-primary font-mono focus:ring-2 focus:ring-signal/40 outline-none"
                />
              </div>
            )}

            {/* 4. Friendly Label */}
            <div className="space-y-1">
              <label className="font-semibold text-text-primary block">
                Friendly Label (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Primary Faculty Groq Key"
                value={keyLabel}
                onChange={(e) => setKeyLabel(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-surface border border-border text-text-primary focus:ring-2 focus:ring-signal/40 outline-none"
              />
            </div>

            {/* 5. API Key Secret Input */}
            <div className="space-y-1">
              <label className="font-semibold text-text-primary block">API Secret Key</label>
              <div className="relative">
                <input
                  type={showKeySecret ? 'text' : 'password'}
                  required
                  placeholder="Paste key (e.g. gsk_... or sk-ant-... or sk-...)"
                  value={keyValue}
                  onChange={(e) => setKeyValue(e.target.value)}
                  className="w-full p-2.5 pr-10 rounded-xl bg-surface border border-border text-text-primary font-mono focus:ring-2 focus:ring-signal/40 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKeySecret(!showKeySecret)}
                  className="absolute right-3 top-2.5 text-text-muted hover:text-text-primary cursor-pointer"
                  title={showKeySecret ? 'Hide secret' : 'Reveal secret'}
                >
                  {showKeySecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                className="w-full py-2.5"
                isLoading={isSubmitting}
                leftIcon={<Plus className="w-4 h-4" />}
              >
                Add Key to Priority Pool
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
