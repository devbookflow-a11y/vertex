import React, { useState } from 'react';
import {
  Activity,
  Check,
  Cloud,
  CloudOff,
  Code2,
  Copy,
  HardDrive,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  CloudSyncConfig,
  SUPABASE_SYNC_SQL,
  clearCloudSyncConfig,
  getCloudSyncStatus,
  loadCloudSyncConfig,
  pingSupabaseActivity,
  saveCloudSyncConfig,
} from '../services/cloudSync';
import { ResponsiveSheet } from './ui/ResponsiveSheet';
import { FieldLabel, TactileInput } from './ui/TactileFormControls';

export const CloudSyncSection: React.FC = () => {
  const { showToast, syncStatus, lastSyncedAt } = usePlanner();
  const { isCloudAuthenticated, session } = useAuth();
  const [config, setConfig] = useState<CloudSyncConfig>(() => loadCloudSyncConfig());
  const [pinging, setPinging] = useState(false);
  const [sqlModalOpen, setSqlModalOpen] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const status = getCloudSyncStatus(config);
  const isConnected = isCloudAuthenticated || status === 'cloud_connected';

  const liveBadgeText = isCloudAuthenticated
    ? syncStatus === 'saving' || syncStatus === 'loading'
      ? 'Salvando...'
      : syncStatus === 'error'
        ? 'Sincronização pendente (Local)'
        : 'Sincronizado'
    : isSupabaseConfigured
      ? 'Modo Local (Conecte sua conta)'
      : status === 'cloud_connected'
        ? 'Nuvem Conectada'
        : 'Modo Local';

  const handleToggleEnabled = () => {
    const next = saveCloudSyncConfig({ ...config, enabled: !config.enabled });
    setConfig(next);
  };

  const handleSaveCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    const next = saveCloudSyncConfig({ ...config, enabled: true });
    setConfig(next);
    showToast('Configuração de nuvem salva localmente no navegador.', 'success');
  };

  const handleClear = () => {
    const cleared = clearCloudSyncConfig();
    setConfig(cleared);
    showToast('Credenciais locais limpas. Modo Local-First mantido.');
  };

  const handlePing = async () => {
    setPinging(true);
    const saved = saveCloudSyncConfig(config);
    const res = await pingSupabaseActivity(saved);
    const updated = saveCloudSyncConfig({
      ...saved,
      lastPingAt: res.pingedAt,
      lastPingStatus: res.ok ? 'ok' : 'error',
      lastPingMessage: res.message,
    });
    setConfig(updated);
    setPinging(false);
    showToast(res.message, res.ok ? 'success' : 'warning');
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SYNC_SQL);
      setCopiedSql(true);
      showToast('Script SQL copiado para a área de transferência!', 'success');
      window.setTimeout(() => setCopiedSql(false), 2200);
    } catch {
      showToast('Não foi possível copiar automaticamente. Selecione o texto no modal.', 'warning');
      setSqlModalOpen(true);
    }
  };

  return (
    <div className="space-y-3">
      {/* Header + Live Status Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {isConnected ? (
            <Cloud className="h-3.5 w-3.5 text-primary" />
          ) : (
            <HardDrive className="h-3.5 w-3.5 text-success" />
          )}
          <h3 className="text-xs font-medium text-foreground">
            Sincronização em Nuvem (Opcional)
          </h3>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
            isConnected
              ? 'border-primary/35 bg-[var(--primary-soft)] text-primary'
              : 'border-success/35 bg-success-soft text-success'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isConnected ? 'bg-primary' : 'bg-success'
            }`}
            aria-hidden="true"
          />
          <span>{liveBadgeText}</span>
        </span>
      </div>

      <p className="text-[11px] text-muted-foreground leading-relaxed">
        {isCloudAuthenticated ? (
          <>
            Conectado como <strong className="text-foreground">{session?.email || 'conta Supabase'}</strong>.
            Alterações são salvas instantaneamente no dispositivo e sincronizadas automaticamente em{' '}
            <code className="text-foreground">user_workspaces</code>
            {lastSyncedAt
              ? ` (última sincronização às ${new Intl.DateTimeFormat('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                }).format(new Date(lastSyncedAt))})`
              : ''}
            .
          </>
        ) : (
          <>
            Funciona 100% offline no navegador sem conta. Configure{' '}
            <code className="text-foreground">VITE_SUPABASE_URL</code> e{' '}
            <code className="text-foreground">VITE_SUPABASE_ANON_KEY</code> (ou salve abaixo) para
            ativar sincronização automática em nuvem com Supabase.
          </>
        )}
      </p>

      {/* Enable Toggle Row */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/50 px-3 py-2.5">
        <div className="min-w-0">
          <span className="block text-xs font-medium text-foreground">
            Configurar Supabase Sync
          </span>
          <span className="block text-[11px] text-muted-foreground">
            Salva URL e Anon Key pública apenas no seu dispositivo
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={config.enabled}
          onClick={handleToggleEnabled}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
            config.enabled ? 'bg-primary border-primary' : 'bg-card border-input'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
              config.enabled ? 'translate-x-5' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {config.enabled && (
        <form
          onSubmit={handleSaveCredentials}
          className="rounded-xl border border-border bg-secondary/45 p-3 space-y-3 animate-fade-in"
        >
          <div>
            <FieldLabel htmlFor="supabase-url-input">Supabase Project URL</FieldLabel>
            <TactileInput
              id="supabase-url-input"
              type="url"
              value={config.supabaseUrl}
              onChange={(e) => setConfig((prev) => ({ ...prev, supabaseUrl: e.target.value }))}
              placeholder="https://seu-projeto.supabase.co"
            />
          </div>

          <div>
            <FieldLabel htmlFor="supabase-anon-input">Supabase Anon Key (pública)</FieldLabel>
            <TactileInput
              id="supabase-anon-input"
              type="password"
              value={config.supabaseAnonKey}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, supabaseAnonKey: e.target.value }))
              }
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
            />
          </div>

          {config.lastPingMessage && (
            <div
              className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] ${
                config.lastPingStatus === 'ok'
                  ? 'border-success/30 bg-success-soft text-success'
                  : 'border-warning/35 bg-warning-soft text-warning'
              }`}
            >
              <Activity className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{config.lastPingMessage}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              className="flex-1 h-9 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary-hover transition-colors"
            >
              Salvar Localmente
            </button>
            <button
              type="button"
              disabled={pinging || !config.supabaseUrl.trim() || !config.supabaseAnonKey.trim()}
              onClick={() => {
                void handlePing();
              }}
              className="h-9 inline-flex items-center justify-center gap-1.5 rounded-lg border border-input bg-card px-3 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary disabled:opacity-40 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${pinging ? 'animate-spin' : ''}`} />
              <span>Ping Atividade</span>
            </button>
            {(config.supabaseUrl || config.supabaseAnonKey) && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Limpar credenciais locais"
                title="Limpar credenciais locais"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-input bg-card text-muted-foreground hover:text-destructive transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </form>
      )}

      {/* SQL Script Actions */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            void handleCopySql();
          }}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background py-2 px-3 text-xs font-medium text-foreground hover:bg-accent/60 hover:border-primary/40 transition-colors min-h-[36px]"
        >
          {copiedSql ? (
            <>
              <Check className="h-3.5 w-3.5 text-success" />
              <span className="text-success">SQL Copiado</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-primary" />
              <span>Copiar Script SQL</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSqlModalOpen(true)}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-background py-2 px-3 text-xs font-medium text-foreground hover:bg-accent/60 hover:border-primary/40 transition-colors min-h-[36px]"
        >
          <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
          <span>Ver DDL SQL</span>
        </button>
      </div>

      {/* SQL DDL Preview Sheet */}
      <ResponsiveSheet
        open={sqlModalOpen}
        onClose={() => setSqlModalOpen(false)}
        title="Script SQL — Supabase Sync"
        subtitle="Estrutura pronta para tabela nexus_snapshots com payload jsonb e Row Level Security"
        maxWidthClass="md:max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSqlModalOpen(false)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              Fechar
            </button>
            <button
              type="button"
              onClick={() => {
                void handleCopySql();
              }}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
            >
              {copiedSql ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
              <span>{copiedSql ? 'Script SQL Copiado!' : 'Copiar Script SQL'}</span>
            </button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="flex items-center gap-2 rounded-xl border border-border bg-secondary/60 px-3 py-2 text-[11px] text-muted-foreground">
            <CloudOff className="h-3.5 w-3.5 text-success shrink-0" />
            <span>
              Totalmente opcional: o Vertex OS segue 100% operacional offline em localStorage.
            </span>
          </div>

          <pre className="overflow-x-auto rounded-xl border border-border bg-background p-3.5 text-[11px] leading-relaxed text-foreground font-mono">
            <code>{SUPABASE_SYNC_SQL}</code>
          </pre>
        </div>
      </ResponsiveSheet>
    </div>
  );
};
