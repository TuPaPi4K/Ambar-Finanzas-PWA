import React, { useMemo, useState } from 'react';
import {
  CategoryItem,
  CurrencyCode,
  PeriodId,
  Transaction,
} from '../types/ambar';
import {
  formatCurrency,
  formatDateGroupLabel,
  formatUSD,
  getCategoryIcon,
  getPeriodDisplayLabel,
  getTransactionUSD,
  isYearPeriod,
} from '../utils/format';
import { MaterialIcon } from './MaterialIcon';
import { PeriodSelectorButton } from './PeriodSelectorButton';
import { SpendingInsightsSection } from './SpendingInsightsSection';

interface AnalysisViewProps {
  period: PeriodId;
  currency: CurrencyCode;
  hideAmounts: boolean;
  darkMode: boolean;
  bcvRate: number;
  summary: {
    income: number;
    expense: number;
    saving: number;
    available: number;
    expensePct: number;
    savingPct: number;
    freePct: number;
  };
  allTransactions: Transaction[];
  periodTransactions: Transaction[];
  categories: CategoryItem[];
  onSelectPeriod: (period: PeriodId) => void;
  onToggleDarkMode: () => void;
  onNavigateResumen: () => void;
  onNavigateMovimientos: (txId?: string) => void;
  onNavigatePlanificacion: () => void;
  onOpenReport?: () => void;
}

export const AnalysisView: React.FC<AnalysisViewProps> = ({
  period,
  currency,
  hideAmounts,
  darkMode,
  bcvRate,
  summary,
  allTransactions,
  periodTransactions,
  categories,
  onSelectPeriod,
  onToggleDarkMode,
  onNavigateResumen,
  onNavigateMovimientos,
  onNavigatePlanificacion,
  onOpenReport,
}) => {
  const [peekAmounts, setPeekAmounts] = useState(false);
  const isAnnual = isYearPeriod(period);
  const periodLabel = getPeriodDisplayLabel(period);

  const expenseStats = useMemo(() => {
    const expenses = periodTransactions.filter((t) => t.type === 'gasto');
    const count = expenses.length;
    const total = expenses.reduce((acc, t) => acc + t.amount, 0);
    const avgExpense = count > 0 ? total / count : 0;

    const topExpenses = [...expenses]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    const byCat = new Map<string, { name: string; amount: number }>();
    for (const tx of expenses) {
      const key = tx.category.trim().toLowerCase();
      const existing = byCat.get(key);
      if (existing) existing.amount += tx.amount;
      else byCat.set(key, { name: tx.category, amount: tx.amount });
    }
    const topCategory = Array.from(byCat.values()).sort(
      (a, b) => b.amount - a.amount
    )[0];

    return {
      count,
      total,
      avgExpense,
      topExpenses,
      topCategory: topCategory
        ? {
            name: topCategory.name,
            pct: total > 0 ? Math.round((topCategory.amount / total) * 100) : 0,
          }
        : null,
    };
  }, [periodTransactions]);

  const renderTopExpensesCard = () => (
    <section
      aria-label="Mayores gastos del período"
      className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
    >
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-xs min-w-0">
          <MaterialIcon
            name="leaderboard"
            size={18}
            className="text-expense-fg dark:text-dark-expense-fg shrink-0"
          />
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
            Mayores gastos de {isAnnual ? 'este año' : 'este mes'}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onNavigateMovimientos()}
          className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          Ver todos →
        </button>
      </div>

      {expenseStats.topExpenses.length === 0 ? (
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-sm">
          Sin gastos registrados en {periodLabel}.
        </p>
      ) : (
        <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
          {expenseStats.topExpenses.map((tx, idx) => {
            const usdVal = getTransactionUSD(tx, bcvRate);
            const dateText = (
              tx.isoDate ? formatDateGroupLabel(tx.isoDate) : tx.dateGroup
            ).split(' · ')[0];
            return (
              <button
                key={tx.id}
                type="button"
                onClick={() => onNavigateMovimientos(tx.id)}
                className="w-full text-left py-gutter-xs px-gutter-xs -mx-gutter-xs rounded-md flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-gutter-sm min-w-0">
                  <span className="w-7 h-7 shrink-0 rounded-full bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg inline-flex items-center justify-center font-label text-label-sm tabular-nums">
                    {idx + 1}
                  </span>
                  <MaterialIcon
                    name={tx.icon || getCategoryIcon(tx.category, 'gasto')}
                    size={18}
                    className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {tx.category}
                    </span>
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {tx.note} · {dateText}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col items-end shrink-0 tabular-nums">
                  <span className="font-mono text-mono-md font-semibold text-expense-fg dark:text-dark-expense-fg">
                    -{' '}
                    {formatCurrency(
                      tx.amount,
                      currency,
                      hideAmounts,
                      peekAmounts
                    )}
                  </span>
                  <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    ≈ US$ {hideAmounts && !peekAmounts ? '••' : usdVal.toFixed(2)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );

  const renderQuickActions = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
      <button
        type="button"
        onClick={onNavigatePlanificacion}
        className="text-left rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-gutter-sm min-w-0">
          <span className="w-10 h-10 shrink-0 rounded-full bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg inline-flex items-center justify-center">
            <MaterialIcon name="tune" size={19} />
          </span>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
              Ajustar presupuestos
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              Define topes en tus categorías con mayor gasto
            </span>
          </div>
        </div>
        <MaterialIcon
          name="chevron_right"
          size={20}
          className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
        />
      </button>

      {onOpenReport && (
        <button
          type="button"
          onClick={onOpenReport}
          className="text-left rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span className="w-10 h-10 shrink-0 rounded-full bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg inline-flex items-center justify-center">
              <MaterialIcon name="picture_as_pdf" size={19} />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                Exportar reporte PDF
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                Resumen imprimible de {periodLabel}
              </span>
            </div>
          </div>
          <MaterialIcon
            name="chevron_right"
            size={20}
            className="text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
          />
        </button>
      )}
    </div>
  );

  const renderSummaryStrip = () => (
    <section
      aria-label="Indicadores de gasto y ahorro"
      className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm"
    >
      <div className="rounded-xl bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg p-gutter-md flex flex-col gap-gutter-xs">
        <span className="font-label text-label-sm">
          Total gastado ({expenseStats.count}{' '}
          {expenseStats.count === 1 ? 'gasto' : 'gastos'})
        </span>
        <span className="font-headline text-headline-md tabular-nums truncate">
          {formatCurrency(
            expenseStats.total,
            currency,
            hideAmounts,
            peekAmounts
          )}
        </span>
        <span className="font-mono text-label-sm opacity-85 tabular-nums">
          ≈ {formatUSD(expenseStats.total, bcvRate, hideAmounts, peekAmounts)}
        </span>
      </div>

      <div className="rounded-xl bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg p-gutter-md flex flex-col gap-gutter-xs">
        <span className="font-label text-label-sm">
          Promedio por gasto
        </span>
        <span className="font-headline text-headline-md tabular-nums truncate">
          {formatCurrency(
            expenseStats.avgExpense,
            currency,
            hideAmounts,
            peekAmounts
          )}
        </span>
        <span className="font-label text-label-sm opacity-85 truncate">
          {expenseStats.topCategory
            ? `Mayor: ${expenseStats.topCategory.name} (${expenseStats.topCategory.pct}%)`
            : 'Sin categoría dominante'}
        </span>
      </div>

      <div className="rounded-xl bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg p-gutter-md flex flex-col gap-gutter-xs">
        <span className="font-label text-label-sm">
          Ritmo de ahorro ({summary.savingPct}%)
        </span>
        <span className="font-headline text-headline-md tabular-nums truncate">
          {formatCurrency(summary.saving, currency, hideAmounts, peekAmounts)}
        </span>
        <span className="font-label text-label-sm opacity-85 tabular-nums">
          Disponible libre: {summary.freePct}%
        </span>
      </div>
    </section>
  );

  return (
    <>
      {/* MOBILE VIEW (< lg) */}
      <div className="lg:hidden w-full max-w-md mx-auto flex flex-col gap-gutter-md">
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
              Análisis
            </h1>
          </div>

          <div className="flex items-center gap-gutter-xs shrink-0">
            <PeriodSelectorButton
              period={period}
              onSelectPeriod={onSelectPeriod}
              showIcon={false}
            />
            {hideAmounts && (
              <button
                type="button"
                onClick={() => setPeekAmounts((p) => !p)}
                aria-label={peekAmounts ? 'Ocultar montos' : 'Mostrar montos'}
                className="inline-flex shrink-0 items-center justify-center w-10 h-10 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
              >
                <MaterialIcon
                  name={peekAmounts ? 'visibility_off' : 'visibility'}
                  size={18}
                />
              </button>
            )}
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

        {renderSummaryStrip()}

        <SpendingInsightsSection
          period={period}
          currency={currency}
          hideAmounts={hideAmounts}
          peekAmounts={peekAmounts}
          bcvRate={bcvRate}
          allTransactions={allTransactions}
          periodTransactions={periodTransactions}
          categories={categories}
          showHeader={false}
          onNavigateMovimientos={onNavigateMovimientos}
        />

        {renderTopExpensesCard()}
        {renderQuickActions()}
      </div>

      {/* DESKTOP VIEW (>= lg) */}
      <section className="hidden lg:flex flex-col gap-gutter-lg">
        <header className="flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Análisis y hábitos de gasto
            </h1>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Distribución, comparativa y gastos hormiga · {periodLabel}
            </span>
          </div>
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
            {onOpenReport && (
              <button
                type="button"
                onClick={onOpenReport}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap cursor-pointer"
              >
                <MaterialIcon name="picture_as_pdf" size={17} />
                <span>Reporte PDF</span>
              </button>
            )}
          </div>
        </header>

        {renderSummaryStrip()}

        <SpendingInsightsSection
          period={period}
          currency={currency}
          hideAmounts={hideAmounts}
          peekAmounts={peekAmounts}
          bcvRate={bcvRate}
          allTransactions={allTransactions}
          periodTransactions={periodTransactions}
          categories={categories}
          showHeader={false}
          onNavigateMovimientos={onNavigateMovimientos}
        />

        {renderTopExpensesCard()}
        {renderQuickActions()}
      </section>
    </>
  );
};
