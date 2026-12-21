import React, { useEffect, useRef, useState } from 'react';
import { Plus, Send, Inbox, CalendarRange, Target } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import { PillarId, getTodayDayOfWeek } from '../types/planner';
import { ResponsiveSheet } from './ui/ResponsiveSheet';
import {
  DeepLinkInput,
  DurationSelector,
  FieldLabel,
  PillarSelector,
  TactileInput,
} from './ui/TactileFormControls';

type CaptureDestination = 'inbox' | 'week' | 'today';

export const QuickCaptureSheet: React.FC = () => {
  const {
    quickCaptureOpen,
    setQuickCaptureOpen,
    addInboxItem,
    addTask,
    top3Slots,
  } = usePlanner();

  const [text, setText] = useState('');
  const [pillar, setPillar] = useState<PillarId | null>(null);
  const [destination, setDestination] = useState<CaptureDestination>('inbox');
  const [duration, setDuration] = useState<number>(30);
  const [externalUrl, setExternalUrl] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filledTop3 = top3Slots.filter(Boolean).length;
  const top3Full = filledTop3 >= 3;

  // Global keyboard shortcut: N (outside text inputs) opens Quick Capture; Ctrl+K / Cmd+K is owned by CommandPalette
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (
        !isEditable &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'n'
      ) {
        e.preventDefault();
        setQuickCaptureOpen(true);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [setQuickCaptureOpen]);

  useEffect(() => {
    if (quickCaptureOpen) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 70);
      return () => window.clearTimeout(timer);
    }
  }, [quickCaptureOpen]);

  const resetForm = () => {
    setText('');
    setPillar(null);
    setDestination('inbox');
    setDuration(30);
    setExternalUrl('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    if (destination === 'inbox') {
      addInboxItem(trimmed, pillar);
      resetForm();
      setQuickCaptureOpen(false);
      return;
    }

    const res = addTask({
      title: trimmed,
      pillar: pillar ?? 'focus',
      durationMinutes: duration,
      plannedDay: destination === 'today' ? getTodayDayOfWeek() : null,
      impact: destination === 'today' ? 'high' : 'medium',
      effort: duration <= 30 ? 'low' : 'medium',
      externalUrl: externalUrl.trim() || undefined,
      isTodayTop3: destination === 'today',
    });

    if (res.ok) {
      resetForm();
      setQuickCaptureOpen(false);
    }
  };

  return (
    <>
      {/* Smartphone (above BottomNav + safe area) & Tablet (bottom-right standard corner) Floating Quick Capture Button */}
      <button
        type="button"
        onClick={() => setQuickCaptureOpen(true)}
        aria-label="Captura rápida"
        className="lg:hidden fixed right-4 bottom-[calc(76px+env(safe-area-inset-bottom))] md:right-6 md:bottom-6 z-50 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_8px_24px_-4px_var(--primary)] hover:bg-primary-hover active:scale-95 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background cursor-pointer"
      >
        <Plus className="h-6 w-6 stroke-[2.25]" />
      </button>

      {/* Hybrid Bottom Sheet (Mobile) / Centered Modal (Desktop) */}
      <ResponsiveSheet
        open={quickCaptureOpen}
        onClose={() => setQuickCaptureOpen(false)}
        title="Captura Rápida"
        subtitle="Capture uma ideia ou tarefa em segundos e escolha o destino"
        headerRight={
          <kbd className="hidden md:inline-flex items-center rounded-md border border-input bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            ESC
          </kbd>
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => setQuickCaptureOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="quick-capture-form"
              disabled={!text.trim()}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover active:scale-[0.99] disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              <Send className="h-4 w-4 shrink-0" />
              <span>
                {destination === 'inbox'
                  ? 'Salvar na Inbox'
                  : destination === 'week'
                    ? 'Agendar na Semana'
                    : 'Promover ao Top 3'}
              </span>
            </button>
          </>
        }
      >
        <form id="quick-capture-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <FieldLabel htmlFor="quick-capture-input" required>
              O que está na sua mente?
            </FieldLabel>
            <TactileInput
              id="quick-capture-input"
              inputRef={inputRef}
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Digite uma ideia, tarefa ou lembrete..."
            />
          </div>

          {/* Visual Destination Toggle */}
          <div>
            <FieldLabel>Destino</FieldLabel>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1 border border-input">
              {([
                { id: 'inbox', label: 'Inbox', icon: Inbox, disabled: false },
                { id: 'week', label: 'Semana', icon: CalendarRange, disabled: false },
                {
                  id: 'today',
                  label: `Top 3 (${filledTop3}/3)`,
                  icon: Target,
                  disabled: top3Full,
                },
              ] as const).map((dest) => {
                const Icon = dest.icon;
                const active = destination === dest.id;
                return (
                  <button
                    key={dest.id}
                    type="button"
                    disabled={dest.disabled}
                    onClick={() => setDestination(dest.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-xs font-medium transition-all duration-150 whitespace-nowrap disabled:opacity-40 ${
                      active
                        ? dest.id === 'today'
                          ? 'bg-primary text-primary-foreground shadow-xs'
                          : 'bg-card text-foreground border border-border shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="tabular-nums">{dest.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tactile Pillar Selector */}
          <div>
            <FieldLabel>Pilar</FieldLabel>
            <PillarSelector
              value={pillar}
              onChange={setPillar}
              allowNone={destination === 'inbox'}
            />
          </div>

          {/* Duration & External Link when scheduling directly to Week or Top 3 */}
          {destination !== 'inbox' && (
            <div className="space-y-4 pt-1 animate-fade-in">
              <div>
                <FieldLabel>Duração estimada</FieldLabel>
                <DurationSelector value={duration} onChange={setDuration} />
              </div>

              <div>
                <FieldLabel>Link Externo (Opcional)</FieldLabel>
                <DeepLinkInput value={externalUrl} onChange={setExternalUrl} />
              </div>
            </div>
          )}
        </form>
      </ResponsiveSheet>
    </>
  );
};
