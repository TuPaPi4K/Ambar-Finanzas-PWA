import React, { useEffect, useMemo, useState } from 'react';
import {
  CategoryItem,
  CurrencyCode,
  InputCurrency,
  MovementType,
  PeriodId,
  Transaction,
  WalletBalanceItem,
} from '../types/ambar';
import {
  BS_PREFIX,
  compareTransactionsByDateDesc,
  formatBCVRate,
  formatCurrency,
  formatDateGroupLabel,
  formatNumberVE,
  formatSignedMovement,
  formatTransactionUSD,
  formatUSD,
  formatUSDAmount,
  getOffsetISODate,
  getTransactionUSD,
  inferTransactionISODate,
  parseFormattedAmount,
} from '../utils/format';
import { MaterialIcon } from './MaterialIcon';
import { PeriodSelectorButton } from './PeriodSelectorButton';

type DateRangeFilter = 'todo' | 'hoy' | 'semana' | 'personalizado';

interface HistoryViewProps {
  period: PeriodId;
  currency: CurrencyCode;
  hideAmounts: boolean;
  darkMode: boolean;
  bcvRate: number;
  categories: CategoryItem[];
  wallets?: WalletBalanceItem[];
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
        | 'originalCurrency'
        | 'originalAmount'
        | 'usdAmount'
        | 'bcvRateAtTx'
        | 'walletId'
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
  wallets = [],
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
  const [filterRange, setFilterRange] = useState<DateRangeFilter>('todo');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId || transactions[0]?.id || null
  );
  const [mobileModalOpen, setMobileModalOpen] = useState(false);

  const [editCurrency, setEditCurrency] = useState<InputCurrency>('VES');
  const [editAmountStr, setEditAmountStr] = useState('0');
  const [editCat, setEditCat] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editWalletId, setEditWalletId] = useState('');
  const [editRecurring, setEditRecurring] = useState(false);
  const [toast, setToast] = useState<{
    msg: string;
    tone: 'success' | 'error';
  } | null>(null);

  const walletNameMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w.name])),
    [wallets]
  );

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
    const todayIso = getOffsetISODate(0);
    const weekStartIso = getOffsetISODate(-6);

    return transactions
      .filter((tx) => {
        const matchType = filterType === 'todos' || tx.type === filterType;
        const matchCat = filterCat === 'Todas' || tx.category === filterCat;
        const matchQ =
          !q ||
          tx.category.toLowerCase().includes(q) ||
          tx.note.toLowerCase().includes(q);

        let matchDate = true;
        if (filterRange !== 'todo') {
          const txIso = inferTransactionISODate(tx);
          if (txIso === '0000-00-00') {
            matchDate = false;
          } else if (filterRange === 'hoy') {
            matchDate = txIso === todayIso;
          } else if (filterRange === 'semana') {
            matchDate = txIso >= weekStartIso && txIso <= todayIso;
          } else if (filterRange === 'personalizado') {
            if (dateFrom && txIso < dateFrom) matchDate = false;
            if (dateTo && txIso > dateTo) matchDate = false;
          }
        }

        return matchType && matchCat && matchQ && matchDate;
      })
      .sort(compareTransactionsByDateDesc);
  }, [transactions, filterType, filterCat, search, filterRange, dateFrom, dateTo]);

  const hasActiveFilter =
    filterType !== 'todos' ||
    filterCat !== 'Todas' ||
    search.trim() !== '' ||
    filterRange !== 'todo';

  const filteredTotals = useMemo(() => {
    let income = 0;
    let incomeUsd = 0;
    let expense = 0;
    let expenseUsd = 0;
    let saving = 0;
    let savingUsd = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    let savingCount = 0;

    for (const tx of filtered) {
      const usd = getTransactionUSD(tx, bcvRate);
      if (tx.type === 'ingreso') {
        income += tx.amount;
        incomeUsd += usd;
        incomeCount += 1;
      } else if (tx.type === 'ahorro') {
        saving += tx.amount;
        savingUsd += usd;
        savingCount += 1;
      } else {
        expense += tx.amount;
        expenseUsd += usd;
        expenseCount += 1;
      }
    }

    const activeTypes = [
      incomeCount > 0 ? 'ingreso' : null,
      expenseCount > 0 ? 'gasto' : null,
      savingCount > 0 ? 'ahorro' : null,
    ].filter(Boolean) as MovementType[];

    const singleType: MovementType | null =
      filterType !== 'todos'
        ? filterType
        : activeTypes.length === 1
          ? activeTypes[0]
          : null;

    const singleBs =
      singleType === 'ingreso'
        ? income
        : singleType === 'ahorro'
          ? saving
          : singleType === 'gasto'
            ? expense
            : income - expense - saving;

    const singleUsd =
      singleType === 'ingreso'
        ? incomeUsd
        : singleType === 'ahorro'
          ? savingUsd
          : singleType === 'gasto'
            ? expenseUsd
            : incomeUsd - expenseUsd - savingUsd;

    return {
      count: filtered.length,
      income,
      incomeUsd,
      expense,
      expenseUsd,
      saving,
      savingUsd,
      incomeCount,
      expenseCount,
      savingCount,
      singleType,
      singleBs,
      singleUsd,
    };
  }, [filtered, filterType, bcvRate]);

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
      const origCurr: InputCurrency = selectedTx.originalCurrency || 'VES';
      setEditCurrency(origCurr);
      const baseNum =
        origCurr === 'USD'
          ? getTransactionUSD(selectedTx, bcvRate)
          : selectedTx.amount;
      const hasDecimals = Math.round(baseNum * 100) % 100 !== 0;
      setEditAmountStr(
        formatNumberVE(baseNum, origCurr === 'USD' || hasDecimals ? 2 : 0)
      );
      setEditCat(selectedTx.category);
      setEditNote(selectedTx.note);
      const inferred = inferTransactionISODate(selectedTx);
      setEditDate(inferred !== '0000-00-00' ? inferred : '');
      setEditWalletId(selectedTx.walletId || '');
      setEditRecurring(selectedTx.recurring);
    }
  }, [selectedTx, bcvRate]);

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

  const activeEditRate =
    selectedTx?.bcvRateAtTx && selectedTx.bcvRateAtTx > 0
      ? selectedTx.bcvRateAtTx
      : bcvRate;

  const handleToggleEditCurrency = (nextCurr: InputCurrency) => {
    if (nextCurr === editCurrency) return;
    const val = parseFormattedAmount(editAmountStr);
    if (val > 0 && activeEditRate > 0) {
      const converted =
        nextCurr === 'USD'
          ? Math.round((val / activeEditRate) * 100) / 100
          : Math.round(val * activeEditRate * 100) / 100;
      const hasDec = Math.round(converted * 100) % 100 !== 0;
      setEditAmountStr(
        formatNumberVE(converted, nextCurr === 'USD' || hasDec ? 2 : 0)
      );
    }
    setEditCurrency(nextCurr);
  };

  const handleSaveEdit = (): boolean => {
    if (!selectedTx) return false;
    const rawAmount = parseFormattedAmount(editAmountStr);
    if (rawAmount <= 0) {
      showToast('Ingresa un monto mayor a 0', 'error');
      return false;
    }

    const rateToUse = activeEditRate > 0 ? activeEditRate : bcvRate;
    const nextBsAmount =
      editCurrency === 'USD'
        ? Math.round(rawAmount * rateToUse * 100) / 100
        : rawAmount;
    const nextUsdAmount =
      editCurrency === 'USD'
        ? rawAmount
        : rateToUse > 0
          ? Math.round((rawAmount / rateToUse) * 100) / 100
          : selectedTx.usdAmount;

    const nextIso = /^\d{4}-\d{2}-\d{2}$/.test(editDate)
      ? editDate
      : selectedTx.isoDate;
    const nextGroup = nextIso
      ? formatDateGroupLabel(nextIso)
      : selectedTx.dateGroup;

    onUpdateMovement(selectedTx.id, {
      amount: nextBsAmount,
      originalCurrency: editCurrency,
      originalAmount: rawAmount,
      usdAmount: nextUsdAmount,
      bcvRateAtTx: rateToUse > 0 ? rateToUse : selectedTx.bcvRateAtTx,
      walletId: editWalletId || undefined,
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
    setFilterRange('todo');
    setDateFrom('');
    setDateTo('');
    setSearch('');
  };

  const renderDateRangeControls = () => (
    <div className="flex flex-col gap-gutter-xs">
      <div className="flex flex-wrap items-center gap-gutter-xs">
        {(
          [
            { id: 'todo', label: 'Todo el mes' },
            { id: 'hoy', label: 'Hoy' },
            { id: 'semana', label: 'Últimos 7 días' },
            { id: 'personalizado', label: 'Por fechas' },
          ] as const
        ).map((opt) => {
          const active = filterRange === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilterRange(opt.id)}
              className={`inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg'
                  : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
              }`}
            >
              {opt.id === 'personalizado' && (
                <MaterialIcon name="date_range" size={14} />
              )}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {filterRange === 'personalizado' && (
        <div className="grid grid-cols-2 gap-gutter-xs">
          <label className="flex flex-col gap-0.5">
            <span className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Desde
            </span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full px-gutter-sm py-1.5 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
          <label className="flex flex-col gap-0.5">
            <span className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Hasta
            </span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full px-gutter-sm py-1.5 rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-mono text-label-sm text-light-on-surface dark:text-dark-on-surface"
            />
          </label>
        </div>
      )}
    </div>
  );

  const renderFilteredSubtotalBar = () => {
    const countLabel = `${filteredTotals.count} ${
      filteredTotals.count === 1 ? 'movimiento' : 'movimientos'
    }`;

    const toneBox =
      filteredTotals.singleType === 'ingreso'
        ? 'bg-income-bg/85 dark:bg-dark-income-bg/85 text-income-fg dark:text-dark-income-fg border-income-fg/15 dark:border-dark-income-fg/20'
        : filteredTotals.singleType === 'ahorro'
          ? 'bg-saving-bg/85 dark:bg-dark-saving-bg/85 text-saving-fg dark:text-dark-saving-fg border-saving-fg/15 dark:border-dark-saving-fg/20'
          : filteredTotals.singleType === 'gasto'
            ? 'bg-expense-bg/85 dark:bg-dark-expense-bg/85 text-expense-fg dark:text-dark-expense-fg border-expense-fg/15 dark:border-dark-expense-fg/20'
            : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant';

    const titleText = hasActiveFilter
      ? `Subtotal del filtro · ${countLabel}`
      : `Total en ${period} · ${countLabel}`;

    const typeDesc =
      filteredTotals.singleType === 'gasto'
        ? 'Total gastado'
        : filteredTotals.singleType === 'ingreso'
          ? 'Total ingresado'
          : filteredTotals.singleType === 'ahorro'
            ? 'Total ahorrado'
            : 'Balance neto filtrado';

    return (
      <section
        aria-label="Subtotal de movimientos filtrados"
        className={`rounded-xl border p-gutter-md flex flex-col gap-gutter-xs ${toneBox}`}
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs min-w-0">
            <MaterialIcon name="functions" size={18} className="shrink-0" />
            <span className="font-label text-label-sm truncate">
              {titleText}
            </span>
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={clearFilters}
              className="px-gutter-sm py-0.5 rounded-full bg-light-surface-container-lowest/80 dark:bg-dark-surface-container/80 text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Limpiar
            </button>
          )}
        </div>

        {filteredTotals.singleType !== null || filteredTotals.count === 0 ? (
          <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
            <span className="font-body text-body-md opacity-85">
              {filteredTotals.count === 0 ? 'Sin coincidencias' : typeDesc}
            </span>
            <div className="flex items-baseline gap-gutter-sm shrink-0">
              <span className="font-headline text-headline-md font-bold tabular-nums">
                {formatCurrency(
                  filteredTotals.count === 0 ? 0 : filteredTotals.singleBs,
                  currency,
                  hideAmounts
                )}
              </span>
              <span className="font-mono text-label-sm opacity-85 tabular-nums">
                ≈{' '}
                {formatUSDAmount(
                  filteredTotals.count === 0 ? 0 : filteredTotals.singleUsd,
                  hideAmounts
                )}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-0.5">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              {filteredTotals.incomeCount > 0 && (
                <span className="px-gutter-sm py-0.5 rounded-full bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg font-mono text-label-sm tabular-nums">
                  + {formatCurrency(filteredTotals.income, currency, hideAmounts)}
                </span>
              )}
              {filteredTotals.expenseCount > 0 && (
                <span className="px-gutter-sm py-0.5 rounded-full bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg font-mono text-label-sm tabular-nums">
                  - {formatCurrency(filteredTotals.expense, currency, hideAmounts)}
                </span>
              )}
              {filteredTotals.savingCount > 0 && (
                <span className="px-gutter-sm py-0.5 rounded-full bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg font-mono text-label-sm tabular-nums">
                  → {formatCurrency(filteredTotals.saving, currency, hideAmounts)}
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-gutter-xs shrink-0">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Neto:
              </span>
              <span className="font-mono text-mono-md font-semibold tabular-nums">
                {formatCurrency(filteredTotals.singleBs, currency, hideAmounts)}
              </span>
              <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                ({formatUSDAmount(filteredTotals.singleUsd, hideAmounts)})
              </span>
            </div>
          </div>
        )}
      </section>
    );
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

          {renderDateRangeControls()}
        </section>

        {/* Subtotal del filtro */}
        {renderFilteredSubtotalBar()}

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
                  {items.map((tx) => {
                    const walletName = tx.walletId
                      ? walletNameMap.get(tx.walletId)
                      : undefined;
                    return (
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
                              {tx.note}
                              {walletName ? ` · ${walletName}` : ''} · {tx.time}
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
                            {formatTransactionUSD(tx, bcvRate, hideAmounts)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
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
            className="w-full max-w-md rounded-t-3xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md max-h-[90vh] overflow-y-auto"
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

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {editCurrency === 'USD'
                    ? `Monto (US$) · ≈ ${formatCurrency(
                        Math.round(
                          parseFormattedAmount(editAmountStr) *
                            activeEditRate *
                            100
                        ) / 100,
                        currency,
                        hideAmounts
                      )}`
                    : `Monto (Bs.) · ≈ ${formatUSD(
                        parseFormattedAmount(editAmountStr),
                        activeEditRate,
                        hideAmounts
                      )}`}
                </span>
                <div className="inline-flex p-0.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container">
                  {(['VES', 'USD'] as InputCurrency[]).map((curr) => (
                    <button
                      key={curr}
                      type="button"
                      onClick={() => handleToggleEditCurrency(curr)}
                      className={`px-2 py-0.5 rounded-full font-label text-label-sm cursor-pointer ${
                        editCurrency === curr
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {curr === 'VES' ? 'Bs.' : 'US$'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative flex items-center">
                <span className="absolute left-3 font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none">
                  {editCurrency === 'USD' ? 'US$' : BS_PREFIX}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={editAmountStr}
                  onChange={(e) => setEditAmountStr(e.target.value)}
                  className="w-full pl-12 pr-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
                />
              </div>
              {selectedTx.bcvRateAtTx && (
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Tasa BCV guardada: {formatBCVRate(selectedTx.bcvRateAtTx)}
                </span>
              )}
            </div>

            {wallets.length > 0 && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Billetera / Cuenta
                </span>
                <select
                  value={editWalletId}
                  onChange={(e) => setEditWalletId(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="">Sin cuenta asignada</option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.currency === 'USD' ? 'US$' : 'Bs.'})
                    </option>
                  ))}
                </select>
              </label>
            )}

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

        {/* Category & Date Filter Rows */}
        <div className="flex flex-col gap-gutter-xs">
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
          {renderDateRangeControls()}
        </div>

        {renderFilteredSubtotalBar()}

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
                const walletName = tx.walletId
                  ? walletNameMap.get(tx.walletId)
                  : undefined;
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
                          {tx.note}
                          {walletName ? ` · ${walletName}` : ''} ·{' '}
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
                        {formatTransactionUSD(tx, bcvRate, hideAmounts)}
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
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {editCurrency === 'USD'
                        ? `Monto (US$) · ≈ ${formatCurrency(
                            Math.round(
                              parseFormattedAmount(editAmountStr) *
                                activeEditRate *
                                100
                            ) / 100,
                            currency,
                            hideAmounts
                          )}`
                        : `Monto (Bs.) · ≈ ${formatUSD(
                            parseFormattedAmount(editAmountStr),
                            activeEditRate,
                            hideAmounts
                          )}`}
                    </span>
                    <div className="inline-flex p-0.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container">
                      {(['VES', 'USD'] as InputCurrency[]).map((curr) => (
                        <button
                          key={curr}
                          type="button"
                          onClick={() => handleToggleEditCurrency(curr)}
                          className={`px-2 py-0.5 rounded-full font-label text-label-sm cursor-pointer ${
                            editCurrency === curr
                              ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }`}
                        >
                          {curr === 'VES' ? 'Bs.' : 'US$'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="relative flex items-center">
                    <span className="absolute left-3 font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant pointer-events-none">
                      {editCurrency === 'USD' ? 'US$' : BS_PREFIX}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={editAmountStr}
                      onChange={(e) => setEditAmountStr(e.target.value)}
                      className="w-full pl-12 pr-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                    />
                  </div>
                  {selectedTx.bcvRateAtTx && (
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      Tasa BCV guardada: {formatBCVRate(selectedTx.bcvRateAtTx)}
                    </span>
                  )}
                </div>

                {wallets.length > 0 && (
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Billetera / Cuenta
                    </span>
                    <select
                      value={editWalletId}
                      onChange={(e) => setEditWalletId(e.target.value)}
                      className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                    >
                      <option value="">Sin cuenta asignada</option>
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.currency === 'USD' ? 'US$' : 'Bs.'})
                        </option>
                      ))}
                    </select>
                  </label>
                )}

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
