import React, { useEffect, useRef, useState } from 'react';
import { Check, Moon, Palette, Sun } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { COLOR_THEMES, ColorThemeId } from '../types/planner';

interface ThemePaletteDotsProps {
  compact?: boolean;
  showLabels?: boolean;
  onSelect?: () => void;
}

export const ThemePaletteDots: React.FC<ThemePaletteDotsProps> = ({
  compact = false,
  showLabels = false,
  onSelect,
}) => {
  const { state, setColorTheme } = usePlanner();
  const isDark = state.settings.theme === 'dark';
  const activeColorTheme: ColorThemeId = state.settings.colorTheme ?? 'obsidian';

  if (showLabels) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="radiogroup" aria-label="Paleta de cores">
        {COLOR_THEMES.map((theme) => {
          const isSelected = activeColorTheme === theme.id;
          const swatchHex = isDark ? theme.darkHex : theme.lightHex;
          return (
            <button
              key={theme.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => {
                setColorTheme(theme.id);
                onSelect?.();
              }}
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-all duration-150 min-h-[38px] ${
                isSelected
                  ? 'border-primary/50 bg-[var(--primary-soft)] text-primary'
                  : 'border-border bg-background text-muted-foreground hover:bg-accent/60 hover:text-foreground'
              }`}
            >
              <span
                className="flex h-4 w-4 items-center justify-center rounded-full shrink-0 ring-1 ring-black/10 dark:ring-white/15"
                style={{ backgroundColor: swatchHex }}
                aria-hidden="true"
              >
                {isSelected && (
                  <Check
                    className={`h-2.5 w-2.5 stroke-[3] ${
                      isDark && theme.id === 'corporate' ? 'text-slate-900' : 'text-white'
                    }`}
                  />
                )}
              </span>
              <span className="truncate">{theme.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={`flex items-center ${compact ? 'justify-between gap-1' : 'gap-2'}`}
      role="radiogroup"
      aria-label="Paleta de cores do tema"
    >
      {COLOR_THEMES.map((theme) => {
        const isSelected = activeColorTheme === theme.id;
        const swatchHex = isDark ? theme.darkHex : theme.lightHex;
        return (
          <button
            key={theme.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={`Tema ${theme.label}`}
            title={`Tema ${theme.label}`}
            onClick={() => {
              setColorTheme(theme.id);
              onSelect?.();
            }}
            className={`group relative flex items-center justify-center rounded-full transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 ${
              compact ? 'h-6 w-6' : 'h-7 w-7'
            } ${isSelected ? 'scale-110' : 'hover:scale-105'}`}
          >
            <span
              className={`flex items-center justify-center rounded-full transition-all duration-150 ${
                compact ? 'h-4.5 w-4.5' : 'h-5 w-5'
              } ${
                isSelected
                  ? 'ring-2 ring-offset-2 ring-offset-sidebar ring-primary'
                  : 'ring-1 ring-black/10 dark:ring-white/15 opacity-85 group-hover:opacity-100'
              }`}
              style={{ backgroundColor: swatchHex }}
            >
              {isSelected && (
                <Check
                  className={`h-2.5 w-2.5 stroke-[3] ${
                    isDark && theme.id === 'corporate' ? 'text-slate-900' : 'text-white'
                  }`}
                />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
};

/**
 * Compact mobile header popover allowing instant switching between the 7 Class OS palettes + Light/Dark mode.
 */
export const MobileThemePopover: React.FC = () => {
  const { state, toggleTheme } = usePlanner();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const isDark = state.settings.theme === 'dark';
  const activeColorTheme: ColorThemeId = state.settings.colorTheme ?? 'obsidian';
  const currentMeta = COLOR_THEMES.find((t) => t.id === activeColorTheme) ?? COLOR_THEMES[0];
  const currentHex = isDark ? currentMeta.darkHex : currentMeta.lightHex;

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative md:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Selecionar tema de cores"
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-input bg-secondary text-foreground hover:bg-accent transition-colors shrink-0"
      >
        <span
          className="h-4 w-4 rounded-full ring-1 ring-black/15 dark:ring-white/25"
          style={{ backgroundColor: currentHex }}
        />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-input bg-popover text-popover-foreground p-3.5 shadow-xl z-50 space-y-3 animate-fade-in">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
              <Palette className="h-3.5 w-3.5 text-primary" />
              Tema ({currentMeta.label})
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1 rounded-lg border border-input bg-secondary px-2 py-1 text-[11px] font-medium text-foreground hover:bg-accent transition-colors"
            >
              {isDark ? <Sun className="h-3 w-3 text-warning" /> : <Moon className="h-3 w-3" />}
              <span>{isDark ? 'Claro' : 'Escuro'}</span>
            </button>
          </div>
          <ThemePaletteDots compact onSelect={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
};
