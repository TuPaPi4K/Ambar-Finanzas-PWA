import React, { useMemo, useState } from 'react';
import {
  BudgetLimit,
  CurrencyCode,
  FixedMovement,
  MovementType,
  PeriodId,
  SavingsGoal,
} from '../types/ambar';
import {
  formatCurrency,
  formatNumberVE,
  formatSignedMovement,
  formatUSD,
  getCategoryIcon,
  parseFormattedAmount,
} from '../utils/format';
import { MaterialIcon } from './MaterialIcon';
import { PeriodSelectorButton } from './PeriodSelectorButton';

interface PlanningViewProps {
  period: PeriodId;
  currency: CurrencyCode;
  hideAmounts: boolean;
  darkMode: boolean;
  bcvRate: number;
  goals: SavingsGoal[];
  totalGoalsSaved: number;
  budgets: (BudgetLimit & { spent: number; pct: number })[];
  fixedMovements: FixedMovement[];
  onSelectPeriod: (period: PeriodId) => void;
  onToggleDarkMode: () => void;
  onNavigateResumen: () => void;
  onNavigateAhorros?: () => void;
  onContributeGoal: (goalId: string, amount: number) => void;
  onAddGoal: (input: Omit<SavingsGoal, 'id'>) => void;
  onAddBudget: (input: Omit<BudgetLimit, 'id'>) => void;
  onAddFixed: (input: Omit<FixedMovement, 'id' | 'active'>) => void;
  onToggleFixed: (id: string) => void;
}

type PlanTab = 'metas' | 'presupuestos' | 'fijos';

export const PlanningView: React.FC<PlanningViewProps> = ({
  period,
  currency,
  hideAmounts,
  darkMode,
  bcvRate,
  goals,
  totalGoalsSaved,
  budgets,
  fixedMovements,
  onSelectPeriod,
  onToggleDarkMode,
  onNavigateResumen,
  onNavigateAhorros,
  onContributeGoal,
  onAddGoal,
  onAddBudget,
  onAddFixed,
  onToggleFixed,
}) => {
  const [activeTab, setActiveTab] = useState<PlanTab>('metas');
  const [contributingGoal, setContributingGoal] = useState<SavingsGoal | null>(
    null
  );
  const [contribAmountStr, setContribAmountStr] = useState('0');
  const [contribError, setContribError] = useState<string | null>(null);

  const [createModalKind, setCreateModalKind] = useState<PlanTab | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newAmountStr, setNewAmountStr] = useState('0');
  const [newFixedDay, setNewFixedDay] = useState('10');
  const [newFixedType, setNewFixedType] = useState<MovementType>('gasto');
  const [createError, setCreateError] = useState<string | null>(null);

  const budgetTotals = useMemo(() => {
    const totalLimit = budgets.reduce((s, b) => s + b.limit, 0);
    const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);
    const pct =
      totalLimit > 0
        ? Math.min(100, Math.round((totalSpent / totalLimit) * 100))
        : 0;
    return { totalLimit, totalSpent, pct };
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

  const ctaLabel =
    activeTab === 'metas'
      ? 'Crear nueva alcancía'
      : activeTab === 'presupuestos'
        ? 'Agregar límite'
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

  const handleConfirmContribution = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contributingGoal) return;
    const amt = parseFormattedAmount(contribAmountStr);
    if (amt <= 0) {
      setContribError('Ingresa un monto mayor a 0');
      return;
    }
    setContribError(null);
    onContributeGoal(contributingGoal.id, amt);
    setContributingGoal(null);
    setContribAmountStr('0');
  };

  const openCreateModal = (kind: PlanTab) => {
    setCreateModalKind(kind);
    setNewTitle('');
    setNewAmountStr('0');
    setNewFixedDay('10');
    setNewFixedType('gasto');
    setCreateError(null);
  };

  const handleConfirmCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFormattedAmount(newAmountStr);
    const label = newTitle.trim();
    if (!createModalKind) return;
    if (!label) {
      setCreateError('Ingresa un nombre válido');
      return;
    }
    if (amount <= 0) {
      setCreateError('Ingresa un monto mayor a 0');
      return;
    }
    setCreateError(null);

    if (createModalKind === 'metas') {
      onAddGoal({
        name: label,
        saved: 0,
        target: amount,
        icon: getCategoryIcon(label, 'ahorro'),
        tone: goals.length % 2 === 0 ? 'saving' : 'butter',
      });
    } else if (createModalKind === 'presupuestos') {
      const tones: BudgetLimit['tone'][] = ['expense', 'butter', 'income'];
      onAddBudget({
        category: label,
        limit: amount,
        icon: getCategoryIcon(label, 'gasto'),
        tone: tones[budgets.length % tones.length],
      });
    } else {
      const dayNum = Math.min(
        28,
        Math.max(1, parseInt(newFixedDay, 10) || 1)
      );
      onAddFixed({
        name: label,
        day: dayNum,
        amount,
        type: newFixedType,
        category: label,
        icon: getCategoryIcon(label, newFixedType),
      });
    }
    setCreateModalKind(null);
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

          {/* Segmented Section Tabs */}
          <div
            role="tablist"
            aria-label="Secciones de planificación"
            className="grid grid-cols-3 gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'metas'}
              onClick={() => setActiveTab('metas')}
              className={`py-gutter-sm px-gutter-sm rounded-full font-label text-label-lg transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                activeTab === 'metas'
                  ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              Alcancías
            </button>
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
              Límites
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

          {/* Panel 1: Alcancías */}
          {activeTab === 'metas' && (
            <div className="flex flex-col gap-gutter-md">
              <div className="rounded-lg bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg p-gutter-md flex items-center justify-between gap-gutter-sm">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm">
                    Total en alcancías y ahorros
                  </span>
                  <span className="font-headline text-headline-lg tabular-nums">
                    {formatCurrency(totalGoalsSaved, currency, hideAmounts)}
                  </span>
                  <span className="font-mono text-label-sm opacity-85 tabular-nums">
                    ≈ {formatUSD(totalGoalsSaved, bcvRate, hideAmounts)} (BCV)
                  </span>
                </div>
                <span className="w-11 h-11 shrink-0 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-saving-fg dark:text-dark-saving-fg inline-flex items-center justify-center">
                  <MaterialIcon name="savings" size={22} />
                </span>
              </div>

              {onNavigateAhorros && (
                <button
                  type="button"
                  onClick={onNavigateAhorros}
                  className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <MaterialIcon
                      name="donut_large"
                      size={18}
                      className="text-saving-fg dark:text-dark-saving-fg"
                    />
                    <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                      Ver en qué estoy ahorrando
                    </span>
                  </div>
                  <MaterialIcon
                    name="chevron_right"
                    size={20}
                    className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                  />
                </button>
              )}

              <div className="flex flex-col gap-gutter-sm">
                {goals.length === 0 ? (
                  <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col items-center text-center gap-gutter-xs">
                    <MaterialIcon
                      name="savings"
                      size={28}
                      className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    />
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Sin alcancías creadas
                    </span>
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Crea tu primera meta de ahorro para hacerle seguimiento en Bs. y USD.
                    </span>
                  </div>
                ) : (
                  goals.map((g) => {
                    const pct =
                      g.target > 0
                        ? Math.min(100, Math.round((g.saved / g.target) * 100))
                        : 0;
                    const missing = Math.max(0, g.target - g.saved);
                    const badgeCls =
                      g.tone === 'saving'
                        ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
                        : 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg';
                    const barCls =
                      g.tone === 'saving'
                        ? 'bg-light-primary-container dark:bg-dark-primary-container'
                        : 'bg-light-tertiary-container dark:bg-dark-tertiary-container';

                    return (
                      <div
                        key={g.id}
                        className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
                      >
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <div className="flex items-center gap-gutter-sm min-w-0">
                            <span
                              className={`w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center ${badgeCls}`}
                            >
                              <MaterialIcon name={g.icon} size={18} />
                            </span>
                            <div className="flex flex-col min-w-0">
                              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                                {g.name}
                              </span>
                              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                Faltan{' '}
                                {formatCurrency(missing, currency, hideAmounts)}
                              </span>
                            </div>
                          </div>
                          <span
                            className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm tabular-nums ${badgeCls}`}
                          >
                            {pct}%
                          </span>
                        </div>

                        <div className="w-full h-2.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${barCls}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {formatCurrency(g.saved, currency, hideAmounts)} /{' '}
                            {formatCurrency(g.target, currency, hideAmounts)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setContributingGoal(g);
                              setContribAmountStr('0');
                              setContribError(null);
                            }}
                            className="min-h-[36px] px-gutter-md py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                          >
                            + Aportar
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Panel 2: Límites */}
          {activeTab === 'presupuestos' && (
            <div className="flex flex-col gap-gutter-md">
              <div className="rounded-lg bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg p-gutter-md flex items-center justify-between gap-gutter-sm">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm">
                    Tope mensual definido
                  </span>
                  <span className="font-headline text-headline-lg tabular-nums">
                    {formatCurrency(
                      budgetTotals.totalLimit,
                      currency,
                      hideAmounts
                    )}
                  </span>
                </div>
                <span className="font-label text-label-sm px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-expense-fg dark:text-dark-expense-fg tabular-nums">
                  {budgetTotals.pct}% usado
                </span>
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
                      Sin límites definidos
                    </span>
                    <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Define topes mensuales por categoría usando el botón inferior.
                    </span>
                  </div>
                ) : (
                  budgets.map((b) => {
                    const c = budgetBarTone(b.tone);
                    return (
                      <div
                        key={b.id}
                        className="p-gutter-md flex flex-col gap-gutter-xs"
                      >
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <div className="flex items-center gap-gutter-sm min-w-0">
                            <span
                              className={`w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center ${c.badge}`}
                            >
                              <MaterialIcon name={b.icon} size={16} />
                            </span>
                            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                              {b.category}
                            </span>
                          </div>
                          <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {formatCurrency(b.spent, currency, hideAmounts)} /{' '}
                            {formatCurrency(b.limit, currency, hideAmounts)}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${c.bar}`}
                            style={{ width: `${b.pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Panel 3: Fijos */}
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
                    const iconCls =
                      item.type === 'ingreso'
                        ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
                        : item.type === 'ahorro'
                          ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
                          : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';

                    return (
                      <div
                        key={item.id}
                        className="p-gutter-md flex items-center justify-between gap-gutter-sm"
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
                            </span>
                          </div>
                        </div>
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
              Metas, límites y fijos
            </h1>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Planificación financiera · {period}
            </span>
          </div>
          <button
            type="button"
            onClick={() => openCreateModal('metas')}
            className="min-h-[44px] inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container dark:hover:text-dark-on-primary-container transition-colors cursor-pointer"
          >
            <MaterialIcon name="add" size={18} />
            <span>Nuevo</span>
          </button>
        </header>

        {/* Desktop Summary Strip */}
        <div className="grid grid-cols-3 gap-gutter-md">
          <div className="rounded-xl bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg p-gutter-md flex items-center justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs min-w-0">
              <span className="font-label text-label-sm">
                Total en alcancías
              </span>
              <span className="font-headline text-headline-lg tabular-nums truncate">
                {formatCurrency(totalGoalsSaved, currency, hideAmounts)}
              </span>
              <span className="font-mono text-label-sm opacity-85 tabular-nums">
                ≈ {formatUSD(totalGoalsSaved, bcvRate, hideAmounts)} (BCV)
              </span>
            </div>
            <span className="w-11 h-11 shrink-0 rounded-full bg-light-surface-container-lowest/80 dark:bg-dark-surface-container-low/80 text-saving-fg dark:text-dark-saving-fg inline-flex items-center justify-center">
              <MaterialIcon name="savings" size={22} />
            </span>
          </div>

          <div className="rounded-xl bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg p-gutter-md flex flex-col justify-between gap-gutter-xs">
            <div className="flex items-start justify-between gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <span className="font-label text-label-sm">
                  Límites del mes
                </span>
                <span className="font-headline text-headline-lg tabular-nums truncate">
                  {formatCurrency(
                    budgetTotals.totalLimit,
                    currency,
                    hideAmounts
                  )}
                </span>
              </div>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest/80 dark:bg-dark-surface-container-low/80 font-label text-label-sm tabular-nums shrink-0">
                {budgetTotals.pct}% usado
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <div className="w-full h-2 rounded-full bg-light-surface-container-lowest/60 dark:bg-dark-surface-container-low/60 overflow-hidden">
                <div
                  className="h-full rounded-full bg-light-secondary dark:bg-dark-secondary transition-all duration-300"
                  style={{ width: `${budgetTotals.pct}%` }}
                />
              </div>
              <span className="font-mono text-label-sm opacity-85 tabular-nums">
                Gastado: {formatCurrency(budgetTotals.totalSpent, currency, hideAmounts)}
              </span>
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md items-start">
          {/* Alcancías */}
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Alcancías
              </h2>
              <div className="flex items-center gap-gutter-xs">
                {onNavigateAhorros && (
                  <button
                    type="button"
                    onClick={onNavigateAhorros}
                    className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Ver por categoría
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openCreateModal('metas')}
                  className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container font-label text-label-sm text-light-primary dark:text-dark-primary hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                >
                  <MaterialIcon name="add" size={15} />
                  <span>Meta</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {goals.length === 0 ? (
                <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col items-center text-center gap-gutter-xs">
                  <MaterialIcon
                    name="savings"
                    size={26}
                    className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  />
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Sin alcancías activas
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Crea una meta para visualizar tu barra de progreso y aportes.
                  </span>
                </div>
              ) : (
                goals.map((g) => {
                  const pct =
                    g.target > 0
                      ? Math.min(100, Math.round((g.saved / g.target) * 100))
                      : 0;
                  const missing = Math.max(0, g.target - g.saved);
                  const badgeCls =
                    g.tone === 'saving'
                      ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
                      : 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg';
                  const barCls =
                    g.tone === 'saving'
                      ? 'bg-light-primary dark:bg-dark-primary'
                      : 'bg-light-tertiary dark:bg-dark-tertiary';

                  return (
                    <div
                      key={g.id}
                      className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
                    >
                      <div className="flex items-center justify-between gap-gutter-xs">
                        <div className="flex items-center gap-gutter-sm min-w-0">
                          <span
                            className={`w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center ${badgeCls}`}
                          >
                            <MaterialIcon name={g.icon} size={18} />
                          </span>
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                              {g.name}
                            </span>
                            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              {missing > 0
                                ? `Faltan ${formatCurrency(missing, currency, hideAmounts)}`
                                : 'Meta completada'}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm tabular-nums shrink-0 ${badgeCls}`}
                        >
                          {pct}%
                        </span>
                      </div>

                      {/* Visual Progress Bar */}
                      <div className="w-full h-2.5 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${barCls}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      {/* Visual Aportado vs Meta establecida */}
                      <div className="grid grid-cols-2 gap-gutter-xs pt-gutter-xs">
                        <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-sm py-gutter-xs flex flex-col">
                          <span className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Aportado
                          </span>
                          <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums truncate">
                            {formatCurrency(g.saved, currency, hideAmounts)}
                          </span>
                          <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {formatUSD(g.saved, bcvRate, hideAmounts)}
                          </span>
                        </div>

                        <div className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-sm py-gutter-xs flex flex-col items-end text-right">
                          <span className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Meta establecida
                          </span>
                          <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums truncate">
                            {formatCurrency(g.target, currency, hideAmounts)}
                          </span>
                          <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {formatUSD(g.target, bcvRate, hideAmounts)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setContributingGoal(g);
                          setContribAmountStr('0');
                          setContribError(null);
                        }}
                        className="w-full min-h-[38px] inline-flex items-center justify-center gap-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
                      >
                        <MaterialIcon name="add" size={16} />
                        <span>Aportar a esta meta</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Límites */}
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Límites del mes
              </h2>
              <button
                type="button"
                onClick={() => openCreateModal('presupuestos')}
                className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-full bg-light-surface-container dark:bg-dark-surface-container font-label text-label-sm text-light-primary dark:text-dark-primary hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <MaterialIcon name="add" size={15} />
                <span>Límite</span>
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
                    Sin límites del mes
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Agrega un tope por categoría para controlar tus gastos mensuales.
                  </span>
                </div>
              ) : (
                budgets.map((b) => {
                  const c = budgetBarTone(b.tone);
                  const remaining = Math.max(0, b.limit - b.spent);
                  return (
                    <div
                      key={b.id}
                      className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
                    >
                      <div className="flex items-center justify-between gap-gutter-xs">
                        <div className="flex items-center gap-gutter-sm min-w-0">
                          <span
                            className={`w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center ${c.badge}`}
                          >
                            <MaterialIcon name={b.icon} size={18} />
                          </span>
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                              {b.category}
                            </span>
                            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              Quedan {formatCurrency(remaining, currency, hideAmounts)}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm tabular-nums shrink-0 ${c.badge}`}
                        >
                          {b.pct}%
                        </span>
                      </div>

                      <div className="w-full h-2.5 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${c.bar}`}
                          style={{ width: `${b.pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        <span>
                          Gastado: {formatCurrency(b.spent, currency, hideAmounts)}
                        </span>
                        <span>
                          Tope: {formatCurrency(b.limit, currency, hideAmounts)}
                        </span>
                      </div>
                    </div>
                  );
                })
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
                          <span className={`font-mono text-label-sm tabular-nums ${textCls}`}>
                            Día {f.day} ·{' '}
                            {formatSignedMovement(
                              f.amount,
                              f.type,
                              currency,
                              hideAmounts
                            )}
                          </span>
                        </div>
                      </div>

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
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Modal: Aportar a alcancía */}
      {contributingGoal && (() => {
        const contribValue = parseFormattedAmount(contribAmountStr);
        const projectedSaved = contributingGoal.saved + contribValue;
        const currentPct =
          contributingGoal.target > 0
            ? Math.min(
                100,
                Math.round(
                  (contributingGoal.saved / contributingGoal.target) * 100
                )
              )
            : 0;
        const projectedPct =
          contributingGoal.target > 0
            ? Math.min(
                100,
                Math.round((projectedSaved / contributingGoal.target) * 100)
              )
            : 0;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
            onClick={() => setContributingGoal(null)}
          >
            <form
              onSubmit={handleConfirmContribution}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex items-center gap-gutter-sm">
                <span className="w-10 h-10 shrink-0 rounded-full bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg inline-flex items-center justify-center">
                  <MaterialIcon name={contributingGoal.icon} size={20} />
                </span>
                <div className="flex flex-col min-w-0">
                  <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                    Aportar a {contributingGoal.name}
                  </h3>
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Meta: {formatCurrency(contributingGoal.target, currency)}
                  </span>
                </div>
              </div>

              {/* Live progress bar preview */}
              <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between font-label text-label-sm tabular-nums">
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Progreso de la meta
                  </span>
                  <span className="text-saving-fg dark:text-dark-saving-fg font-semibold">
                    {currentPct}% → {projectedPct}%
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest overflow-hidden relative">
                  <div
                    className="h-full rounded-full bg-light-primary/40 dark:bg-dark-primary/40 transition-all duration-200 absolute left-0 top-0"
                    style={{ width: `${projectedPct}%` }}
                  />
                  <div
                    className="h-full rounded-full bg-light-primary dark:bg-dark-primary transition-all duration-200 relative"
                    style={{ width: `${currentPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  <span>
                    Actual: {formatCurrency(contributingGoal.saved, currency)}
                  </span>
                  <span>
                    Nuevo: {formatCurrency(projectedSaved, currency)}
                  </span>
                </div>
              </div>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Monto del aporte (Bs.) · ≈{' '}
                  {formatUSD(contribValue, bcvRate)}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  value={contribAmountStr}
                  onFocus={(e) => {
                    if (contribAmountStr === '0') e.target.select();
                  }}
                  onChange={(e) => {
                    setContribAmountStr(normalizeInputAmount(e.target.value));
                    if (contribError) setContribError(null);
                  }}
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              {contribError && (
                <div
                  role="alert"
                  className="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25 font-label text-label-sm text-center"
                >
                  <MaterialIcon name="error" size={16} />
                  <span>{contribError}</span>
                </div>
              )}

              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setContributingGoal(null)}
                  className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
                >
                  Confirmar
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Modal: Crear meta / límite / movimiento fijo */}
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
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {createModalKind === 'metas'
                  ? 'Nueva alcancía'
                  : createModalKind === 'presupuestos'
                    ? 'Nuevo límite'
                    : 'Nuevo movimiento fijo'}
              </h3>
              <div className="flex gap-gutter-xs">
                {(['metas', 'presupuestos', 'fijos'] as PlanTab[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCreateModalKind(k)}
                    className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm cursor-pointer ${
                      createModalKind === k
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {k === 'metas'
                      ? 'Meta'
                      : k === 'presupuestos'
                        ? 'Límite'
                        : 'Fijo'}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {createModalKind === 'presupuestos' ? 'Categoría' : 'Nombre'}
              </span>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={
                  createModalKind === 'metas'
                    ? 'Ej. Notebook nueva'
                    : createModalKind === 'presupuestos'
                      ? 'Ej. Salidas'
                      : 'Ej. Gimnasio'
                }
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {createModalKind === 'metas'
                  ? 'Objetivo (Bs.)'
                  : createModalKind === 'presupuestos'
                    ? 'Tope mensual (Bs.)'
                    : 'Monto (Bs.)'}{' '}
                · ≈{' '}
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

            {createModalKind === 'fijos' && (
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
    </>
  );
};
