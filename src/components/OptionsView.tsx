import React, { useEffect, useState } from 'react';
import { CheckCircle2, Cloud, Download, Eye, EyeOff, HardDrive, KeyRound, Loader2, LogOut, RefreshCw, Sparkles, Upload } from 'lucide-react';
import { AIProvider, AISettings } from '../types';
import { DEFAULT_MODELS, DEFAULT_SYSTEM_PROMPT, testAIConnection } from '../services/aiService';

interface OptionsViewProps {
  settings: AISettings;
  onSaveSettings: (next: AISettings) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => Promise<{ ok: boolean; msg: string }>;
  isSupabaseConfigured: boolean;
  hasEnvSupabase: boolean;
  initialSupabaseUrl: string;
  initialSupabaseKey: string;
  onSaveSupabaseConfig: (url: string, anonKey: string) => void;
  authUserEmail: string | null;
  authUserName: string | null;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  authError: string | null;
  onGoogleSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
}

const BEHAVIOR_PRESETS = [
  {
    label: 'Tutor Socrático',
    prompt:
      'Você é um tutor socrático. Em vez de dar a resposta pronta imediatamente, faça perguntas curtas que guiem o estudante a descobrir o raciocínio correto, explicando os erros com clareza.',
  },
  {
    label: 'Direto ao Ponto',
    prompt:
      'Você é um assistente de estudos objetivo. Explique conceitos de forma clara, com tópicos curtos, exemplos práticos e foco no que mais cai em provas.',
  },
  {
    label: 'Foco ENEM / Concursos',
    prompt:
      'Você é um professor especialista em ENEM e concursos públicos no Brasil. Destaque pegadinhas comuns, relacione teoria com resolução de questões e sugira estratégias de prova.',
  },
];

export const OptionsView: React.FC<OptionsViewProps> = ({
  settings,
  onSaveSettings,
  onExportBackup,
  onImportBackup,
  isSupabaseConfigured,
  hasEnvSupabase,
  initialSupabaseUrl,
  initialSupabaseKey,
  onSaveSupabaseConfig,
  authUserEmail,
  authUserName,
  syncStatus,
  authError,
  onGoogleSignIn,
  onSignOut,
  onSyncNow,
}) => {
  const [draft, setDraft] = useState<AISettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [sbUrl, setSbUrl] = useState(initialSupabaseUrl);
  const [sbKey, setSbKey] = useState(initialSupabaseKey);
  const [sbSaved, setSbSaved] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleProviderChange = (provider: AIProvider) => {
    setDraft((prev) => ({
      ...prev,
      provider,
      model: DEFAULT_MODELS[provider],
    }));
  };

  const handleSave = () => {
    onSaveSettings(draft);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const reply = await testAIConnection(draft);
      setTestResult({ ok: true, msg: `Conectado! Resposta: ${reply.slice(0, 60)}` });
      onSaveSettings(draft);
    } catch (err) {
      setTestResult({
        ok: false,
        msg: err instanceof Error ? err.message : 'Falha ao conectar na API.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-8 pb-8 pt-2 select-text">
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">Opções</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Conecte sua API de IA e personalize como o assistente deve se comportar nos estudos.
          </p>
        </div>

        {/* AI API Connection Card */}
        <section
          className="rounded-2xl p-5 border space-y-4"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
            <KeyRound size={16} className="text-[var(--accent-blue)]" />
            Conexão com API de IA
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs text-[var(--text-secondary)]">Provedor</span>
              <select
                value={draft.provider}
                onChange={(e) => handleProviderChange(e.target.value as AIProvider)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] outline-none"
              >
                <option value="gemini">Google Gemini</option>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic (Claude)</option>
                <option value="custom">Compatível OpenAI (Groq, OpenRouter, Ollama)</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-[var(--text-secondary)]">Modelo</span>
              <input
                type="text"
                value={draft.model}
                onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                placeholder={DEFAULT_MODELS[draft.provider]}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] outline-none"
              />
            </label>
          </div>

          {draft.provider === 'custom' && (
            <label className="block space-y-1.5">
              <span className="text-xs text-[var(--text-secondary)]">Base URL (OpenAI-compatível)</span>
              <input
                type="text"
                value={draft.customBaseUrl}
                onChange={(e) => setDraft({ ...draft, customBaseUrl: e.target.value })}
                placeholder="https://api.groq.com/openai/v1"
                className="w-full px-3 py-2 rounded-xl text-sm bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] outline-none"
              />
            </label>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)]">Chave de API (API Key)</span>
            <div className="relative flex items-center">
              <input
                type={showKey ? 'text' : 'password'}
                value={draft.apiKey}
                onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                placeholder="Cole sua API Key aqui..."
                className="w-full pl-3 pr-10 py-2 rounded-xl text-sm bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="absolute right-3 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated-hover)] transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              {testing && <Loader2 size={13} className="animate-spin" />}
              Testar conexão
            </button>

            {testResult && (
              <span
                className={`text-xs ${testResult.ok ? 'text-emerald-400' : 'text-red-400'}`}
              >
                {testResult.msg}
              </span>
            )}
          </div>
        </section>

        {/* AI Behavior / System Prompt Card */}
        <section
          className="rounded-2xl p-5 border space-y-4"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
              <Sparkles size={16} className="text-[var(--accent-blue)]" />
              Comportamento da IA
            </div>
            <button
              type="button"
              onClick={() => setDraft({ ...draft, systemPrompt: DEFAULT_SYSTEM_PROMPT })}
              className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Restaurar padrão
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {BEHAVIOR_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setDraft({ ...draft, systemPrompt: preset.prompt })}
                className="text-[11px] px-2.5 py-1 rounded-full bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated-hover)] border border-[var(--border-subtle)] cursor-pointer transition-colors"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <textarea
            rows={5}
            value={draft.systemPrompt}
            onChange={(e) => setDraft({ ...draft, systemPrompt: e.target.value })}
            placeholder="Descreva como a IA deve agir, ensinar, responder às suas dúvidas e gerar questões..."
            className="w-full p-3 rounded-xl text-sm bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] outline-none resize-y leading-relaxed"
          />
        </section>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-white cursor-pointer bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] transition-colors"
          >
            Salvar alterações
          </button>

          {savedNotice && (
            <span className="text-xs text-emerald-400 flex items-center gap-1">
              <CheckCircle2 size={14} />
              Configurações salvas!
            </span>
          )}
        </div>

        {/* Backup Card */}
        <section
          className="rounded-2xl p-5 border space-y-3"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
            <HardDrive size={16} className="text-[var(--accent-blue)]" />
            Backup dos dados
          </div>
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Exporte um arquivo <code className="px-1 py-0.5 rounded bg-[var(--bg-surface)]">.json</code> com suas provas, conversas, estatísticas, flashcards e configurações para guardar com segurança ou restaurar depois.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                onExportBackup();
                setBackupNotice({ ok: true, msg: 'Backup exportado!' });
                setTimeout(() => setBackupNotice(null), 3000);
              }}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated-hover)] transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Download size={14} />
              Exportar backup (.json)
            </button>

            <label className="px-4 py-2 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated-hover)] transition-colors cursor-pointer flex items-center gap-1.5">
              <Upload size={14} />
              Importar backup (.json)
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  const res = await onImportBackup(file);
                  setBackupNotice(res);
                  setTimeout(() => setBackupNotice(null), 4000);
                }}
              />
            </label>

            {backupNotice && (
              <span className={`text-xs ${backupNotice.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                {backupNotice.msg}
              </span>
            )}
          </div>
        </section>

        {/* Cloud Sync (Supabase + Google Auth) Card */}
        <section
          className="rounded-2xl p-5 border space-y-3"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
            <Cloud size={16} className="text-[var(--accent-blue)]" />
            Nuvem e Login com Google (Supabase)
          </div>

          {authUserEmail ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-[var(--text-primary)]">
                  Conectado como <strong>{authUserName || authUserEmail}</strong>{' '}
                  {authUserName && (
                    <span className="text-[var(--text-muted)]">({authUserEmail})</span>
                  )}
                </div>
                <span
                  className={
                    syncStatus === 'synced'
                      ? 'text-emerald-400'
                      : syncStatus === 'error'
                        ? 'text-red-400'
                        : 'text-[var(--accent-blue)]'
                  }
                >
                  {syncStatus === 'synced'
                    ? 'Sincronizado na nuvem'
                    : syncStatus === 'syncing'
                      ? 'Sincronizando...'
                      : syncStatus === 'error'
                        ? 'Erro ao sincronizar'
                        : ''}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onSyncNow}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated-hover)] transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw size={13} />
                  Sincronizar agora
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-red-400 border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated-hover)] transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <LogOut size={13} />
                  Sair da conta
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Entre com sua conta Google para salvar e sincronizar conversas, provas, questões, estatísticas e flashcards automaticamente na nuvem.
              </p>

              <button
                type="button"
                onClick={onGoogleSignIn}
                className="px-4 py-2 rounded-xl text-xs font-medium text-white bg-[var(--accent-blue)] hover:bg-[var(--accent-blue-hover)] transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Cloud size={14} />
                Entrar com Google
              </button>

              {!hasEnvSupabase && (
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {isSupabaseConfigured
                      ? 'Credenciais do Supabase salvas localmente:'
                      : 'Configure seu projeto Supabase abaixo (ou via .env na Vercel):'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={sbUrl}
                      onChange={(e) => setSbUrl(e.target.value)}
                      placeholder="https://seu-projeto.supabase.co"
                      className="px-3 py-2 rounded-xl text-xs bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] outline-none"
                    />
                    <input
                      type="password"
                      value={sbKey}
                      onChange={(e) => setSbKey(e.target.value)}
                      placeholder="Supabase Anon Key"
                      className="px-3 py-2 rounded-xl text-xs bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        onSaveSupabaseConfig(sbUrl, sbKey);
                        setSbSaved(true);
                        setTimeout(() => setSbSaved(false), 2500);
                      }}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated-hover)] transition-colors cursor-pointer"
                    >
                      Salvar credenciais Supabase
                    </button>
                    {sbSaved && (
                      <span className="text-xs text-emerald-400">Credenciais salvas!</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {authError && <p className="text-xs text-red-400">{authError}</p>}
        </section>
      </div>
    </div>
  );
};
