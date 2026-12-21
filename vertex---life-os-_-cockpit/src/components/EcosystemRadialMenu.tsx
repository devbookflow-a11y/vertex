import React, { useEffect, useMemo } from 'react';
import {
  Briefcase,
  ExternalLink,
  Layers,
  Plus,
  Settings,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { EcosystemCategory, formatSafeUrl } from '../types/planner';
import { BrandLogo } from './BrandLogo';

interface EcosystemRadialMenuProps {
  open: boolean;
  onClose: () => void;
}

function getCategoryIcon(category: EcosystemCategory) {
  switch (category) {
    case 'work':
      return Briefcase;
    case 'finance':
      return Wallet;
    case 'life':
      return Sparkles;
    default:
      return Layers;
  }
}

export const EcosystemRadialMenu: React.FC<EcosystemRadialMenuProps> = ({ open, onClose }) => {
  const { state, setEcosystemManagerOpen } = usePlanner();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const validApps = useMemo(() => {
    return state.ecosystemApps
      .map((app) => ({ app, safeUrl: formatSafeUrl(app.url) }))
      .filter((entry): entry is { app: (typeof state.ecosystemApps)[number]; safeUrl: string } =>
        Boolean(entry.safeUrl)
      );
  }, [state.ecosystemApps]);

  if (!open) return null;

  const appName = state.settings.appName.trim() || 'Vertex';
  const count = validApps.length;
  // Adaptive orbit radius so nodes never collide even with 7-10+ apps
  const orbitRadius = count >= 8 ? 172 : count >= 6 ? 156 : 142;
  const stageDiameter = orbitRadius * 2 + 116;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu Radial do Ecossistema"
      onClick={onClose}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-black/65 backdrop-blur-md p-4 animate-fade-in"
    >
      {/* Radial Stage */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex flex-col items-center animate-radial-in"
      >
        <div
          className="relative flex items-center justify-center"
          style={{
            width: `${stageDiameter}px`,
            height: `${stageDiameter}px`,
            maxWidth: 'calc(100vw - 2rem)',
            maxHeight: 'calc(100vh - 8rem)',
          }}
        >
          {/* Ambient Electric Purple Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-52 w-52 rounded-full bg-[#8057E3]/18 blur-3xl"
          />

          {/* Orbital Guide Ring */}
          {count > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full border border-white/[0.08]"
              style={{
                width: `${orbitRadius * 2}px`,
                height: `${orbitRadius * 2}px`,
              }}
            />
          )}

          {/* Inner Halo Ring */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-32 w-32 rounded-full border border-[#8057E3]/20"
          />

          {/* Central Vertex Hub / Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar menu radial do Ecossistema"
            title="Fechar Ecossistema (Esc)"
            className="group relative z-10 flex h-24 w-24 flex-col items-center justify-center gap-1 rounded-full border border-white/15 bg-[#111116] text-white shadow-[0_0_40px_-8px_rgba(128,87,227,0.5)] hover:border-[#8057E3] hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8057E3]"
          >
            <div className="relative flex items-center justify-center">
              <BrandLogo
                size="md"
                alt={appName}
                className="transition-opacity duration-150 group-hover:opacity-15"
              />
              <X className="h-5 w-5 text-white absolute opacity-0 group-hover:opacity-100 transition-opacity duration-150" />
            </div>
            <span className="text-[10px] font-semibold tracking-wider uppercase text-zinc-400 group-hover:text-white transition-colors">
              <span className="group-hover:hidden">Ecossistema</span>
              <span className="hidden group-hover:inline">Fechar</span>
            </span>
          </button>

          {/* Trigonometrically Distributed Ecosystem App Nodes */}
          {validApps.map(({ app, safeUrl }, index) => {
            const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
            const x = Math.round(Math.cos(angle) * orbitRadius);
            const y = Math.round(Math.sin(angle) * orbitRadius);
            const CategoryIcon = getCategoryIcon(app.category);

            return (
              <a
                key={app.id}
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                title={app.description ? `${app.name} — ${app.description}` : app.name}
                aria-label={`Abrir ${app.name} em nova aba`}
                style={{
                  left: '50%',
                  top: '50%',
                  transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`,
                }}
                className="group absolute z-10 flex h-[88px] w-[88px] flex-col items-center justify-center gap-1.5 rounded-full border border-white/10 bg-[#111116] px-2 text-center shadow-xl hover:border-[#8057E3] hover:shadow-[0_0_26px_-4px_rgba(128,87,227,0.65)] hover:scale-105 active:scale-95 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8057E3]"
              >
                {/* External Link Hint Badge */}
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#0A0A0E] border border-white/10 text-zinc-400 opacity-0 group-hover:opacity-100 group-hover:text-[#c4aefb] transition-opacity duration-150"
                >
                  <ExternalLink className="h-2.5 w-2.5" />
                </span>

                {/* App Emblem */}
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full text-white shrink-0 ring-1 ring-white/15 transition-transform duration-200 group-hover:scale-105"
                  style={{
                    backgroundColor: app.color,
                    boxShadow: `0 0 16px -2px ${app.color}88`,
                  }}
                >
                  <CategoryIcon className="h-4 w-4" aria-hidden="true" />
                </span>

                {/* App Short Name */}
                <span className="w-full truncate text-[11px] font-medium leading-tight text-zinc-200 group-hover:text-white">
                  {app.name}
                </span>
              </a>
            );
          })}
        </div>

        {/* Empty State or Subtle Manage Footer */}
        <div className="mt-2 flex flex-col items-center gap-2.5">
          {count === 0 && (
            <p className="text-xs text-zinc-400 text-center max-w-xs">
              Nenhuma aplicação cadastrada no Ecossistema ainda.
            </p>
          )}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                setEcosystemManagerOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#111116] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:border-[#8057E3]/70 hover:text-white hover:bg-[#191922] transition-colors cursor-pointer"
            >
              {count === 0 ? (
                <>
                  <Plus className="h-3.5 w-3.5 text-[#8057E3]" />
                  <span>Adicionar ao Ecossistema</span>
                </>
              ) : (
                <>
                  <Settings className="h-3.5 w-3.5 text-[#8057E3]" />
                  <span>Gerenciar Ecossistema ({count})</span>
                </>
              )}
            </button>
          </div>
          <span className="text-[10px] text-zinc-500">
            Clique fora ou pressione ESC para fechar
          </span>
        </div>
      </div>
    </div>
  );
};
