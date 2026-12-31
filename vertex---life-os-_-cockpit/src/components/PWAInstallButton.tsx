import React, { useState } from 'react';
import { Download, Share, PlusSquare, X, CheckCircle2 } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { usePlanner } from '../context/PlannerContext';
import { BrandLogo } from './BrandLogo';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'card';
  collapsed?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'card',
  collapsed = false,
}) => {
  const { canInstall, hasNativePrompt, isInstalled, isIOS, install } = usePWAInstall();
  const { showToast } = usePlanner();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="flex items-center gap-2.5 rounded-xl border border-success/30 bg-success-soft px-3 py-2.5 text-xs text-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="font-medium">Aplicativo instalado (modo standalone ativo)</span>
        </div>
      );
    }
    return null;
  }

  if (!canInstall) return null;

  const handleClick = async () => {
    if (hasNativePrompt) {
      const accepted = await install();
      if (accepted) {
        showToast('NexusPlanner instalado com sucesso!', 'success');
      }
      return;
    }
    setGuideOpen(true);
  };

  const renderTrigger = () => {
    if (variant === 'header') {
      return (
        <button
          type="button"
          onClick={handleClick}
          title={isIOS ? 'Instalar no iPhone / iPad' : 'Instalar aplicativo (PWA)'}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-[var(--primary-soft)] px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-primary hover:text-primary-foreground transition-colors min-h-[36px] shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Instalar App</span>
        </button>
      );
    }

    if (variant === 'sidebar') {
      if (collapsed) {
        return (
          <button
            type="button"
            onClick={handleClick}
            title={isIOS ? 'Instalar no iPhone / iPad' : 'Instalar Aplicativo (PWA)'}
            aria-label="Instalar Aplicativo"
            className="mx-auto flex h-8 w-8 2xl:h-9 2xl:w-9 items-center justify-center rounded-xl border border-[var(--sidebar-active-border)] bg-[var(--sidebar-active-bg)] text-[var(--sidebar-active-text)] hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Download className="h-4 w-4" />
          </button>
        );
      }

      return (
        <button
          type="button"
          onClick={handleClick}
          className="w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--sidebar-active-border)] bg-[var(--sidebar-active-bg)] px-2.5 py-2 text-xs font-medium text-[var(--sidebar-active-text)] hover:opacity-90 transition-opacity min-h-[36px] cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <BrandLogo size="xs" alt="Vertex" />
            <span className="truncate">Instalar Aplicativo</span>
          </span>
          <Download className="h-3.5 w-3.5 shrink-0" />
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={handleClick}
        className="w-full flex items-center justify-between gap-3 rounded-xl border border-primary/35 bg-[var(--primary-soft)]/70 p-3 text-left hover:bg-[var(--primary-soft)] transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo size="sm" alt="Vertex" />
          <div className="min-w-0">
            <span className="block text-xs font-semibold text-foreground truncate">
              {isIOS ? 'Instalar no iPhone / iPad' : 'Instalar como Aplicativo (PWA)'}
            </span>
            <span className="block text-[11px] text-muted-foreground truncate">
              Acesso em tela cheia na tela inicial com suporte offline
            </span>
          </div>
        </div>
        <Download className="h-4 w-4 text-primary shrink-0" />
      </button>
    );
  };

  return (
    <>
      {renderTrigger()}

      {guideOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-ios-guide-title"
          onClick={() => setGuideOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col max-h-[85vh] sm:max-h-[88vh] w-full max-w-sm overflow-hidden rounded-2xl border border-border dark:border-white/10 bg-card shadow-2xl animate-fade-in"
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-border dark:border-white/10 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandLogo size="md" alt="Vertex" />
                <div className="min-w-0">
                  <h3
                    id="pwa-ios-guide-title"
                    className="text-sm font-semibold text-foreground truncate"
                  >
                    Instalar no iPhone / iPad
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    Use o Safari para adicionar à Tela de Início
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Fechar instruções"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
              <ol className="space-y-2.5 text-xs text-muted-foreground">
                <li className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/60 p-3">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-primary text-[11px] font-semibold text-primary-foreground shrink-0">
                    1
                  </span>
                  <span className="leading-relaxed text-foreground">
                    Toque no botão <strong className="inline-flex items-center gap-1 text-primary"><Share className="h-3 w-3 inline" /> Compartilhar</strong> na barra do Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/60 p-3">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-primary text-[11px] font-semibold text-primary-foreground shrink-0">
                    2
                  </span>
                  <span className="leading-relaxed text-foreground">
                    Role para baixo e toque em <strong className="inline-flex items-center gap-1 text-primary"><PlusSquare className="h-3 w-3 inline" /> Adicionar à Tela de Início</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/60 p-3">
                  <span className="flex h-5 w-5 items-center justify-center rounded-md bg-primary text-[11px] font-semibold text-primary-foreground shrink-0">
                    3
                  </span>
                  <span className="leading-relaxed text-foreground">
                    Confirme tocando em <strong>Adicionar</strong> para abrir em modo aplicativo.
                  </span>
                </li>
              </ol>
            </div>

            <div className="shrink-0 px-5 py-3.5 border-t border-border dark:border-white/10 bg-card flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="w-full sm:w-auto rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary-hover transition-colors shrink-0"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
