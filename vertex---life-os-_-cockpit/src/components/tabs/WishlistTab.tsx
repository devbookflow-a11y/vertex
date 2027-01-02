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

const PRIORITY_DOT_COLOR: Record<WishlistPriority, string> = {
  high: '#FB7185',
  medium: '#F9D354',
  low: 'var(--text-muted)',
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
    const totalCount = state.wishlist.length;
    const filteredValue = filteredItems.reduce((sum, i) => sum + (i.estimatedPrice ?? 0), 0);
    const pendingItems = state.wishlist.filter((i) => !i.acquired);
    const acquiredItems = state.wishlist.filter((i) => i.acquired);
    const pendingCount = pendingItems.length;
    const acquiredCount = acquiredItems.length;
    const totalPendingValue = pendingItems.reduce((sum, i) => sum + (i.estimatedPrice ?? 0), 0);
    const acquiredValue = acquiredItems.reduce((sum, i) => sum + (i.estimatedPrice ?? 0), 0);
    return {
      totalCount,
      filteredValue,
      pendingCount,
      acquiredCount,
      totalPendingValue,
      acquiredValue,
    };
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
    <div className="space-y-6">
      {/* Header Row */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-widest text-[var(--text-muted)]">
            PLANEJAMENTO & CONSUMO
          </p>
          <h1 className="hero-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)]">
            Lista de Desejos
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] whitespace-normal break-words leading-snug">
            Centralize compras, livros, cursos e experiências com intencionalidade e orçamento claro.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all min-h-[38px] shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Novo Item</span>
        </button>
      </header>

      {/* Top KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Total de Itens
            </span>
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
              aria-hidden="true"
            />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)]">
            {totals.totalCount}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {totals.pendingCount} pendentes • {filteredItems.length} no filtro
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Valor Estimado (Filtro)
            </span>
            <ShoppingBag className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[var(--text-main)] whitespace-normal break-words">
            {formatCurrencyBRL(totals.filteredValue)}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            Pendentes: {formatCurrencyBRL(totals.totalPendingValue)}
          </p>
        </div>

        <div className="bento rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Adquiridos
            </span>
            <span
              className="h-1.5 w-1.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--lime)' }}
              aria-hidden="true"
            />
          </div>
          <div
            className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums"
            style={{ color: totals.acquiredCount > 0 ? 'var(--lime)' : 'var(--text-main)' }}
          >
            {totals.acquiredCount}
          </div>
          <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
            {formatCurrencyBRL(totals.acquiredValue)} conquistados
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="bento rounded-2xl p-4 sm:p-5 space-y-3">
        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
              categoryFilter === 'all'
                ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40 font-semibold'
                : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
            }`}
          >
            Todas categorias
          </button>
          {WISHLIST_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(categoryFilter === cat.id ? 'all' : cat.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                categoryFilter === cat.id
                  ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40 font-semibold'
                  : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)] hover:border-[var(--card-hover)]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Priority + Status Switchers */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-[var(--card-border)]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'high', 'medium', 'low'] as const).map((prio) => {
              const active = priorityFilter === prio;
              return (
                <button
                  key={prio}
                  type="button"
                  onClick={() => setPriorityFilter(prio)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium border transition-colors ${
                    active
                      ? 'bg-[var(--accent-tint)] text-[var(--accent)] border-[var(--accent)]/40 font-semibold'
                      : 'bg-transparent text-[var(--text-muted)] border-[var(--card-border)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {prio !== 'all' && (
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: PRIORITY_DOT_COLOR[prio] }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{prio === 'all' ? 'Todas prioridades' : WISHLIST_PRIORITY_LABELS[prio]}</span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)]">
            {([
              { id: 'pending', label: 'Desejados' },
              { id: 'acquired', label: 'Adquiridos' },
              { id: 'all', label: 'Todos' },
            ] as const).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  statusFilter === st.id
                    ? 'bg-[var(--accent-tint)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Wishlist Bento Grid */}
      {filteredItems.length === 0 ? (
        <button
          type="button"
          onClick={openCreateModal}
          className="bento w-full rounded-2xl border-dashed p-10 text-center hover:border-[var(--accent)] transition-colors space-y-2"
        >
          <Gift className="h-7 w-7 text-[var(--text-muted)] mx-auto opacity-60" />
          <p className="text-sm font-semibold text-[var(--text-main)]">
            Nenhum item corresponde aos filtros atuais
          </p>
          <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-snug max-w-md mx-auto">
            Adicione um item planejado com prioridade, valor estimado e link direto.
          </p>
        </button>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {filteredItems.map((item) => {
            const safeUrl = formatSafeUrl(item.url);
            const prioDot = PRIORITY_DOT_COLOR[item.priority];

            return (
              <article
                key={item.id}
                className={`bento rounded-2xl p-5 flex flex-col justify-between gap-4 h-auto ${
                  item.acquired ? 'opacity-80' : ''
                }`}
              >
                <div className="space-y-3 min-w-0">
                  {/* Top Metadata: 6px Priority Dot + Category + Edit */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-muted)] min-w-0">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-main)] shrink-0">
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.acquired ? 'var(--lime)' : prioDot }}
                          aria-hidden="true"
                        />
                        {item.acquired
                          ? 'Adquirido'
                          : `Prioridade ${WISHLIST_PRIORITY_LABELS[item.priority]}`}
                      </span>
                      <span aria-hidden="true">•</span>
                      <span className="whitespace-normal break-words">
                        {getCategoryLabel(item.category)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label={`Editar ${item.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-[var(--text-muted)] hover:border-[var(--card-border)] hover:text-[var(--text-main)] transition-colors shrink-0"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Full Title & Notes */}
                  <div className="space-y-1.5">
                    <h2
                      className={`text-[15px] font-semibold whitespace-normal break-words leading-snug ${
                        item.acquired
                          ? 'line-through text-[var(--text-muted)]'
                          : 'text-[var(--text-main)]'
                      }`}
                    >
                      {item.title}
                    </h2>

                    {item.notes && (
                      <p className="text-xs text-[var(--text-muted)] whitespace-normal break-words leading-relaxed">
                        {item.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Price + Link + Toggle Acquired */}
                <div className="space-y-3 pt-3 border-t border-[var(--card-border)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-base font-semibold text-[var(--text-main)] tabular-nums">
                      {item.estimatedPrice !== undefined
                        ? formatCurrencyBRL(item.estimatedPrice)
                        : 'Sem valor'}
                    </span>

                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--card-border)] px-2.5 py-1 text-xs font-medium text-[var(--accent)] hover:border-[var(--accent)] transition-colors shrink-0"
                      >
                        <ExternalLink className="h-3 w-3 shrink-0" />
                        <span>Ver link</span>
                      </a>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleWishlistAcquired(item.id)}
                    style={
                      item.acquired
                        ? {
                            borderColor: 'color-mix(in srgb, var(--lime) 45%, transparent)',
                            backgroundColor: 'color-mix(in srgb, var(--lime) 12%, transparent)',
                            color: 'var(--lime)',
                          }
                        : undefined
                    }
                    className={`w-full flex items-center justify-center gap-1.5 rounded-xl py-2 px-3 text-xs font-medium border transition-colors min-h-[36px] ${
                      item.acquired
                        ? ''
                        : 'border-[var(--card-border)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:border-[var(--accent)] hover:bg-[var(--accent-tint)] hover:text-[var(--accent)]'
                    }`}
                  >
                    {item.acquired ? (
                      <>
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span>Adquirido</span>
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>Marcar como Adquirido</span>
                      </>
                    )}
                  </button>
                </div>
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
              className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[40px] rounded-xl border border-[var(--card-border)] dark:border-white/10 bg-transparent px-4 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:bg-[var(--bg-surface)] hover:text-foreground transition-colors shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="wishlist-item-form"
              disabled={!formTitle.trim()}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-xl bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-xs hover:opacity-95 active:scale-[0.98] disabled:opacity-40 transition-all shrink-0 cursor-pointer"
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
                  className={`rounded-xl px-3 py-1.5 min-h-[38px] text-xs font-medium border transition-colors cursor-pointer ${
                    formCategory === cat.id
                      ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                      : 'bg-[var(--bg-surface)] text-muted-foreground border-[var(--card-border)] dark:border-white/10 hover:text-foreground hover:border-[var(--card-hover)]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel>Prioridade</FieldLabel>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface)] p-1 border border-[var(--card-border)] dark:border-white/10">
                {(['high', 'medium', 'low'] as WishlistPriority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setFormPriority(p)}
                    className={`rounded-lg py-1.5 min-h-[36px] text-xs font-medium transition-colors cursor-pointer ${
                      formPriority === p
                        ? 'bg-card text-foreground border border-[var(--card-border)] shadow-xs font-semibold'
                        : 'text-muted-foreground hover:text-foreground border border-transparent'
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
                className="font-mono tabular-nums"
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
