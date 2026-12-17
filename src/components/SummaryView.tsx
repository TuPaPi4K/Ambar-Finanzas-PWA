import React, { useState } from 'react';
import {
  BudgetLimit,
  CategoryItem,
  CurrencyCode,
  DueBill,
  MovementType,
  PeriodId,
  SavingsBucket,
  SavingsGoal,
  Transaction,
} from '../types/ambar';
import {
  formatBCVRate,
  formatCurrency,
  formatDateGroupLabel,
  formatNumberVE,
  formatSignedMovement,
  formatUSD,
  parseFormattedAmount,
} from '../utils/format';
import { AmbarLogo } from './AmbarLogo';
import { MaterialIcon } from './MaterialIcon';
import { PeriodSelectorButton } from './PeriodSelectorButton';
import { QuickEntryPanel } from './QuickEntryPanel';

interface SummaryViewProps {
  period: PeriodId;
  currency: CurrencyCode;
  hideAmounts: boolean;
  darkMode: boolean;
  bcvRate: number;
  bcvUpdatedAt: string;
  bcvLoading: boolean;
  bcvError: string | null;
  onRefreshBCV: () => void;
  summary: {
    income: number;
    expense: number;
    saving: number;
    available: number;
    expensePct: number;
    savingPct: number;
    freePct: number;
  };
  categories: CategoryItem[];
  budgets: (BudgetLimit & { spent: number; pct: number })[];
  goals: SavingsGoal[];
  savingsBuckets: SavingsBucket[];
  totalGoalsSaved: number;
  dueBills: DueBill[];
  recentTransactions: Transaction[];
  onSelectPeriod: (period: PeriodId) => void;
  onToggleDarkMode: () => void;
  onSaveMovement: (input: {
    type: MovementType;
    amount: number;
    category: string;
    note: string;
    dateGroup: string;
    isoDate?: string;
    recurring: boolean;
  }) => void;
  onAddDueBill: (input: {
    name: string;
    dueText: string;
    amount: number;
    category: string;
  }) => void;
  onPayBill: (billId: string) => void;
  onNavigateMovimientos: (txId?: string) => void;
  onNavigateAhorros: () => void;
  onNavigatePlanificacion: () => void;
  onAddCategory: (input: {
    name: string;
    icon: string;
    type: MovementType;
  }) => void;
  onUpdateCategory: (id: string, patch: { name: string; icon: string }) => void;
  onDeleteCategory: (id: string) => void;
}

export const SummaryView: React.FC<SummaryViewProps> = ({
  period,
  currency,
  hideAmounts,
  darkMode,
  bcvRate,
  bcvUpdatedAt,
  bcvLoading,
  bcvError,
  onRefreshBCV,
  summary,
  categories,
  budgets,
  goals,
  savingsBuckets,
  totalGoalsSaved,
  dueBills,
  recentTransactions,
  onSelectPeriod,
  onToggleDarkMode,
  onSaveMovement,
  onAddDueBill,
  onPayBill,
  onNavigateMovimientos,
  onNavigateAhorros,
  onNavigatePlanificacion,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
}) => {
  const [peekAmounts, setPeekAmounts] = useState(false);
  const [isAddBillOpen, setIsAddBillOpen] = useState(false);
  const [billName, setBillName] = useState('');
  const [billDueText, setBillDueText] = useState('');
  const [billAmountStr, setBillAmountStr] = useState('0');
  const [billError, setBillError] = useState<string | null>(null);
  const expenseCategories = categories.filter((c) => c.type === 'gasto');
  const [billCategory, setBillCategory] = useState(
    expenseCategories[0]?.name || 'Hogar'
  );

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

  const openAddBillModal = () => {
    setBillName('');
    setBillDueText('');
    setBillAmountStr('0');
    setBillError(null);
    setBillCategory(
      expenseCategories.find((c) => c.name === 'Hogar')?.name ||
        expenseCategories[0]?.name ||
        'Hogar'
    );
    setIsAddBillOpen(true);
  };

  const handleConfirmAddBill = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFormattedAmount(billAmountStr);
    if (!billName.trim()) {
      setBillError('Ingresa el nombre del pago');
      return;
    }
    if (amount <= 0) {
      setBillError('Ingresa un monto mayor a 0');
      return;
    }
    setBillError(null);
    onAddDueBill({
      name: billName.trim(),
      dueText: billDueText.trim() || 'Esta semana',
      amount,
      category: billCategory,
    });
    setIsAddBillOpen(false);
  };

  const totalPatrimonioBs = summary.available + totalGoalsSaved;
  const activeSavingsBuckets = savingsBuckets.filter(
    (b) => b.totalSaved > 0 || b.target > 0
  );

  const formattedUpdated = (() => {
    try {
      const d = new Date(bcvUpdatedAt);
      if (Number.isNaN(d.getTime())) return 'Hoy';
      return d.toLocaleDateString('es-VE', {
        day: '2-digit',
        month: 'short',
      });
    } catch {
      return 'Hoy';
    }
  })();

  const budgetColors = (tone: BudgetLimit['tone']) => {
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

  const renderBCVCalculationCard = () => (
    <section
      aria-label="Cálculo en dólares BCV"
      className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
    >
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex flex-col">
          <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
            Tu dinero en dólares (BCV)
          </h2>
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            1 USD = {formatBCVRate(bcvRate)} · {formattedUpdated}
          </span>
        </div>
        <button
          type="button"
          onClick={onRefreshBCV}
          disabled={bcvLoading}
          aria-label="Actualizar tasa BCV"
          className="min-h-[36px] inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          <MaterialIcon
            name="sync"
            size={16}
            className={bcvLoading ? 'animate-spin' : ''}
          />
          <span>{bcvLoading ? 'Actualizando' : 'Actualizar'}</span>
        </button>
      </div>

      {bcvError && (
        <p className="font-label text-label-sm text-butter-fg dark:text-dark-butter-fg bg-butter-bg dark:bg-dark-butter-bg px-gutter-sm py-gutter-xs rounded-md">
          {bcvError}
        </p>
      )}

      <div className="rounded-lg bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg p-gutter-md flex items-center justify-between gap-gutter-sm">
        <div className="flex flex-col">
          <span className="font-label text-label-sm">
            Total en dólares (Disponible + Alcancías)
          </span>
          <span className="font-body text-body-md opacity-85 tabular-nums">
            {formatCurrency(
              totalPatrimonioBs,
              currency,
              hideAmounts,
              peekAmounts
            )}
          </span>
        </div>
        <span className="font-display text-headline-md font-bold tabular-nums shrink-0">
          {formatUSD(totalPatrimonioBs, bcvRate, hideAmounts, peekAmounts)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-gutter-sm">
        <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Disponible del mes
          </span>
          <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {formatUSD(summary.available, bcvRate, hideAmounts, peekAmounts)}
          </span>
        </div>
        <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            En alcancías
          </span>
          <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {formatUSD(totalGoalsSaved, bcvRate, hideAmounts, peekAmounts)}
          </span>
        </div>
      </div>
    </section>
  );

  return (
    <>
      {/* MOBILE VIEW (< lg): Mirrors Resumen_del_mes.html */}
      <div className="lg:hidden w-full max-w-md mx-auto flex flex-col gap-gutter-md">
        <header className="flex items-center justify-between gap-gutter-xs sm:gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm min-w-0">
            <button
              type="button"
              onClick={() => onNavigateMovimientos()}
              aria-label="Ver historial de movimientos"
              className="inline-flex shrink-0 items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface transition-colors hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
            >
              <MaterialIcon name="receipt_long" size={20} />
            </button>
            <AmbarLogo className="w-7 h-7" />
            <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface whitespace-nowrap shrink-0">
              Ambar
            </span>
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

        {/* Balance Hero */}
        <section
          aria-label="Balance disponible"
          className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Disponible este mes
            </span>
            <div className="flex items-center gap-gutter-xs">
              {hideAmounts && (
                <button
                  type="button"
                  onClick={() => setPeekAmounts((p) => !p)}
                  aria-label={peekAmounts ? 'Ocultar montos' : 'Mostrar montos'}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                >
                  <MaterialIcon
                    name={peekAmounts ? 'visibility_off' : 'visibility'}
                    size={16}
                  />
                </button>
              )}
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg font-label text-label-sm tabular-nums">
                {summary.freePct}% libre
              </span>
            </div>
          </div>

          <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {formatCurrency(
              summary.available,
              currency,
              hideAmounts,
              peekAmounts
            )}
          </h1>

          <div className="font-mono text-mono-md text-income-fg dark:text-dark-income-fg tabular-nums">
            ≈ {formatUSD(summary.available, bcvRate, hideAmounts, peekAmounts)}{' '}
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              · BCV {formatBCVRate(bcvRate)}
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden flex">
            <div
              className="h-full bg-light-secondary-container dark:bg-dark-secondary-container transition-all duration-300"
              style={{ width: `${summary.expensePct}%` }}
            />
            <div
              className="h-full bg-saving-bg dark:bg-dark-saving-bg transition-all duration-300"
              style={{ width: `${summary.savingPct}%` }}
            />
          </div>

          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            Gastaste {summary.expensePct}% y ahorraste {summary.savingPct}% de
            tus ingresos.
          </p>
        </section>

        {/* Quick Stats Strip */}
        <section
          aria-label="Resumen rápido"
          className="grid grid-cols-3 gap-gutter-xs sm:gap-gutter-sm"
        >
          <div className="min-w-0 rounded-lg bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg px-gutter-sm sm:px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-xs min-w-0">
              <MaterialIcon name="south_west" size={16} />
              <span className="font-label text-label-sm truncate">Ingresos</span>
            </div>
            <span className="font-mono text-mono-md font-semibold tabular-nums truncate">
              {formatCurrency(
                summary.income,
                currency,
                hideAmounts,
                peekAmounts
              )}
            </span>
          </div>

          <div className="min-w-0 rounded-lg bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg px-gutter-sm sm:px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-xs min-w-0">
              <MaterialIcon name="north_east" size={16} />
              <span className="font-label text-label-sm truncate">Gastos</span>
            </div>
            <span className="font-mono text-mono-md font-semibold tabular-nums truncate">
              {formatCurrency(
                summary.expense,
                currency,
                hideAmounts,
                peekAmounts
              )}
            </span>
          </div>

          <div className="min-w-0 rounded-lg bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg px-gutter-sm sm:px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-xs min-w-0">
              <MaterialIcon name="savings" size={16} />
              <span className="font-label text-label-sm truncate">Ahorro</span>
            </div>
            <span className="font-mono text-mono-md font-semibold tabular-nums truncate">
              {formatCurrency(
                summary.saving,
                currency,
                hideAmounts,
                peekAmounts
              )}
            </span>
          </div>
        </section>

        {/* Dedicated USD BCV Calculation Card */}
        {renderBCVCalculationCard()}

        {/* Key Category Budgets */}
        <section
          aria-labelledby="mob-budgets-heading"
          className="flex flex-col gap-gutter-sm"
        >
          <div className="flex items-center justify-between">
            <h2
              id="mob-budgets-heading"
              className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Presupuestos
            </h2>
            <button
              type="button"
              onClick={onNavigatePlanificacion}
              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer"
            >
              Top categorías
            </button>
          </div>

          <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            {budgets.length === 0 ? (
              <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Sin límites configurados este mes
                </span>
                <button
                  type="button"
                  onClick={onNavigatePlanificacion}
                  className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm whitespace-nowrap cursor-pointer"
                >
                  Crear límite
                </button>
              </div>
            ) : (
              budgets.slice(0, 3).map((b) => {
                const c = budgetColors(b.tone);
                return (
                  <div key={b.id} className="flex flex-col gap-gutter-xs">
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
                        {formatCurrency(
                          b.spent,
                          currency,
                          hideAmounts,
                          peekAmounts
                        )}{' '}
                        /{' '}
                        {formatCurrency(
                          b.limit,
                          currency,
                          hideAmounts,
                          peekAmounts
                        )}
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
        </section>

        {/* Savings Breakdown ("En qué estoy ahorrando") */}
        <section
          aria-labelledby="mob-goals-heading"
          className="flex flex-col gap-gutter-sm"
        >
          <div className="flex items-center justify-between">
            <h2
              id="mob-goals-heading"
              className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
            >
              En qué estás ahorrando
            </h2>
            <button
              type="button"
              onClick={onNavigateAhorros}
              className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
            >
              Ver módulo →
            </button>
          </div>

          {activeSavingsBuckets.length === 0 ? (
            <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Sin ahorros registrados aún
              </span>
              <button
                type="button"
                onClick={onNavigateAhorros}
                className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm whitespace-nowrap cursor-pointer"
              >
                Ver ahorros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-gutter-sm items-stretch">
              {activeSavingsBuckets.slice(0, 4).map((b) => {
                const pct = b.target > 0 ? b.targetPct : b.sharePct;
                const toneCls =
                  b.tone === 'saving'
                    ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
                    : 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg';
                return (
                  <button
                    key={b.key}
                    type="button"
                    onClick={onNavigateAhorros}
                    className="text-left h-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center ${toneCls}`}
                      >
                        <MaterialIcon name={b.icon} size={16} />
                      </span>
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {pct}%
                      </span>
                    </div>
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {b.name}
                      </span>
                      <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
                        {formatCurrency(
                          b.totalSaved,
                          currency,
                          hideAmounts,
                          peekAmounts
                        )}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Due Bills */}
        <section
          aria-labelledby="mob-due-heading"
          className="flex flex-col gap-gutter-sm"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2
              id="mob-due-heading"
              className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
            >
              Próximos vencimientos
            </h2>
            <button
              type="button"
              onClick={openAddBillModal}
              className="min-h-[34px] inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap cursor-pointer"
            >
              <MaterialIcon name="add" size={16} />
              <span>Agregar</span>
            </button>
          </div>

          <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {dueBills.length === 0 ? (
              <div className="p-gutter-md flex items-center justify-between gap-gutter-sm">
                <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Sin vencimientos pendientes
                </span>
                <button
                  type="button"
                  onClick={openAddBillModal}
                  className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm whitespace-nowrap cursor-pointer"
                >
                  Agregar
                </button>
              </div>
            ) : (
              dueBills.map((bill) => {
                const isPaid = bill.paidPeriods.includes(period);
                const iconCls =
                  bill.tone === 'butter'
                    ? 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg'
                    : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';
                return (
                  <div
                    key={bill.id}
                    className="p-gutter-md flex items-center justify-between gap-gutter-sm"
                  >
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span
                        className={`w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center ${iconCls}`}
                      >
                        <MaterialIcon name={bill.icon} size={18} />
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {bill.name}
                        </span>
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {isPaid ? 'Pagado este mes' : bill.dueText}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-gutter-sm shrink-0">
                      <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {formatCurrency(
                          bill.amount,
                          currency,
                          hideAmounts,
                          peekAmounts
                        )}
                      </span>
                      <button
                        type="button"
                        disabled={isPaid}
                        onClick={() => onPayBill(bill.id)}
                        className={`min-h-[36px] px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer disabled:cursor-default ${
                          isPaid
                            ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
                            : bill.tone === 'butter'
                              ? 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg hover:opacity-90'
                              : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                        }`}
                      >
                        {isPaid ? 'Pagado' : 'Pagar'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* DESKTOP VIEW (>= lg): Mirrors Ambar___Escritorio__PWA_.html */}
      <section className="hidden lg:grid lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left Column (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Resumen del mes
            </h1>
            <div className="flex items-center gap-gutter-sm">
              {hideAmounts && (
                <button
                  type="button"
                  onClick={() => setPeekAmounts((p) => !p)}
                  aria-label={peekAmounts ? 'Ocultar montos' : 'Mostrar montos'}
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                >
                  <MaterialIcon
                    name={peekAmounts ? 'visibility_off' : 'visibility'}
                    size={16}
                  />
                  <span>{peekAmounts ? 'Ocultar' : 'Ver montos'}</span>
                </button>
              )}
              <span className="px-gutter-md py-gutter-xs rounded-full bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg font-label text-label-sm tabular-nums">
                {summary.freePct}% libre
              </span>
            </div>
          </header>

          {/* Balance Hero */}
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Disponible este mes
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {period}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
              <div className="font-display text-display-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatCurrency(
                  summary.available,
                  currency,
                  hideAmounts,
                  peekAmounts
                )}
              </div>
              <div className="font-mono text-headline-md text-income-fg dark:text-dark-income-fg tabular-nums">
                ≈ {formatUSD(summary.available, bcvRate, hideAmounts, peekAmounts)}
              </div>
            </div>
            <div className="w-full h-3 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden flex">
              <div
                className="h-full bg-light-secondary-container dark:bg-dark-secondary-container transition-all duration-300"
                style={{ width: `${summary.expensePct}%` }}
              />
              <div
                className="h-full bg-saving-bg dark:bg-dark-saving-bg transition-all duration-300"
                style={{ width: `${summary.savingPct}%` }}
              />
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Gastaste {summary.expensePct}% y ahorraste {summary.savingPct}% de
              tus ingresos · Tasa BCV: {formatBCVRate(bcvRate)}
            </p>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-3 gap-gutter-sm">
            <div className="rounded-xl bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg p-gutter-md flex flex-col gap-gutter-xs">
              <div className="flex items-center gap-gutter-xs">
                <MaterialIcon name="south_west" size={16} />
                <span className="font-label text-label-sm">Ingresos</span>
              </div>
              <span className="font-mono text-mono-md font-semibold tabular-nums">
                {formatCurrency(
                  summary.income,
                  currency,
                  hideAmounts,
                  peekAmounts
                )}
              </span>
              <span className="font-mono text-label-sm opacity-80 tabular-nums">
                {formatUSD(summary.income, bcvRate, hideAmounts, peekAmounts)}
              </span>
            </div>
            <div className="rounded-xl bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg p-gutter-md flex flex-col gap-gutter-xs">
              <div className="flex items-center gap-gutter-xs">
                <MaterialIcon name="north_east" size={16} />
                <span className="font-label text-label-sm">Gastos</span>
              </div>
              <span className="font-mono text-mono-md font-semibold tabular-nums">
                {formatCurrency(
                  summary.expense,
                  currency,
                  hideAmounts,
                  peekAmounts
                )}
              </span>
              <span className="font-mono text-label-sm opacity-80 tabular-nums">
                {formatUSD(summary.expense, bcvRate, hideAmounts, peekAmounts)}
              </span>
            </div>
            <div className="rounded-xl bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg p-gutter-md flex flex-col gap-gutter-xs">
              <div className="flex items-center gap-gutter-xs">
                <MaterialIcon name="savings" size={16} />
                <span className="font-label text-label-sm">Ahorro</span>
              </div>
              <span className="font-mono text-mono-md font-semibold tabular-nums">
                {formatCurrency(
                  summary.saving,
                  currency,
                  hideAmounts,
                  peekAmounts
                )}
              </span>
              <span className="font-mono text-label-sm opacity-80 tabular-nums">
                {formatUSD(summary.saving, bcvRate, hideAmounts, peekAmounts)}
              </span>
            </div>
          </div>

          {/* Dedicated USD BCV Calculation Card */}
          {renderBCVCalculationCard()}

          {/* Presupuestos clave */}
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Presupuestos clave
              </h2>
              <button
                type="button"
                onClick={onNavigatePlanificacion}
                className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer"
              >
                Top categorías
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {budgets.length === 0 ? (
                <div className="py-gutter-xs flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Aún no has definido límites de gasto para este mes.
                  </span>
                  <button
                    type="button"
                    onClick={onNavigatePlanificacion}
                    className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm whitespace-nowrap cursor-pointer"
                  >
                    Configurar límites
                  </button>
                </div>
              ) : (
                budgets.slice(0, 3).map((b) => {
                  const c = budgetColors(b.tone);
                  return (
                    <div key={b.id} className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-gutter-sm">
                          <span
                            className={`w-7 h-7 rounded-full inline-flex items-center justify-center ${c.badge}`}
                          >
                            <MaterialIcon name={b.icon} size={15} />
                          </span>
                          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                            {b.category}
                          </span>
                        </div>
                        <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {formatCurrency(
                            b.spent,
                            currency,
                            hideAmounts,
                            peekAmounts
                          )}{' '}
                          /{' '}
                          {formatCurrency(
                            b.limit,
                            currency,
                            hideAmounts,
                            peekAmounts
                          )}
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

          {/* Últimos movimientos */}
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Últimos movimientos
              </h2>
              <button
                type="button"
                onClick={() => onNavigateMovimientos()}
                className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:underline cursor-pointer"
              >
                Ver todos
              </button>
            </div>

            <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {recentTransactions.length === 0 ? (
                <div className="py-gutter-sm font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Sin movimientos registrados este mes. Usa el panel derecho para registrar tu primer ingreso, gasto o ahorro.
                </div>
              ) : (
                recentTransactions.slice(0, 4).map((tx) => {
                  const iconCls =
                    tx.type === 'ingreso'
                      ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
                      : tx.type === 'ahorro'
                        ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
                        : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';
                  const amtCls =
                    tx.type === 'ingreso'
                      ? 'text-income-fg dark:text-dark-income-fg'
                      : tx.type === 'ahorro'
                        ? 'text-saving-fg dark:text-dark-saving-fg'
                        : 'text-light-on-surface dark:text-dark-on-surface';

                  return (
                    <button
                      key={tx.id}
                      type="button"
                      onClick={() => onNavigateMovimientos(tx.id)}
                      className="w-full text-left py-gutter-xs flex items-center justify-between hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container rounded-md px-gutter-xs transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <span
                          className={`w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center ${iconCls}`}
                        >
                          <MaterialIcon name={tx.icon} size={16} />
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {tx.category}
                          </span>
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            {tx.note} ·{' '}
                            {(tx.isoDate
                              ? formatDateGroupLabel(tx.isoDate)
                              : tx.dateGroup
                            ).split(' · ')[0]}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`font-mono text-mono-md font-semibold tabular-nums shrink-0 ${amtCls}`}
                      >
                        {formatSignedMovement(
                          tx.amount,
                          tx.type,
                          currency,
                          hideAmounts,
                          peekAmounts
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Column (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-md">
          <QuickEntryPanel
            variant="compact"
            currency={currency}
            hideAmounts={hideAmounts}
            darkMode={darkMode}
            bcvRate={bcvRate}
            categories={categories}
            budgets={budgets}
            goals={goals}
            onAddCategory={onAddCategory}
            onUpdateCategory={onUpdateCategory}
            onDeleteCategory={onDeleteCategory}
            onSaveMovement={onSaveMovement}
          />

          {/* En qué estás ahorrando */}
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                En qué estás ahorrando
              </h2>
              <button
                type="button"
                onClick={onNavigateAhorros}
                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap cursor-pointer"
              >
                Ver módulo →
              </button>
            </div>

            {activeSavingsBuckets.length === 0 ? (
              <div className="py-gutter-xs flex items-center justify-between gap-gutter-sm">
                <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Aún no has registrado ahorros por categoría.
                </span>
                <button
                  type="button"
                  onClick={onNavigateAhorros}
                  className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm whitespace-nowrap cursor-pointer"
                >
                  Abrir módulo
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-gutter-sm items-stretch">
                {activeSavingsBuckets.slice(0, 4).map((b) => {
                  const pct = b.target > 0 ? b.targetPct : b.sharePct;
                  const toneCls =
                    b.tone === 'saving'
                      ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
                      : 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg';
                  return (
                    <button
                      key={b.key}
                      type="button"
                      onClick={onNavigateAhorros}
                      className={`text-left h-full rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-xs transition-opacity hover:opacity-90 cursor-pointer ${toneCls}`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <MaterialIcon name={b.icon} size={18} />
                        <span className="font-label text-label-sm tabular-nums">
                          {pct}%
                        </span>
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-title-md truncate">
                          {b.name}
                        </span>
                        <span className="font-mono text-mono-md tabular-nums truncate">
                          {formatCurrency(
                            b.totalSaved,
                            currency,
                            hideAmounts,
                            peekAmounts
                          )}
                        </span>
                        <span className="font-mono text-label-sm opacity-80 tabular-nums truncate">
                          {formatUSD(
                            b.totalSaved,
                            bcvRate,
                            hideAmounts,
                            peekAmounts
                          )}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Próximos vencimientos */}
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Próximos vencimientos
              </h2>
              <button
                type="button"
                onClick={openAddBillModal}
                className="min-h-[34px] inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap cursor-pointer"
              >
                <MaterialIcon name="add" size={16} />
                <span>Agregar</span>
              </button>
            </div>

            <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {dueBills.length === 0 ? (
                <div className="py-gutter-xs flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Sin vencimientos registrados.
                  </span>
                  <button
                    type="button"
                    onClick={openAddBillModal}
                    className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm whitespace-nowrap cursor-pointer"
                  >
                    Agregar vencimiento
                  </button>
                </div>
              ) : (
                dueBills.map((bill) => {
                  const isPaid = bill.paidPeriods.includes(period);
                  const iconCls =
                    bill.tone === 'butter'
                      ? 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg'
                      : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';
                  return (
                    <div
                      key={bill.id}
                      className="py-gutter-xs flex items-center justify-between gap-gutter-sm"
                    >
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <span
                          className={`w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center ${iconCls}`}
                        >
                          <MaterialIcon name={bill.icon} size={16} />
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {bill.name}
                          </span>
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {isPaid ? 'Pagado este mes' : bill.dueText}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-gutter-sm shrink-0">
                        <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                          {formatCurrency(
                            bill.amount,
                            currency,
                            hideAmounts,
                            peekAmounts
                          )}
                        </span>
                        <button
                          type="button"
                          disabled={isPaid}
                          onClick={() => onPayBill(bill.id)}
                          className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm transition-colors cursor-pointer disabled:cursor-default ${
                            isPaid
                              ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
                              : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                          }`}
                        >
                          {isPaid ? 'Pagado' : 'Pagar'}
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

      {/* Modal: Agregar próximo vencimiento */}
      {isAddBillOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setIsAddBillOpen(false)}
        >
          <form
            onSubmit={handleConfirmAddBill}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Nuevo vencimiento
              </h3>
              <button
                type="button"
                onClick={() => setIsAddBillOpen(false)}
                aria-label="Cerrar"
                className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <MaterialIcon name="close" size={18} />
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Nombre del pago
              </span>
              <input
                type="text"
                required
                value={billName}
                onChange={(e) => setBillName(e.target.value)}
                placeholder="Ej. Electricidad, Internet, Condominio"
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Monto (Bs.) · ≈{' '}
                {formatUSD(parseFormattedAmount(billAmountStr), bcvRate)}
              </span>
              <input
                type="text"
                required
                inputMode="decimal"
                value={billAmountStr}
                onFocus={(e) => {
                  if (billAmountStr === '0') e.target.select();
                }}
                onChange={(e) =>
                  setBillAmountStr(normalizeInputAmount(e.target.value))
                }
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
              />
            </label>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Fecha o aviso
                </span>
                <input
                  type="text"
                  value={billDueText}
                  onChange={(e) => setBillDueText(e.target.value)}
                  placeholder="Ej. Vence en 5 días"
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Categoría
                </span>
                <select
                  value={billCategory}
                  onChange={(e) => setBillCategory(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {(expenseCategories.length > 0
                    ? expenseCategories
                    : [{ id: 'fallback-hogar', name: 'Hogar' }]
                  ).map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {billError && (
              <div
                role="alert"
                className="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25 font-label text-label-sm text-center"
              >
                <MaterialIcon name="error" size={16} />
                <span>{billError}</span>
              </div>
            )}

            <div className="flex items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setIsAddBillOpen(false)}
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
