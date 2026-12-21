import React, { useState } from 'react';
import { ExternalLink, Pencil, Plus, Sparkles } from 'lucide-react';
import { usePlanner } from '../context/PlannerContext';
import {
  ECOSYSTEM_CATEGORY_LABELS,
  ECOSYSTEM_COLOR_PRESETS,
  EcosystemApp,
  EcosystemCategory,
  formatSafeUrl,
} from '../types/planner';
import { ResponsiveSheet } from './ui/ResponsiveSheet';
import {
  DeepLinkInput,
  FieldLabel,
  TactileInput,
  TwoStepDeleteButton,
} from './ui/TactileFormControls';

const CATEGORIES: EcosystemCategory[] = ['work', 'finance', 'life', 'other'];

export const EcosystemManagerModal: React.FC = () => {
  const {
    state,
    ecosystemManagerOpen,
    setEcosystemManagerOpen,
    addEcosystemApp,
    updateEcosystemApp,
    deleteEcosystemApp,
  } = usePlanner();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<EcosystemCategory>('work');
  const [color, setColor] = useState<string>('#8057E3');

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setUrl('');
    setDescription('');
    setCategory('work');
    setColor('#8057E3');
  };

  const startEdit = (app: EcosystemApp) => {
    setEditingId(app.id);
    setName(app.name);
    setUrl(app.url);
    setDescription(app.description ?? '');
    setCategory(app.category);
    setColor(app.color);
  };

  const handleClose = () => {
    resetForm();
    setEcosystemManagerOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) return;

    if (editingId) {
      updateEcosystemApp(editingId, {
        name: name.trim(),
        url: url.trim(),
        description: description.trim() || undefined,
        category,
        color,
      });
    } else {
      addEcosystemApp({
        name: name.trim(),
        url: url.trim(),
        description: description.trim() || undefined,
        category,
        color,
      });
    }
    resetForm();
  };

  return (
    <ResponsiveSheet
      open={ecosystemManagerOpen}
      onClose={handleClose}
      title="Dock do Ecossistema"
      subtitle="Configure atalhos diretos para seus sistemas externos (Class OS, FinFlow, BookFlow...)"
      maxWidthClass="md:max-w-lg"
      footer={
        <>
          <button
            type="button"
            onClick={editingId ? resetForm : handleClose}
            className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
          >
            {editingId ? 'Cancelar Edição' : 'Fechar'}
          </button>
          <button
            type="submit"
            form="ecosystem-app-form"
            disabled={!name.trim() || !url.trim()}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-colors shrink-0"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>{editingId ? 'Salvar Alterações' : 'Adicionar ao Ecossistema'}</span>
          </button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Existing Apps List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Sistemas configurados ({state.ecosystemApps.length})
            </span>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-primary hover:underline"
              >
                + Novo atalho
              </button>
            )}
          </div>

          {state.ecosystemApps.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-secondary/40 p-5 text-center">
              <Sparkles className="h-5 w-5 text-muted-foreground mx-auto mb-1.5" />
              <p className="text-xs font-medium text-foreground">Nenhum sistema no Dock ainda</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Adicione seus aplicativos abaixo para acessá-los pela Sidebar, Menu Mobile e ⌘K.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {state.ecosystemApps.map((app) => {
                const safeUrl = formatSafeUrl(app.url);
                const isEditing = editingId === app.id;
                return (
                  <div
                    key={app.id}
                    className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition-colors ${
                      isEditing
                        ? 'border-primary/50 bg-[var(--primary-soft)]/50'
                        : 'border-border bg-secondary/55 hover:bg-accent/50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: app.color,
                          boxShadow: `0 0 8px ${app.color}99`,
                        }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-foreground truncate">
                            {app.name}
                          </span>
                          <span className="rounded bg-card border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground shrink-0">
                            {ECOSYSTEM_CATEGORY_LABELS[app.category]}
                          </span>
                        </div>
                        {app.description && (
                          <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {app.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Abrir ${app.name}`}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-primary transition-colors"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => startEdit(app)}
                        aria-label={`Editar ${app.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <TwoStepDeleteButton
                        onConfirmDelete={() => {
                          if (editingId === app.id) resetForm();
                          deleteEcosystemApp(app.id);
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Add / Edit Form */}
        <form
          id="ecosystem-app-form"
          onSubmit={handleSubmit}
          className="space-y-3.5 pt-4 border-t border-border"
        >
          <p className="text-xs font-semibold text-foreground">
            {editingId ? 'Editar sistema selecionado' : 'Adicionar novo sistema ao Dock'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="eco-name-input" required>
                Nome do app
              </FieldLabel>
              <TactileInput
                id="eco-name-input"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Class OS, FinFlow..."
              />
            </div>

            <div>
              <FieldLabel htmlFor="eco-desc-input">Descrição curta (opcional)</FieldLabel>
              <TactileInput
                id="eco-desc-input"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex.: Gestão de aulas e turmas"
              />
            </div>
          </div>

          <div>
            <FieldLabel required>URL de acesso</FieldLabel>
            <DeepLinkInput value={url} onChange={setUrl} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel>Categoria</FieldLabel>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1 border border-input">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-lg py-1.5 px-2 text-[11px] font-medium transition-colors truncate ${
                      category === cat
                        ? 'bg-card text-foreground border border-border shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {ECOSYSTEM_CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <FieldLabel>Cor do ponto luminoso</FieldLabel>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {ECOSYSTEM_COLOR_PRESETS.map((preset) => {
                  const selected = color.toLowerCase() === preset.hex.toLowerCase();
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => setColor(preset.hex)}
                      title={preset.label}
                      aria-label={`Cor ${preset.label}`}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-all ${
                        selected
                          ? 'border-foreground bg-secondary scale-105'
                          : 'border-border bg-card hover:border-input'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{
                          backgroundColor: preset.hex,
                          boxShadow: selected ? `0 0 10px ${preset.hex}` : 'none',
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

        </form>
      </div>
    </ResponsiveSheet>
  );
};
