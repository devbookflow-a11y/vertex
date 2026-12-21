import React, { useMemo, useState } from 'react';
import {
  Gift,
  Plus,
  ExternalLink,
  Check,
  Pencil,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { usePlanner } from '../../context/PlannerContext';
import {
  WISHLIST_CATEGORIES,
  WISHLIST_PRIORITY_LABELS,
  WishlistCategory,
  WishlistItem,
  WishlistPriority,
  formatCurrencyBRL,
  formatSafeUrl,
} from '../../types/planner';
import { ResponsiveSheet } from '../ui/ResponsiveSheet';
import {
  DeepLinkInput,
  FieldLabel,
  TactileInput,
  TwoStepDeleteButton,
} from '../ui/TactileFormControls';

const SURFACE_CARD =
  'rounded-2xl border border-border bg-card text-card-foreground transition-colors duration-150';

const PRIORITY_STYLE: Record<WishlistPriority, string> = {
  high: 'text-rose-500 dark:text-rose-400',
  medium: 'text-warning',
  low: 'text-muted-foreground',
};

export const WishlistTab: React.FC = () => {
  const {
    state,
    addWishlistItem,
    updateWishlistItem,
    deleteWishlistItem,
    toggleWishlistAcquired,
  } = usePlanner();

  const [categoryFilter, setCategoryFilter] = useState<WishlistCategory | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<WishlistPriority | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'pending' | 'acquired' | 'all'>('pending');

  // Create / Edit Wishlist Sheet
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WishlistItem | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<WishlistCategory>('setup_tech');
  const [formPriority, setFormPriority] = useState<WishlistPriority>('medium');
  const [formPrice, setFormPrice] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formNotes, setFormNotes] = useState('');

  const filteredItems = useMemo(() => {
    return state.wishlist.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (priorityFilter !== 'all' && item.priority !== priorityFilter) return false;
      if (statusFilter === 'pending' && item.acquired) return false;
      if (statusFilter === 'acquired' && !item.acquired) return false;
      return true;
    });
  }, [state.wishlist, categoryFilter, priorityFilter, statusFilter]);

  const totals = useMemo(() => {
    const filteredValue = filteredItems.reduce((sum, i) => sum + (i.estimatedPrice ?? 0), 0);
    const pendingCount = state.wishlist.filter((i) => !i.acquired).length;
    const acquiredCount = state.wishlist.filter((i) => i.acquired).length;
    return { filteredValue, pendingCount, acquiredCount };
  }, [filteredItems, state.wishlist]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFormTitle('');
    setFormCategory(categoryFilter === 'all' ? 'setup_tech' : categoryFilter);
    setFormPriority(priorityFilter === 'all' ? 'medium' : priorityFilter);
    setFormPrice('');
    setFormUrl('');
    setFormNotes('');
    setModalOpen(true);
  };

  const openEditModal = (item: WishlistItem) => {
    setEditingItem(item);
    setFormTitle(item.title);
    setFormCategory(item.category);
    setFormPriority(item.priority);
    setFormPrice(item.estimatedPrice !== undefined ? String(item.estimatedPrice) : '');
    setFormUrl(item.url ?? '');
    setFormNotes(item.notes ?? '');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const parsedPrice = formPrice.trim()
      ? Number(formPrice.replace(',', '.'))
      : undefined;
    const validPrice =
      parsedPrice !== undefined && Number.isFinite(parsedPrice) && parsedPrice >= 0
        ? parsedPrice
        : undefined;

    if (editingItem) {
      updateWishlistItem(editingItem.id, {
        title: formTitle.trim(),
        category: formCategory,
        priority: formPriority,
        estimatedPrice: validPrice,
        url: formUrl.trim() || undefined,
        notes: formNotes.trim() || undefined,
      });
    } else {
      addWishlistItem({
        title: formTitle.trim(),
        category: formCategory,
        priority: formPriority,
        estimatedPrice: validPrice,
        url: formUrl.trim() || undefined,
        notes: formNotes.trim() || undefined,
      });
    }
    setModalOpen(false);
  };

  const getCategoryLabel = (cat: WishlistCategory) =>
    WISHLIST_CATEGORIES.find((c) => c.id === cat)?.label ?? cat;

  return (
    <div className="space-y-5">
      {/* Header & Discrete Budget Totalizer */}
      <section className={`${SURFACE_CARD} p-4 sm:p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-semibold tracking-tight text-foreground">
              Lista de Desejos Planejada
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Centralize compras, livros, cursos e experiências com intencionalidade
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary-hover transition-colors min-h-[36px] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Novo Item</span>
          </button>
        </div>

        {/* Discrete Totalizer Strip */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-border bg-secondary/70 p-3">
            <span className="block text-[11px] text-muted-foreground">Total estimado (filtro)</span>
            <p className="mt-1 text-base sm:text-lg font-semibold text-foreground tabular-nums truncate">
              {formatCurrencyBRL(totals.filteredValue)}
            </p>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'itens'}
            </span>
          </div>

          <div className="rounded-xl border border-border bg-secondary/70 p-3">
            <span className="block text-[11px] text-muted-foreground">Planejados</span>
            <p className="mt-1 text-base sm:text-lg font-semibold text-foreground tabular-nums">
              {totals.pendingCount}
            </p>
            <span className="text-[11px] text-muted-foreground">na fila</span>
          </div>

          <div className="rounded-xl border border-border bg-secondary/70 p-3">
            <span className="block text-[11px] text-muted-foreground">Conquistados</span>
            <p className="mt-1 text-base sm:text-lg font-semibold text-success tabular-nums">
              {totals.acquiredCount}
            </p>
            <span className="text-[11px] text-muted-foreground">adquiridos</span>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          {/* Category Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === 'all'
                  ? 'bg-foreground text-background border-foreground'
                  : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
              }`}
            >
              Todas
            </button>
            {WISHLIST_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat.id
                    ? 'bg-[var(--primary-soft)] text-primary border-primary/40'
                    : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Priority + Status Switchers */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-0.5 rounded-lg bg-muted p-0.5 border border-border/60">
              {(['all', 'high', 'medium', 'low'] as const).map((prio) => (
                <button
                  key={prio}
                  type="button"
                  onClick={() => setPriorityFilter(prio)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    priorityFilter === prio
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {prio === 'all' ? 'Prioridade' : WISHLIST_PRIORITY_LABELS[prio]}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-0.5 rounded-lg bg-muted p-0.5 border border-border/60">
              {([
                { id: 'pending', label: 'Desejados' },
                { id: 'acquired', label: 'Conquistados' },
                { id: 'all', label: 'Todos' },
              ] as const).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    statusFilter === st.id
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Wishlist Grid */}
      {filteredItems.length === 0 ? (
        <button
          type="button"
          onClick={openCreateModal}
          className="w-full rounded-2xl border border-dashed border-border bg-card p-8 text-center hover:border-primary/50 transition-colors"
        >
          <Gift className="h-7 w-7 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm font-semibold text-foreground">
            Nenhum item corresponde aos filtros atuais
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Adicione um item planejado com valor estimado e link direto.
          </p>
        </button>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
          {filteredItems.map((item) => {
            const safeUrl = formatSafeUrl(item.url);
            return (
              <article
                key={item.id}
                className={`${SURFACE_CARD} p-4 flex flex-col gap-3 hover:bg-accent/20 ${
                  item.acquired ? 'border-success/40 opacity-85' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span>{getCategoryLabel(item.category)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${PRIORITY_STYLE[item.priority]}`}>
                        Prioridade {WISHLIST_PRIORITY_LABELS[item.priority]}
                      </span>
                    </div>
                    <h2
                      className={`mt-1 text-sm font-semibold leading-snug ${
                        item.acquired
                          ? 'line-through text-muted-foreground'
                          : 'text-foreground'
                      }`}
                    >
                      {item.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    aria-label={`Editar ${item.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground shrink-0"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>

                {item.notes && (
                  <p className="text-xs text-muted-foreground leading-relaxed">{item.notes}</p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-base font-semibold text-foreground tabular-nums">
                    {item.estimatedPrice !== undefined
                      ? formatCurrencyBRL(item.estimatedPrice)
                      : 'Sem valor'}
                  </span>

                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-primary hover:border-primary/40 transition-colors"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>Ver link</span>
                    </a>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => toggleWishlistAcquired(item.id)}
                  className={`w-full flex items-center justify-center gap-1.5 rounded-xl py-2 px-3 text-xs font-medium border transition-colors min-h-[36px] ${
                    item.acquired
                      ? 'bg-success-soft border-success/35 text-success hover:bg-success/20'
                      : 'bg-secondary border-border text-foreground hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  {item.acquired ? (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Conquistado / Adquirido</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Marcar como Conquistado</span>
                    </>
                  )}
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Wishlist Sheet */}
      <ResponsiveSheet
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Editar Desejo' : 'Novo Item na Lista de Desejos'}
        subtitle="Registre categoria, prioridade, preço estimado e link de referência"
        maxWidthClass="md:max-w-md"
        footer={
          <>
            {editingItem && (
              <div className="mr-auto">
                <TwoStepDeleteButton
                  onConfirmDelete={() => {
                    deleteWishlistItem(editingItem.id);
                    setModalOpen(false);
                  }}
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 sm:flex-none rounded-xl border border-input bg-transparent px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="wishlist-item-form"
              disabled={!formTitle.trim()}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover disabled:opacity-40 transition-all duration-150 shrink-0"
            >
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span>{editingItem ? 'Salvar Alterações' : 'Adicionar à Lista'}</span>
            </button>
          </>
        }
      >
        <form id="wishlist-item-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel htmlFor="wish-title-input" required>
              Item ou experiência
            </FieldLabel>
            <TactileInput
              id="wish-title-input"
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Ex.: Luminária de monitor LED, Curso..."
            />
          </div>

          <div>
            <FieldLabel>Categoria</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {WISHLIST_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setFormCategory(cat.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                    formCategory === cat.id
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background text-muted-foreground border-border hover:bg-accent hover:text-foreground'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Prioridade</FieldLabel>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 border border-border/60">
                {(['high', 'medium', 'low'] as WishlistPriority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setFormPriority(p)}
                    className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                      formPriority === p
                        ? 'bg-background text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {WISHLIST_PRIORITY_LABELS[p]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="wish-price-input">Valor estimado (R$)</FieldLabel>
              <TactileInput
                id="wish-price-input"
                type="number"
                step="0.01"
                min={0}
                value={formPrice}
                onChange={(e) => setFormPrice(e.target.value)}
                placeholder="0,00"
                className="tabular-nums"
              />
            </div>
          </div>

          <div>
            <FieldLabel>Link do produto / curso (Opcional)</FieldLabel>
            <DeepLinkInput
              value={formUrl}
              onChange={setFormUrl}
              placeholder="https://amazon.com.br/..."
            />
          </div>

          <div>
            <FieldLabel htmlFor="wish-notes-input">Notas / Motivo (Opcional)</FieldLabel>
            <TactileInput
              id="wish-notes-input"
              type="text"
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Por que isso vale o investimento?"
            />
          </div>

        </form>
      </ResponsiveSheet>
    </div>
  );
};
