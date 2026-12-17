import React, { useEffect, useMemo, useState } from 'react';
import {
  CategoryItem,
  CurrencyCode,
  MovementType,
  PeriodId,
  Transaction,
} from '../types/ambar';
import {
  BS_PREFIX,
  compareTransactionsByDateDesc,
  formatCurrency,
  formatDateGroupLabel,
  formatNumberVE,
  formatSignedMovement,
  formatUSD,
  inferTransactionISODate,
  parseFormattedAmount,
} from '../utils/format';
import { MaterialIcon } from './MaterialIcon';
import { PeriodSelectorButton } from './PeriodSelectorButton';

interface HistoryViewProps {
  period: PeriodId;
  currency: CurrencyCode;
  hideAmounts: boolean;
  darkMode: boolean;
  bcvRate: number;
  categories: CategoryItem[];
  transactions: Transaction[];
  summary: {
    income: number;
    expense: number;
    saving: number;
  };
  initialSelectedId?: string | null;
  onSelectPeriod: (period: PeriodId) => void;
  onToggleDarkMode: () => void;
  onNavigateRegistro: () => void;
  onUpdateMovement: (
    id: string,
    patch: Partial<
      Pick<
        Transaction,
        | 'amount'
        | 'category'
        | 'note'
        | 'type'
        | 'recurring'
        | 'isoDate'
        | 'dateGroup'
      >
    >
  ) => void;
  onDeleteMovement: (id: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  period,
  currency,
  hideAmounts,
  darkMode,
  bcvRate,
  categories: customCategories,
  transactions,
  summary,
  initialSelectedId,
  onSelectPeriod,
  onToggleDarkMode,
  onNavigateRegistro,
  onUpdateMovement,
  onDeleteMovement,
}) => {
  const [filterType, setFilterType] = useState<'todos' | MovementType>('todos');
  const [filterCat, setFilterCat] = useState<string>('Todas');
  const [search, setSearch] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId || transactions[0]?.id || null
  );
  const [mobileModalOpen, setMobileModalOpen] = useState(false);

  const [editAmountStr, setEditAmountStr] = useState('0');
  const [editCat, setEditCat] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editRecurring, setEditRecurring] = useState(false);
  const [toast, setToast] = useState<{
    msg: string;
    tone: 'success' | 'error';
  } | null>(null);

  const showToast = (msg: string, tone: 'success' | 'error' = 'success') => {
    setToast({ msg, tone });
    window.setTimeout(() => setToast(null), 2200);
  };

  useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId]);

  const categories = useMemo(() => {
    const base = ['Todas'];
    const seen = new Set(base);
    for (const tx of transactions) {
      if (!seen.has(tx.category)) {
        seen.add(tx.category);
        base.push(tx.category);
      }
    }
    return base;
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        const matchType = filterType === 'todos' || tx.type === filterType;
        const matchCat = filterCat === 'Todas' || tx.category === filterCat;
        const matchQ =
          !q ||
          tx.category.toLowerCase().includes(q) ||
          tx.note.toLowerCase().includes(q);
        return matchType && matchCat && matchQ;
      })
      .sort(compareTransactionsByDateDesc);
  }, [transactions, filterType, filterCat, search]);

  const selectedTx = useMemo(() => {
    return (
      filtered.find((t) => t.id === selectedId) ||
      transactions.find((t) => t.id === selectedId) ||
      filtered[0] ||
      null
    );
  }, [filtered, transactions, selectedId]);

  useEffect(() => {
    if (selectedTx) {
      const hasDecimals = Math.round(selectedTx.amount * 100) % 100 !== 0;
      setEditAmountStr(
        `${BS_PREFIX} ${formatNumberVE(selectedTx.amount, hasDecimals ? 2 : 0)}`
      );
      setEditCat(selectedTx.category);
      setEditNote(selectedTx.note);
      const inferred = inferTransactionISODate(selectedTx);
      setEditDate(inferred !== '0000-00-00' ? inferred : '');
      setEditRecurring(selectedTx.recurring);
    }
  }, [selectedTx]);

  const grouped = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      const label = tx.isoDate ? formatDateGroupLabel(tx.isoDate) : tx.dateGroup;
      const list = map.get(label);
      if (list) list.push(tx);
      else map.set(label, [tx]);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const badgeStyle = (type: MovementType) => {
    if (type === 'ingreso')
      return 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg';
    if (type === 'ahorro')
      return 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg';
    return 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';
  };

  const amountColor = (type: MovementType) => {
    if (type === 'ingreso') return 'text-income-fg dark:text-dark-income-fg';
    if (type === 'ahorro') return 'text-saving-fg dark:text-dark-saving-fg';
    return 'text-light-on-surface dark:text-dark-on-surface';
  };

  const typeLabel = (type: MovementType) => {
    if (type === 'ingreso') return 'Ingreso';
    if (type === 'ahorro') return 'Ahorro';
    return 'Gasto';
  };

  const handleSaveEdit = (): boolean => {
    if (!selectedTx) return false;
    const parsedAmount = parseFormattedAmount(editAmountStr);
    if (parsedAmount <= 0) {
      showToast('Ingresa un monto mayor a 0', 'error');
      return false;
    }

    const nextIso = /^\d{4}-\d{2}-\d{2}$/.test(editDate)
      ? editDate
      : selectedTx.isoDate;
    const nextGroup = nextIso
      ? formatDateGroupLabel(nextIso)
      : selectedTx.dateGroup;

    onUpdateMovement(selectedTx.id, {
      amount: parsedAmount,
      category: editCat.trim() || selectedTx.category,
      note: editNote.trim() || selectedTx.note,
      isoDate: nextIso,
      dateGroup: nextGroup,
      recurring: editRecurring,
    });
    showToast('Cambios guardados', 'success');
    return true;
  };

  const handleDelete = () => {
    if (!selectedTx) return;
    onDeleteMovement(selectedTx.id);
    setSelectedId(null);
    setMobileModalOpen(false);
    showToast('Movimiento eliminado', 'success');
  };

  const clearFilters = () => {
    setFilterType('todos');
    setFilterCat('Todas');
    setSearch('');
  };

  return (
    <>
      {/* MOBILE VIEW (< lg) */}
      <div className="lg:hidden w-full max-w-md mx-auto flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-xs sm:gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm min-w-0">
            <button
              type="button"
              onClick={onNavigateRegistro}
              aria-label="Nuevo registro rápido"
              className="inline-flex shrink-0 items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface transition-colors hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              <MaterialIcon name="add" size={20} />
            </button>
            <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
              Movimientos
            </h1>
          </div>

          <div className="flex items-center gap-gutter-xs shrink-0">
            <PeriodSelectorButton
              period={period}
              onSelectPeriod={onSelectPeriod}
            />

            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-pressed={darkMode}
              aria-label={
                darkMode
                  ? 'Cambiar a modo claro'
                  : 'Cambiar a modo oscuro cálido'
              }
              className="inline-flex shrink-0 items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface transition-colors hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              <MaterialIcon
                name={darkMode ? 'light_mode' : 'bedtime'}
                size={20}
              />
            </button>
          </div>
        </header>

        {/* Compact Monthly Strip */}
        <section
          aria-label="Resumen del período"
          className="grid grid-cols-3 gap-gutter-xs sm:gap-gutter-sm"
        >
          <div className="min-w-0 rounded-lg bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg px-gutter-sm sm:px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm truncate">Ingresos</span>
            <span className="font-mono text-mono-md font-semibold tabular-nums truncate">
              {formatCurrency(summary.income, currency, hideAmounts)}
            </span>
          </div>
          <div className="min-w-0 rounded-lg bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg px-gutter-sm sm:px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm truncate">Gastos</span>
            <span className="font-mono text-mono-md font-semibold tabular-nums truncate">
              {formatCurrency(summary.expense, currency, hideAmounts)}
            </span>
          </div>
          <div className="min-w-0 rounded-lg bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg px-gutter-sm sm:px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm truncate">Ahorro</span>
            <span className="font-mono text-mono-md font-semibold tabular-nums truncate">
              {formatCurrency(summary.saving, currency, hideAmounts)}
            </span>
          </div>
        </section>

        {/* Filters */}
        <section className="flex flex-col gap-gutter-sm">
          <label className="flex flex-col w-full">
            <span className="sr-only">Buscar por nota o categoría</span>
            <div className="relative flex items-center">
              <MaterialIcon
                name="search"
                size={18}
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 pointer-events-none"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar nota o categoría..."
                className="w-full pl-10 pr-gutter-md py-gutter-sm rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </div>
          </label>

          {/* Type Tabs */}
          <div
            role="tablist"
            aria-label="Filtrar por tipo"
            className="grid grid-cols-4 gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container"
          >
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'gasto', label: 'Gastos' },
                { id: 'ingreso', label: 'Ingresos' },
                { id: 'ahorro', label: 'Ahorros' },
              ] as const
            ).map((tab) => {
              const active = filterType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilterType(tab.id)}
                  className={`py-gutter-xs px-gutter-sm rounded-full font-label text-label-sm transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Category Filter Chips */}
          <div className="flex flex-wrap items-center gap-gutter-xs">
            {categories.map((cat) => {
              const active = filterCat === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilterCat(cat)}
                  className={`inline-flex items-center px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </section>

        {/* Grouped List or Empty State */}
        {grouped.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-gutter-sm py-gutter-xl text-center">
            <MaterialIcon
              name="filter_list_off"
              size={32}
              className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
            />
            <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Sin movimientos
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs">
              No hay registros que coincidan con tu búsqueda o filtros actuales.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-gutter-xs min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-highest cursor-pointer"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {grouped.map(([groupName, items]) => (
              <section key={groupName} className="flex flex-col gap-gutter-xs">
                <h2 className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs">
                  {groupName}
                </h2>
                <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {items.map((tx) => (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(tx.id);
                        setMobileModalOpen(true);
                      }}
                      className="w-full text-left flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <div
                          className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center ${badgeStyle(tx.type)}`}
                        >
                          <MaterialIcon name={tx.icon} size={18} />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-gutter-xs">
                            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                              {tx.category}
                            </span>
                            {tx.recurring && (
                              <span className="font-label text-label-sm text-butter-fg dark:text-dark-butter-fg">
                                · Fijo
                              </span>
                            )}
                          </div>
                          <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            {tx.note} · {tx.time}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end shrink-0">
                        <span
                          className={`font-mono text-mono-md font-semibold tabular-nums ${amountColor(tx.type)}`}
                        >
                          {formatSignedMovement(
                            tx.amount,
                            tx.type,
                            currency,
                            hideAmounts
                          )}
                        </span>
                        <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {formatUSD(tx.amount, bcvRate, hideAmounts)}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Mobile Edit Sheet */}
      {mobileModalOpen && selectedTx && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm"
          onClick={() => setMobileModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant mx-auto" />
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Detalle y edición
              </h2>
              <span
                className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${badgeStyle(selectedTx.type)}`}
              >
                {typeLabel(selectedTx.type)}
              </span>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Monto (Bs.) · ≈{' '}
                {formatUSD(
                  parseFormattedAmount(editAmountStr),
                  bcvRate,
                  hideAmounts
                )}
              </span>
              <input
                type="text"
                value={editAmountStr}
                onChange={(e) => setEditAmountStr(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
              />
            </label>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Categoría
              </span>
              <input
                type="text"
                value={editCat}
                onChange={(e) => setEditCat(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
              <div className="flex flex-wrap gap-gutter-xs pt-gutter-xs">
                {customCategories
                  .filter((c) => c.type === selectedTx.type)
                  .map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setEditCat(c.name)}
                      className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm cursor-pointer ${
                        editCat === c.name
                          ? badgeStyle(selectedTx.type)
                          : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
              </div>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Nota
              </span>
              <input
                type="text"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Fecha
              </span>
              <input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>

            {toast && (
              <div
                role={toast.tone === 'error' ? 'alert' : 'status'}
                className={`flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-sm text-center ${
                  toast.tone === 'error'
                    ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25'
                    : 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
                }`}
              >
                <MaterialIcon
                  name={toast.tone === 'error' ? 'error' : 'check_circle'}
                  size={16}
                />
                <span>{toast.msg}</span>
              </div>
            )}

            <div className="flex flex-col gap-gutter-xs">
              <button
                type="button"
                onClick={() => {
                  if (handleSaveEdit()) {
                    window.setTimeout(() => setMobileModalOpen(false), 600);
                  }
                }}
                className="w-full min-h-[44px] px-gutter-lg py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
              >
                Guardar cambios
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="w-full min-h-[44px] px-gutter-lg py-gutter-sm rounded-full text-light-error dark:text-dark-error font-label text-label-lg hover:bg-light-error-container dark:hover:bg-dark-error-container cursor-pointer"
              >
                Eliminar movimiento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DESKTOP VIEW (>= lg) */}
      <section className="hidden lg:flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Historial de movimientos
          </h1>
          <div className="flex items-center gap-gutter-sm">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nota o categoría..."
              className="w-64 px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </div>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="inline-flex gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'gasto', label: 'Gastos' },
                { id: 'ingreso', label: 'Ingresos' },
                { id: 'ahorro', label: 'Ahorros' },
              ] as const
            ).map((tab) => {
              const active = filterType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            Mostrando {filtered.length} movimientos en {period}
          </span>
        </div>

        {/* Category Filter Row */}
        <div className="flex flex-wrap items-center gap-gutter-xs">
          {categories.map((cat) => {
            const active = filterCat === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setFilterCat(cat)}
                className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Left 7 cols: List */}
          <div className="lg:col-span-7 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-gutter-xl flex flex-col items-center justify-center gap-gutter-sm text-center">
                <MaterialIcon
                  name="filter_list_off"
                  size={32}
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                />
                <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Sin movimientos
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No hay registros que coincidan con tu búsqueda.
                </p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-sm cursor-pointer"
                >
                  Limpiar filtros
                </button>
              </div>
            ) : (
              filtered.map((tx) => {
                const isSelected = selectedTx?.id === tx.id;
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => setSelectedId(tx.id)}
                    className={`w-full text-left px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-light-surface-container dark:bg-dark-surface-container'
                        : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                    }`}
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span
                        className={`w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center ${badgeStyle(tx.type)}`}
                      >
                        <MaterialIcon name={tx.icon} size={17} />
                      </span>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-gutter-xs">
                          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {tx.category}
                          </span>
                          {tx.recurring && (
                            <span className="font-label text-label-sm text-butter-fg dark:text-dark-butter-fg">
                              · Fijo
                            </span>
                          )}
                        </div>
                        <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {tx.note} ·{' '}
                          {tx.isoDate
                            ? formatDateGroupLabel(tx.isoDate)
                            : tx.dateGroup}{' '}
                          · {tx.time}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end shrink-0">
                      <span
                        className={`font-mono text-mono-md font-semibold tabular-nums ${amountColor(tx.type)}`}
                      >
                        {formatSignedMovement(
                          tx.amount,
                          tx.type,
                          currency,
                          hideAmounts
                        )}
                      </span>
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {formatUSD(tx.amount, bcvRate, hideAmounts)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right 5 cols: Detalle y edición */}
          <div className="lg:col-span-5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Detalle y edición
              </h2>
              {selectedTx && (
                <span
                  className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${badgeStyle(selectedTx.type)}`}
                >
                  {typeLabel(selectedTx.type)}
                </span>
              )}
            </div>

            {selectedTx ? (
              <>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Monto (Bs.) · ≈{' '}
                    {formatUSD(
                      parseFormattedAmount(editAmountStr),
                      bcvRate,
                      hideAmounts
                    )}
                  </span>
                  <input
                    type="text"
                    value={editAmountStr}
                    onChange={(e) => setEditAmountStr(e.target.value)}
                    className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Categoría
                  </span>
                  <input
                    type="text"
                    value={editCat}
                    onChange={(e) => setEditCat(e.target.value)}
                    className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-gutter-xs pt-gutter-xs">
                    {customCategories
                      .filter((c) => c.type === selectedTx.type)
                      .map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setEditCat(c.name)}
                          className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm cursor-pointer ${
                            editCat === c.name
                              ? badgeStyle(selectedTx.type)
                              : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }`}
                        >
                          {c.name}
                        </button>
                      ))}
                  </div>
                </div>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Nota
                  </span>
                  <input
                    type="text"
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Fecha
                  </span>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <div className="flex items-center justify-between px-gutter-xs py-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Movimiento fijo mensual
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={editRecurring}
                    onClick={() => setEditRecurring((r) => !r)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                      editRecurring
                        ? 'bg-light-primary dark:bg-dark-primary'
                        : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full transition-transform ${
                        editRecurring
                          ? 'translate-x-6 bg-light-on-primary dark:bg-dark-on-primary'
                          : 'translate-x-1 bg-light-on-surface-variant dark:bg-dark-on-surface-variant'
                      }`}
                    />
                  </button>
                </div>

                {toast && (
                  <div
                    role={toast.tone === 'error' ? 'alert' : 'status'}
                    className={`flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full font-label text-label-sm text-center ${
                      toast.tone === 'error'
                        ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25'
                        : 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
                    }`}
                  >
                    <MaterialIcon
                      name={toast.tone === 'error' ? 'error' : 'check_circle'}
                      size={16}
                    />
                    <span>{toast.msg}</span>
                  </div>
                )}

                <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    className="w-full min-h-[44px] px-gutter-lg py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container dark:hover:text-dark-on-primary-container transition-colors cursor-pointer"
                  >
                    Guardar cambios
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="w-full min-h-[44px] px-gutter-lg py-gutter-sm rounded-full text-light-error dark:text-dark-error font-label text-label-lg hover:bg-light-error-container dark:hover:bg-dark-error-container transition-colors cursor-pointer"
                  >
                    Eliminar movimiento
                  </button>
                </div>
              </>
            ) : (
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Selecciona un movimiento de la lista para ver o editar sus
                detalles.
              </p>
            )}
          </div>
        </div>
      </section>
    </>
  );
};
