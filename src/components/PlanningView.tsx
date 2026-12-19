import React, { useMemo, useState } from 'react';
import {
  BudgetLimit,
  CategoryItem,
  CurrencyCode,
  FixedMovement,
  MovementType,
  PeriodId,
  WalletBalanceItem,
} from '../types/ambar';
import {
  formatCurrency,
  formatNumberVE,
  formatSignedMovement,
  formatUSD,
  getCategoryIcon,
  getCurrentPeriodId,
  getPeriodDisplayLabel,
  isYearPeriod,
  parseFormattedAmount,
} from '../utils/format';
import { MaterialIcon } from './MaterialIcon';
import { PeriodSelectorButton } from './PeriodSelectorButton';
import { WalletConfirmModal } from './WalletConfirmModal';

interface PlanningViewProps {
  period: PeriodId;
  currency: CurrencyCode;
  hideAmounts: boolean;
  darkMode: boolean;
  bcvRate: number;
  categories: CategoryItem[];
  budgets: (BudgetLimit & { spent: number; pct: number })[];
  fixedMovements: FixedMovement[];
  wallets?: WalletBalanceItem[];
  onSelectPeriod: (period: PeriodId) => void;
  onToggleDarkMode: () => void;
  onNavigateResumen: () => void;
  onAddBudget: (input: Omit<BudgetLimit, 'id'>) => void;
  onUpdateBudget: (
    id: string,
    patch: Partial<Pick<BudgetLimit, 'category' | 'limit' | 'icon'>>
  ) => void;
  onDeleteBudget: (id: string) => void;
  onAddFixed: (input: Omit<FixedMovement, 'id' | 'active'>) => void;
  onToggleFixed: (id: string) => void;
  onConfirmFixed?: (
    id: string,
    walletId?: string,
    saveAsDefault?: boolean
  ) => void;
  onDismissFixed?: (id: string) => void;
  onUpdateFixed?: (
    id: string,
    patch: Partial<
      Pick<
        FixedMovement,
        | 'name'
        | 'day'
        | 'amount'
        | 'type'
        | 'category'
        | 'icon'
        | 'defaultWalletId'
      >
    >
  ) => void;
  onDeleteFixed?: (id: string) => void;
}

type PlanTab = 'presupuestos' | 'fijos';

export const PlanningView: React.FC<PlanningViewProps> = ({
  period,
  currency,
  hideAmounts,
  darkMode,
  bcvRate,
  categories,
  budgets,
  fixedMovements,
  wallets = [],
  onSelectPeriod,
  onToggleDarkMode,
  onNavigateResumen,
  onAddBudget,
  onUpdateBudget,
  onDeleteBudget,
  onAddFixed,
  onToggleFixed,
  onConfirmFixed,
  onDismissFixed,
  onUpdateFixed,
  onDeleteFixed,
}) => {
  const [activeTab, setActiveTab] = useState<PlanTab>('presupuestos');
  const [createModalKind, setCreateModalKind] = useState<PlanTab | null>(null);
  const [selectedBudgetCategory, setSelectedBudgetCategory] = useState('');
  const [newFixedName, setNewFixedName] = useState('');
  const [newAmountStr, setNewAmountStr] = useState('0');
  const [newFixedDay, setNewFixedDay] = useState('10');
  const [newFixedType, setNewFixedType] = useState<MovementType>('gasto');
  const [newFixedDefaultWalletId, setNewFixedDefaultWalletId] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingBudget, setEditingBudget] = useState<
    (BudgetLimit & { spent: number; pct: number }) | null
  >(null);
  const [editLimitStr, setEditLimitStr] = useState('0');
  const [editError, setEditError] = useState<string | null>(null);

  const [editingFixed, setEditingFixed] = useState<FixedMovement | null>(null);
  const [editFixedName, setEditFixedName] = useState('');
  const [editFixedAmountStr, setEditFixedAmountStr] = useState('0');
  const [editFixedDay, setEditFixedDay] = useState('10');
  const [editFixedType, setEditFixedType] = useState<MovementType>('gasto');
  const [editFixedDefaultWalletId, setEditFixedDefaultWalletId] = useState('');
  const [editFixedError, setEditFixedError] = useState<string | null>(null);
  const [confirmingFixed, setConfirmingFixed] = useState<FixedMovement | null>(
    null
  );

  const isAnnual = isYearPeriod(period);
  const targetActionPeriod = isAnnual ? getCurrentPeriodId() : period;
  const periodLabel = getPeriodDisplayLabel(period);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'gasto'),
    [categories]
  );

  const existingBudgetKeys = useMemo(
    () => new Set(budgets.map((b) => b.category.trim().toLowerCase())),
    [budgets]
  );

  const availableBudgetCategories = useMemo(
    () =>
      expenseCategories.filter(
        (c) => !existingBudgetKeys.has(c.name.trim().toLowerCase())
      ),
    [expenseCategories, existingBudgetKeys]
  );

  const budgetTotals = useMemo(() => {
    const totalLimit = budgets.reduce((s, b) => s + b.limit, 0);
    const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);
    const realPct =
      totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
    const barPct = Math.min(100, realPct);
    const exceeded = totalLimit > 0 && totalSpent > totalLimit;
    const exceededCount = budgets.filter((b) => b.spent > b.limit).length;
    return { totalLimit, totalSpent, realPct, barPct, exceeded, exceededCount };
  }, [budgets]);

  const fixedSummary = useMemo(() => {
    const active = fixedMovements.filter((f) => f.active);
    const net = active.reduce((acc, f) => {
      if (f.type === 'ingreso') return acc + f.amount;
      if (f.type === 'gasto') return acc - f.amount;
      return acc;
    }, 0);
    return { activeCount: active.length, net };
  }, [fixedMovements]);

  const todayDay = new Date().getDate();
  const dueFixedToday = useMemo(
    () =>
      fixedMovements.filter(
        (f) =>
          f.active &&
          todayDay >= f.day &&
          !f.confirmedPeriods?.includes(targetActionPeriod) &&
          !f.dismissedPeriods?.includes(targetActionPeriod)
      ),
    [fixedMovements, targetActionPeriod, todayDay]
  );

  const requestConfirmFixed = (fixed: FixedMovement) => {
    if (!onConfirmFixed) return;
    if (wallets.length > 0) {
      setConfirmingFixed(fixed);
    } else {
      onConfirmFixed(fixed.id);
    }
  };

  const getWalletName = (walletId?: string) => {
    if (!walletId) return null;
    return wallets.find((w) => w.id === walletId)?.name || null;
  };

  const ctaLabel =
    activeTab === 'presupuestos'
      ? 'Nuevo presupuesto'
      : 'Nuevo movimiento fijo';

  const normalizeInputAmount = (raw: string): string => {
    const cleaned = raw.replace(/\./g, '').replace(/[^\d,]/g, '');
    if (cleaned === '') return '0';
    const commaIdx = cleaned.indexOf(',');
    if (commaIdx !== -1) {
      const intNum = parseInt(cleaned.slice(0, commaIdx) || '0', 10) || 0;
      const decRaw = cleaned
        .slice(commaIdx + 1)
        .replace(/,/g, '')
        .slice(0, 2);
      return `${formatNumberVE(intNum, 0)},${decRaw}`;
    }
    const num = parseInt(cleaned, 10) || 0;
    return formatNumberVE(num, 0);
  };

  const openCreateModal = (kind: PlanTab) => {
    setCreateModalKind(kind);
    setSelectedBudgetCategory(availableBudgetCategories[0]?.name || '');
    setNewFixedName('');
    setNewAmountStr('0');
    setNewFixedDay('10');
    setNewFixedType('gasto');
    setNewFixedDefaultWalletId(wallets[0]?.id || '');
    setCreateError(null);
  };

  const switchCreateModalKind = (kind: PlanTab) => {
    setCreateModalKind(kind);
    setCreateError(null);
    if (kind === 'presupuestos' && !selectedBudgetCategory) {
      setSelectedBudgetCategory(availableBudgetCategories[0]?.name || '');
    }
  };

  const handleConfirmCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createModalKind) return;
    const amount = parseFormattedAmount(newAmountStr);

    if (createModalKind === 'presupuestos') {
      const chosenName = selectedBudgetCategory.trim();
      if (!chosenName) {
        setCreateError('Selecciona una categoría de gasto');
        return;
      }
      if (amount <= 0) {
        setCreateError('Ingresa un monto mayor a 0');
        return;
      }
      const matchedCat = expenseCategories.find(
        (c) => c.name.trim().toLowerCase() === chosenName.toLowerCase()
      );
      const tones: BudgetLimit['tone'][] = ['expense', 'butter', 'income'];
      onAddBudget({
        category: matchedCat?.name || chosenName,
        limit: amount,
        icon: matchedCat?.icon || getCategoryIcon(chosenName, 'gasto'),
        tone: tones[budgets.length % tones.length],
      });
      setCreateModalKind(null);
      return;
    }

    const label = newFixedName.trim();
    if (!label) {
      setCreateError('Ingresa un nombre válido');
      return;
    }
    if (amount <= 0) {
      setCreateError('Ingresa un monto mayor a 0');
      return;
    }
    setCreateError(null);
    const dayNum = Math.min(28, Math.max(1, parseInt(newFixedDay, 10) || 1));
    onAddFixed({
      name: label,
      day: dayNum,
      amount,
      type: newFixedType,
      category: label,
      icon: getCategoryIcon(label, newFixedType),
      defaultWalletId: newFixedDefaultWalletId || undefined,
    });
    setCreateModalKind(null);
  };

  const openEditBudgetModal = (
    b: BudgetLimit & { spent: number; pct: number }
  ) => {
    setEditingBudget(b);
    setEditLimitStr(formatNumberVE(b.limit, b.limit % 1 === 0 ? 0 : 2));
    setEditError(null);
  };

  const handleConfirmEditBudget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBudget) return;
    const limit = parseFormattedAmount(editLimitStr);
    if (limit <= 0) {
      setEditError('Ingresa un monto mayor a 0');
      return;
    }
    setEditError(null);
    onUpdateBudget(editingBudget.id, { limit });
    setEditingBudget(null);
  };

  const handleDeleteEditingBudget = () => {
    if (!editingBudget) return;
    onDeleteBudget(editingBudget.id);
    setEditingBudget(null);
  };

  const openEditFixedModal = (f: FixedMovement) => {
    setEditingFixed(f);
    setEditFixedName(f.name);
    setEditFixedAmountStr(
      formatNumberVE(f.amount, f.amount % 1 === 0 ? 0 : 2)
    );
    setEditFixedDay(String(f.day));
    setEditFixedType(f.type);
    setEditFixedDefaultWalletId(f.defaultWalletId || '');
    setEditFixedError(null);
  };

  const handleConfirmEditFixed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFixed || !onUpdateFixed) return;
    const cleanName = editFixedName.trim();
    const amount = parseFormattedAmount(editFixedAmountStr);
    if (!cleanName) {
      setEditFixedError('Ingresa un nombre válido');
      return;
    }
    if (amount <= 0) {
      setEditFixedError('Ingresa un monto mayor a 0');
      return;
    }
    const dayNum = Math.min(28, Math.max(1, parseInt(editFixedDay, 10) || 1));
    setEditFixedError(null);
    onUpdateFixed(editingFixed.id, {
      name: cleanName,
      category: cleanName,
      amount,
      day: dayNum,
      type: editFixedType,
      defaultWalletId: editFixedDefaultWalletId || undefined,
    });
    setEditingFixed(null);
  };

  const handleDeleteEditingFixed = () => {
    if (!editingFixed || !onDeleteFixed) return;
    onDeleteFixed(editingFixed.id);
    setEditingFixed(null);
  };

  const budgetBarTone = (tone: BudgetLimit['tone']) => {
    if (tone === 'butter') {
      return {
        badge:
          'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg',
        bar: 'bg-butter-bg dark:bg-dark-butter-bg',
      };
    }
    if (tone === 'income') {
      return {
        badge:
          'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg',
        bar: 'bg-income-bg dark:bg-dark-income-bg',
      };
    }
    return {
      badge:
        'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg',
      bar: 'bg-light-secondary-container dark:bg-dark-secondary-container',
    };
  };

  const renderBudgetCard = (
    b: BudgetLimit & { spent: number; pct: number },
    compact = false
  ) => {
    const c = budgetBarTone(b.tone);
    const isExceeded = b.spent > b.limit;
    const realPct = b.limit > 0 ? Math.round((b.spent / b.limit) * 100) : 0;
    const remaining = Math.max(0, b.limit - b.spent);
    const excess = Math.max(0, b.spent - b.limit);

    return (
      <div
        key={b.id}
        className={
          compact
            ? 'p-gutter-md flex flex-col gap-gutter-xs'
            : `rounded-lg border p-gutter-md flex flex-col gap-gutter-sm ${
                isExceeded
                  ? 'bg-light-error-container/25 dark:bg-dark-error-container/20 border-light-error/30 dark:border-dark-error/30'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant'
              }`
        }
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span
              className={`w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center ${
                isExceeded
                  ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                  : c.badge
              }`}
            >
              <MaterialIcon name={b.icon} size={18} />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                {b.category}
              </span>
              {isExceeded ? (
                <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-error dark:text-dark-error tabular-nums">
                  <MaterialIcon name="error" size={14} />
                  <span>
                    Excedido por{' '}
                    {formatCurrency(excess, currency, hideAmounts)}
                  </span>
                </span>
              ) : (
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Disponible: {formatCurrency(remaining, currency, hideAmounts)}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-gutter-xs shrink-0">
            <span
              className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm tabular-nums ${
                isExceeded
                  ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                  : c.badge
              }`}
            >
              {realPct}%
            </span>
            <button
              type="button"
              onClick={() => openEditBudgetModal(b)}
              aria-label={`Editar presupuesto de ${b.category}`}
              className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              <MaterialIcon name="edit" size={16} />
            </button>
          </div>
        </div>

        <div className="w-full h-2.5 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isExceeded ? 'bg-light-error dark:bg-dark-error' : c.bar
            }`}
            style={{ width: `${b.pct}%` }}
          />
        </div>

        <div className="flex items-center justify-between font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
          <span>
            Gastado: {formatCurrency(b.spent, currency, hideAmounts)}
          </span>
          <span>Tope: {formatCurrency(b.limit, currency, hideAmounts)}</span>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* MOBILE VIEW (< lg) */}
      <div className="lg:hidden w-full max-w-md mx-auto flex flex-col flex-1 justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-xs sm:gap-gutter-sm">
            <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm min-w-0">
              <button
                type="button"
                onClick={onNavigateResumen}
                aria-label="Volver al resumen"
                className="inline-flex shrink-0 items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface transition-colors hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <MaterialIcon name="arrow_back" size={20} />
              </button>
              <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                Planificación
              </h1>
            </div>

            <div className="flex items-center gap-gutter-xs shrink-0">
              <PeriodSelectorButton
                period={period}
                onSelectPeriod={onSelectPeriod}
                showIcon={false}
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

          {/* Segmented Section Tabs: Presupuestos | Fijos */}
          <div
            role="tablist"
            aria-label="Secciones de planificación"
            className="grid grid-cols-2 gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'presupuestos'}
              onClick={() => setActiveTab('presupuestos')}
              className={`py-gutter-sm px-gutter-sm rounded-full font-label text-label-lg transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                activeTab === 'presupuestos'
                  ? 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              Presupuestos
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'fijos'}
              onClick={() => setActiveTab('fijos')}
              className={`py-gutter-sm px-gutter-sm rounded-full font-label text-label-lg transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                activeTab === 'fijos'
                  ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              Fijos
            </button>
          </div>

          {/* Panel 1: Presupuestos */}
          {activeTab === 'presupuestos' && (
            <div className="flex flex-col gap-gutter-md">
              <div
                className={`rounded-lg p-gutter-md flex items-center justify-between gap-gutter-sm ${
                  budgetTotals.exceeded
                    ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                    : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg'
                }`}
              >
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm">
                    Presupuestos del mes
                  </span>
                  <span className="font-headline text-headline-lg tabular-nums">
                    {formatCurrency(
                      budgetTotals.totalLimit,
                      currency,
                      hideAmounts
                    )}
                  </span>
                  <span className="font-mono text-label-sm opacity-85 tabular-nums">
                    Gastado:{' '}
                    {formatCurrency(
                      budgetTotals.totalSpent,
                      currency,
                      hideAmounts
                    )}
                  </span>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span
                    className={`font-label text-label-sm px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low tabular-nums ${
                      budgetTotals.exceeded
                        ? 'text-light-error dark:text-dark-error'
                        : 'text-expense-fg dark:text-dark-expense-fg'
                    }`}
                  >
                    {budgetTotals.realPct}% usado
                  </span>
                  {budgetTotals.exceededCount > 0 && (
                    <span className="font-label text-label-sm text-light-error dark:text-dark-error">
                      {budgetTotals.exceededCount} excedido
                      {budgetTotals.exceededCount > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {budgets.length === 0 ? (
                  <div className="p-gutter-lg flex flex-col items-center text-center gap-gutter-xs">
                    <MaterialIcon
                      name="tune"
                      size={28}
                      className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    />
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Sin presupuestos definidos
                    </span>
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Elige una categoría de gasto y fija cuánto quieres gastar como máximo al mes.
                    </span>
                  </div>
                ) : (
                  budgets.map((b) => renderBudgetCard(b, true))
                )}
              </div>
            </div>
          )}

          {/* Panel 2: Fijos */}
          {activeTab === 'fijos' && (
            <div className="flex flex-col gap-gutter-md">
              <div className="rounded-lg bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg p-gutter-md flex items-center justify-between gap-gutter-sm">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm">
                    Balance fijo mensual
                  </span>
                  <span className="font-headline text-headline-lg tabular-nums">
                    {fixedSummary.net >= 0 ? '+ ' : ''}
                    {formatCurrency(fixedSummary.net, currency, hideAmounts)}
                  </span>
                </div>
                <span className="font-label text-label-sm px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-income-fg dark:text-dark-income-fg">
                  {fixedSummary.activeCount} activos
                </span>
              </div>

              {dueFixedToday.length > 0 && onConfirmFixed && (
                <div className="rounded-lg bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg p-gutter-md flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-xs">
                    <MaterialIcon name="notifications_active" size={18} />
                    <span className="font-label text-label-lg">
                      ¿Registrar hoy? ({dueFixedToday.length})
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    {dueFixedToday.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-md bg-light-surface-container-lowest/80 dark:bg-dark-surface-container-low/80 text-light-on-surface dark:text-dark-on-surface px-gutter-sm py-gutter-xs flex items-center justify-between gap-gutter-sm"
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-title-md truncate">
                            {item.name}
                          </span>
                          <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            Día {item.day} ·{' '}
                            {formatSignedMovement(
                              item.amount,
                              item.type,
                              currency,
                              hideAmounts
                            )}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => requestConfirmFixed(item)}
                            className="min-h-[34px] px-gutter-sm py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap cursor-pointer"
                          >
                            Registrar hoy
                          </button>
                          {onDismissFixed && (
                            <button
                              type="button"
                              onClick={() => onDismissFixed(item.id)}
                              aria-label={`Omitir ${item.name} este mes`}
                              className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                            >
                              <MaterialIcon name="close" size={16} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {fixedMovements.length === 0 ? (
                  <div className="p-gutter-lg flex flex-col items-center text-center gap-gutter-xs">
                    <MaterialIcon
                      name="autorenew"
                      size={28}
                      className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    />
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Sin movimientos fijos
                    </span>
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Agrega ingresos o gastos recurrentes mensuales para ver tu balance fijo.
                    </span>
                  </div>
                ) : (
                  fixedMovements.map((item) => {
                    const isConfirmed =
                      !!item.confirmedPeriods?.includes(targetActionPeriod);
                    const isDueToday =
                      item.active && !isConfirmed && todayDay >= item.day;
                    const defaultWalletName = getWalletName(
                      item.defaultWalletId
                    );
                    const iconCls =
                      item.type === 'ingreso'
                        ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
                        : item.type === 'ahorro'
                          ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
                          : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';

                    return (
                      <div
                        key={item.id}
                        className={`p-gutter-md flex items-center justify-between gap-gutter-sm ${
                          item.active ? '' : 'opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-gutter-sm min-w-0">
                          <span
                            className={`w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center ${iconCls}`}
                          >
                            <MaterialIcon name={item.icon} size={18} />
                          </span>
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                              {item.name}
                            </span>
                            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              Día {item.day} ·{' '}
                              {formatSignedMovement(
                                item.amount,
                                item.type,
                                currency,
                                hideAmounts
                              )}
                              {defaultWalletName ? ` · ${defaultWalletName}` : ''}
                            </span>
                            {isConfirmed ? (
                              <span className="font-label text-[11px] text-income-fg dark:text-dark-income-fg">
                                Registrado en {targetActionPeriod}
                              </span>
                            ) : isDueToday ? (
                              <span className="font-label text-[11px] text-butter-fg dark:text-dark-butter-fg">
                                Pendiente de confirmar
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex items-center gap-gutter-xs shrink-0">
                          {onConfirmFixed && item.active && !isConfirmed && (
                            <button
                              type="button"
                              onClick={() => requestConfirmFixed(item)}
                              className="min-h-[32px] px-gutter-sm py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap cursor-pointer"
                            >
                              Registrar
                            </button>
                          )}
                          {(onUpdateFixed || onDeleteFixed) && (
                            <button
                              type="button"
                              onClick={() => openEditFixedModal(item)}
                              aria-label={`Editar ${item.name}`}
                              className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                            >
                              <MaterialIcon name="edit" size={15} />
                            </button>
                          )}
                          <button
                            type="button"
                            role="switch"
                            aria-checked={item.active}
                            aria-label={`Activar ${item.name}`}
                            onClick={() => onToggleFixed(item.id)}
                            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-state-change cursor-pointer ${
                              item.active
                                ? 'bg-light-primary dark:bg-dark-primary'
                                : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                            }`}
                          >
                            <span
                              className={`inline-block h-4 w-4 rounded-full transition-transform duration-state-change ${
                                item.active
                                  ? 'translate-x-6 bg-light-on-primary dark:bg-dark-on-primary'
                                  : 'translate-x-1 bg-light-on-surface-variant dark:bg-dark-on-surface-variant'
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Primary CTA */}
        <footer className="pt-gutter-sm pb-gutter-xs">
          <button
            type="button"
            onClick={() => openCreateModal(activeTab)}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg transition-colors hover:bg-light-primary-container dark:hover:bg-dark-primary-container dark:hover:text-dark-on-primary-container cursor-pointer"
          >
            <MaterialIcon name="add" size={20} />
            <span>{ctaLabel}</span>
          </button>
        </footer>
      </div>

      {/* DESKTOP VIEW (>= lg) */}
      <section className="hidden lg:flex flex-col gap-gutter-lg">
        <header className="flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Presupuestos y movimientos fijos
            </h1>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Control {isAnnual ? 'anual' : 'mensual'} · {periodLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={() => openCreateModal('presupuestos')}
            className="min-h-[44px] inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container dark:hover:text-dark-on-primary-container transition-colors cursor-pointer"
          >
            <MaterialIcon name="add" size={18} />
            <span>Nuevo presupuesto</span>
          </button>
        </header>

        {/* Desktop Summary Strip: 2 Columns */}
        <div className="grid grid-cols-2 gap-gutter-md">
          <div
            className={`rounded-xl p-gutter-md flex flex-col justify-between gap-gutter-xs ${
              budgetTotals.exceeded
                ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg'
            }`}
          >
            <div className="flex items-start justify-between gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <span className="font-label text-label-sm">
                  Presupuestos del mes
                </span>
                <span className="font-headline text-headline-lg tabular-nums truncate">
                  {formatCurrency(
                    budgetTotals.totalLimit,
                    currency,
                    hideAmounts
                  )}
                </span>
              </div>
              <span
                className={`px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest/85 dark:bg-dark-surface-container-low/85 font-label text-label-sm tabular-nums shrink-0 ${
                  budgetTotals.exceeded
                    ? 'text-light-error dark:text-dark-error'
                    : ''
                }`}
              >
                {budgetTotals.realPct}% usado
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <div className="w-full h-2 rounded-full bg-light-surface-container-lowest/60 dark:bg-dark-surface-container-low/60 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    budgetTotals.exceeded
                      ? 'bg-light-error dark:bg-dark-error'
                      : 'bg-light-secondary dark:bg-dark-secondary'
                  }`}
                  style={{ width: `${budgetTotals.barPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-label-sm opacity-90 tabular-nums">
                <span>
                  Gastado:{' '}
                  {formatCurrency(
                    budgetTotals.totalSpent,
                    currency,
                    hideAmounts
                  )}
                </span>
                {budgetTotals.exceededCount > 0 && (
                  <span className="font-label text-light-error dark:text-dark-error">
                    {budgetTotals.exceededCount} excedido
                    {budgetTotals.exceededCount > 1 ? 's' : ''}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg p-gutter-md flex items-center justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs min-w-0">
              <span className="font-label text-label-sm">
                Balance fijo mensual
              </span>
              <span className="font-headline text-headline-lg tabular-nums truncate">
                {fixedSummary.net >= 0 ? '+ ' : ''}
                {formatCurrency(fixedSummary.net, currency, hideAmounts)}
              </span>
              <span className="font-mono text-label-sm opacity-85 tabular-nums">
                ≈ {formatUSD(fixedSummary.net, bcvRate, hideAmounts)} (BCV)
              </span>
            </div>
            <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest/80 dark:bg-dark-surface-container-low/80 font-label text-label-sm shrink-0">
              {fixedSummary.activeCount} activos
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-start">
          {/* Presupuestos */}
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Presupuestos del mes
              </h2>
              <button
                type="button"
                onClick={() => openCreateModal('presupuestos')}
                className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container font-label text-label-sm text-light-primary dark:text-dark-primary hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <MaterialIcon name="add" size={15} />
                <span>Presupuesto</span>
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {budgets.length === 0 ? (
                <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col items-center text-center gap-gutter-xs">
                  <MaterialIcon
                    name="tune"
                    size={26}
                    className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  />
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Sin presupuestos este mes
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Elige una categoría de gasto y fija un tope mensual para controlar tus gastos.
                  </span>
                </div>
              ) : (
                budgets.map((b) => renderBudgetCard(b, false))
              )}
            </div>
          </div>

          {/* Fijos */}
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Movimientos fijos
              </h2>
              <button
                type="button"
                onClick={() => openCreateModal('fijos')}
                className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container font-label text-label-sm text-light-primary dark:text-dark-primary hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <MaterialIcon name="add" size={15} />
                <span>Fijo</span>
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {dueFixedToday.length > 0 && onConfirmFixed && (
                <div className="rounded-lg bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg p-gutter-sm flex flex-col gap-gutter-xs">
                  <div className="flex items-center gap-gutter-xs">
                    <MaterialIcon name="notifications_active" size={16} />
                    <span className="font-label text-label-sm">
                      ¿Registrar hoy? ({dueFixedToday.length})
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    {dueFixedToday.map((f) => (
                      <div
                        key={f.id}
                        className="rounded-md bg-light-surface-container-lowest/85 dark:bg-dark-surface-container-low/85 text-light-on-surface dark:text-dark-on-surface px-gutter-sm py-1.5 flex items-center justify-between gap-gutter-sm"
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-title-md truncate">
                            {f.name}
                          </span>
                          <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            Día {f.day} ·{' '}
                            {formatSignedMovement(
                              f.amount,
                              f.type,
                              currency,
                              hideAmounts
                            )}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => requestConfirmFixed(f)}
                            className="px-gutter-sm py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap cursor-pointer"
                          >
                            Registrar hoy
                          </button>
                          {onDismissFixed && (
                            <button
                              type="button"
                              onClick={() => onDismissFixed(f.id)}
                              aria-label={`Omitir ${f.name} este mes`}
                              className="w-7 h-7 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                            >
                              <MaterialIcon name="close" size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {fixedMovements.length === 0 ? (
                <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col items-center text-center gap-gutter-xs">
                  <MaterialIcon
                    name="autorenew"
                    size={26}
                    className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  />
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Sin movimientos fijos
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Registra sueldos, suscripciones o aportes fijos mensuales.
                  </span>
                </div>
              ) : (
                fixedMovements.map((f) => {
                  const isConfirmed =
                    !!f.confirmedPeriods?.includes(targetActionPeriod);
                  const isDueToday =
                    f.active && !isConfirmed && todayDay >= f.day;
                  const defaultWalletName = getWalletName(f.defaultWalletId);
                  const iconCls =
                    f.type === 'ingreso'
                      ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
                      : f.type === 'ahorro'
                        ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
                        : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';
                  const textCls =
                    f.type === 'ingreso'
                      ? 'text-income-fg dark:text-dark-income-fg'
                      : f.type === 'ahorro'
                        ? 'text-saving-fg dark:text-dark-saving-fg'
                        : 'text-expense-fg dark:text-dark-expense-fg';

                  return (
                    <div
                      key={f.id}
                      className={`rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm transition-opacity ${
                        f.active ? '' : 'opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <span
                          className={`w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center ${iconCls}`}
                        >
                          <MaterialIcon name={f.icon} size={18} />
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {f.name}
                          </span>
                          <span
                            className={`font-mono text-label-sm tabular-nums ${textCls}`}
                          >
                            Día {f.day} ·{' '}
                            {formatSignedMovement(
                              f.amount,
                              f.type,
                              currency,
                              hideAmounts
                            )}
                          </span>
                          {defaultWalletName && (
                            <span className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              Cuenta: {defaultWalletName}
                            </span>
                          )}
                          {isConfirmed ? (
                            <span className="font-label text-[11px] text-income-fg dark:text-dark-income-fg">
                              Registrado en {targetActionPeriod}
                            </span>
                          ) : isDueToday ? (
                            <span className="font-label text-[11px] text-butter-fg dark:text-dark-butter-fg">
                              Pendiente de confirmar
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-gutter-xs shrink-0">
                        {onConfirmFixed && f.active && !isConfirmed && (
                          <button
                            type="button"
                            onClick={() => requestConfirmFixed(f)}
                            className="px-gutter-sm py-1 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-label text-label-sm hover:opacity-90 whitespace-nowrap cursor-pointer"
                          >
                            Registrar
                          </button>
                        )}
                        {(onUpdateFixed || onDeleteFixed) && (
                          <button
                            type="button"
                            onClick={() => openEditFixedModal(f)}
                            aria-label={`Editar ${f.name}`}
                            className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:opacity-80 cursor-pointer"
                          >
                            <MaterialIcon name="edit" size={15} />
                          </button>
                        )}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={f.active}
                          aria-label={`Activar ${f.name}`}
                          onClick={() => onToggleFixed(f.id)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-state-change cursor-pointer ${
                            f.active
                              ? 'bg-light-primary dark:bg-dark-primary'
                              : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 rounded-full transition-transform duration-state-change ${
                              f.active
                                ? 'translate-x-6 bg-light-on-primary dark:bg-dark-on-primary'
                                : 'translate-x-1 bg-light-on-surface-variant dark:bg-dark-on-surface-variant'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Modal: Crear presupuesto / movimiento fijo */}
      {createModalKind && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setCreateModalKind(null)}
        >
          <form
            onSubmit={handleConfirmCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {createModalKind === 'presupuestos'
                  ? 'Nuevo presupuesto'
                  : 'Nuevo movimiento fijo'}
              </h3>
              <div className="flex gap-gutter-xs shrink-0">
                {(['presupuestos', 'fijos'] as PlanTab[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => switchCreateModalKind(k)}
                    className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm cursor-pointer ${
                      createModalKind === k
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {k === 'presupuestos' ? 'Presupuesto' : 'Fijo'}
                  </button>
                ))}
              </div>
            </div>

            {createModalKind === 'presupuestos' ? (
              <>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Categoría de gasto
                  </span>
                  {availableBudgetCategories.length === 0 ? (
                    <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Todas tus categorías de gasto ya tienen un presupuesto asignado. Puedes editar o eliminar cualquiera desde la lista.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-gutter-xs">
                      {expenseCategories.map((cat) => {
                        const alreadyHas = existingBudgetKeys.has(
                          cat.name.trim().toLowerCase()
                        );
                        const selected =
                          !alreadyHas && selectedBudgetCategory === cat.name;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            disabled={alreadyHas}
                            onClick={() => {
                              setSelectedBudgetCategory(cat.name);
                              if (createError) setCreateError(null);
                            }}
                            className={`inline-flex items-center gap-1.5 px-gutter-sm py-gutter-xs rounded-full border font-label text-label-sm transition-colors ${
                              alreadyHas
                                ? 'opacity-45 cursor-not-allowed bg-light-surface-container dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                : selected
                                  ? 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg border-light-secondary-container dark:border-dark-outline-variant cursor-pointer'
                                  : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer'
                            }`}
                          >
                            <MaterialIcon name={cat.icon} size={15} />
                            <span>{cat.name}</span>
                            {alreadyHas && (
                              <MaterialIcon name="check" size={13} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {availableBudgetCategories.length > 0 && (
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Tope mensual (Bs.) · ≈{' '}
                      {formatUSD(parseFormattedAmount(newAmountStr), bcvRate)}
                    </span>
                    <input
                      type="text"
                      required
                      inputMode="decimal"
                      value={newAmountStr}
                      onFocus={(e) => {
                        if (newAmountStr === '0') e.target.select();
                      }}
                      onChange={(e) => {
                        setNewAmountStr(normalizeInputAmount(e.target.value));
                        if (createError) setCreateError(null);
                      }}
                      className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
                    />
                  </label>
                )}
              </>
            ) : (
              <>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Nombre
                  </span>
                  <input
                    type="text"
                    required
                    value={newFixedName}
                    onChange={(e) => {
                      setNewFixedName(e.target.value);
                      if (createError) setCreateError(null);
                    }}
                    placeholder="Ej. Gimnasio"
                    className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Monto (Bs.) · ≈{' '}
                    {formatUSD(parseFormattedAmount(newAmountStr), bcvRate)}
                  </span>
                  <input
                    type="text"
                    required
                    inputMode="decimal"
                    value={newAmountStr}
                    onFocus={(e) => {
                      if (newAmountStr === '0') e.target.select();
                    }}
                    onChange={(e) => {
                      setNewAmountStr(normalizeInputAmount(e.target.value));
                      if (createError) setCreateError(null);
                    }}
                    className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
                  />
                </label>

                <div className="grid grid-cols-2 gap-gutter-sm">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Día del mes
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={28}
                      value={newFixedDay}
                      onChange={(e) => setNewFixedDay(e.target.value)}
                      className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Tipo
                    </span>
                    <select
                      value={newFixedType}
                      onChange={(e) =>
                        setNewFixedType(e.target.value as MovementType)
                      }
                      className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                    >
                      <option value="gasto">Gasto</option>
                      <option value="ingreso">Ingreso</option>
                      <option value="ahorro">Ahorro</option>
                    </select>
                  </label>
                </div>

                {wallets.length > 0 && (
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Billetera por defecto (opcional)
                    </span>
                    <select
                      value={newFixedDefaultWalletId}
                      onChange={(e) =>
                        setNewFixedDefaultWalletId(e.target.value)
                      }
                      className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                    >
                      <option value="">Preguntar al registrar</option>
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}

            {createError && (
              <div
                role="alert"
                className="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25 font-label text-label-sm text-center"
              >
                <MaterialIcon name="error" size={16} />
                <span>{createError}</span>
              </div>
            )}

            <div className="flex items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setCreateModalKind(null)}
                className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-lg cursor-pointer"
              >
                {createModalKind === 'presupuestos' &&
                availableBudgetCategories.length === 0
                  ? 'Cerrar'
                  : 'Cancelar'}
              </button>
              {!(
                createModalKind === 'presupuestos' &&
                availableBudgetCategories.length === 0
              ) && (
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
                >
                  Guardar
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Modal: Editar / Eliminar presupuesto */}
      {editingBudget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setEditingBudget(null)}
        >
          <form
            onSubmit={handleConfirmEditBudget}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <span className="w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg">
                  <MaterialIcon name={editingBudget.icon} size={18} />
                </span>
                <div className="flex flex-col min-w-0">
                  <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                    {editingBudget.category}
                  </h3>
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Gastado este mes:{' '}
                    {formatCurrency(
                      editingBudget.spent,
                      currency,
                      hideAmounts
                    )}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingBudget(null)}
                aria-label="Cerrar"
                className="w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
              >
                <MaterialIcon name="close" size={17} />
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Tope mensual (Bs.) · ≈{' '}
                {formatUSD(parseFormattedAmount(editLimitStr), bcvRate)}
              </span>
              <input
                type="text"
                required
                inputMode="decimal"
                value={editLimitStr}
                onFocus={(e) => {
                  if (editLimitStr === '0') e.target.select();
                }}
                onChange={(e) => {
                  setEditLimitStr(normalizeInputAmount(e.target.value));
                  if (editError) setEditError(null);
                }}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
              />
            </label>

            {editError && (
              <div
                role="alert"
                className="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25 font-label text-label-sm text-center"
              >
                <MaterialIcon name="error" size={16} />
                <span>{editError}</span>
              </div>
            )}

            <div className="flex items-center gap-gutter-xs pt-gutter-xs">
              <button
                type="button"
                onClick={handleDeleteEditingBudget}
                className="min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-lg cursor-pointer"
              >
                Eliminar
              </button>
              <button
                type="button"
                onClick={() => setEditingBudget(null)}
                className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
              >
                Guardar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Editar / Eliminar movimiento fijo */}
      {editingFixed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setEditingFixed(null)}
        >
          <form
            onSubmit={handleConfirmEditFixed}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Editar movimiento fijo
              </h3>
              <button
                type="button"
                onClick={() => setEditingFixed(null)}
                aria-label="Cerrar"
                className="w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
              >
                <MaterialIcon name="close" size={17} />
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Nombre
              </span>
              <input
                type="text"
                required
                value={editFixedName}
                onChange={(e) => {
                  setEditFixedName(e.target.value);
                  if (editFixedError) setEditFixedError(null);
                }}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Monto (Bs.) · ≈{' '}
                {formatUSD(parseFormattedAmount(editFixedAmountStr), bcvRate)}
              </span>
              <input
                type="text"
                required
                inputMode="decimal"
                value={editFixedAmountStr}
                onFocus={(e) => {
                  if (editFixedAmountStr === '0') e.target.select();
                }}
                onChange={(e) => {
                  setEditFixedAmountStr(normalizeInputAmount(e.target.value));
                  if (editFixedError) setEditFixedError(null);
                }}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
              />
            </label>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Día del mes
                </span>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={editFixedDay}
                  onChange={(e) => setEditFixedDay(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Tipo
                </span>
                <select
                  value={editFixedType}
                  onChange={(e) =>
                    setEditFixedType(e.target.value as MovementType)
                  }
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="gasto">Gasto</option>
                  <option value="ingreso">Ingreso</option>
                  <option value="ahorro">Ahorro</option>
                </select>
              </label>
            </div>

            {wallets.length > 0 && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Billetera por defecto (opcional)
                </span>
                <select
                  value={editFixedDefaultWalletId}
                  onChange={(e) => setEditFixedDefaultWalletId(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="">Preguntar al registrar</option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {editFixedError && (
              <div
                role="alert"
                className="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25 font-label text-label-sm text-center"
              >
                <MaterialIcon name="error" size={16} />
                <span>{editFixedError}</span>
              </div>
            )}

            <div className="flex items-center gap-gutter-xs pt-gutter-xs">
              {onDeleteFixed && (
                <button
                  type="button"
                  onClick={handleDeleteEditingFixed}
                  className="min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-lg cursor-pointer"
                >
                  Eliminar
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingFixed(null)}
                className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-lg cursor-pointer"
              >
                Cancelar
              </button>
              {onUpdateFixed && (
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
                >
                  Guardar
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      <WalletConfirmModal
        open={confirmingFixed !== null}
        title="Registrar movimiento fijo"
        itemName={confirmingFixed?.name || ''}
        amount={confirmingFixed?.amount || 0}
        type={confirmingFixed?.type || 'gasto'}
        currency={currency}
        hideAmounts={hideAmounts}
        bcvRate={bcvRate}
        wallets={wallets}
        defaultWalletId={confirmingFixed?.defaultWalletId}
        confirmLabel="Registrar hoy"
        onCancel={() => setConfirmingFixed(null)}
        onConfirm={(walletId, saveAsDefault) => {
          if (confirmingFixed && onConfirmFixed) {
            onConfirmFixed(confirmingFixed.id, walletId, saveAsDefault);
          }
          setConfirmingFixed(null);
        }}
      />
    </>
  );
};
