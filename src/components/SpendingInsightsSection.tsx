import React, { useMemo, useState } from 'react';
import {
  CategoryItem,
  CurrencyCode,
  PeriodId,
  Transaction,
} from '../types/ambar';
import {
  formatCurrency,
  formatUSD,
  getCategoryIcon,
  getPeriodDisplayLabel,
  getTransactionUSD,
  isYearPeriod,
  shiftPeriod,
  transactionMatchesPeriod,
} from '../utils/format';
import { MaterialIcon } from './MaterialIcon';

interface SpendingInsightsSectionProps {
  period: PeriodId;
  currency: CurrencyCode;
  hideAmounts: boolean;
  peekAmounts?: boolean;
  bcvRate: number;
  allTransactions: Transaction[];
  periodTransactions: Transaction[];
  categories: CategoryItem[];
  showHeader?: boolean;
  onNavigateMovimientos: (txId?: string) => void;
}

const CAT_BAR_COLORS = [
  'bg-light-secondary dark:bg-dark-secondary',
  'bg-light-primary dark:bg-dark-primary',
  'bg-light-tertiary dark:bg-dark-tertiary',
  'bg-butter-fg dark:bg-dark-butter-fg',
  'bg-expense-fg dark:bg-dark-expense-fg',
  'bg-light-outline dark:bg-dark-outline',
];

const ANT_THRESHOLDS_USD = [5, 10, 15] as const;

export const SpendingInsightsSection: React.FC<
  SpendingInsightsSectionProps
> = ({
  period,
  currency,
  hideAmounts,
  peekAmounts = false,
  bcvRate,
  allTransactions,
  periodTransactions,
  categories,
  showHeader = true,
  onNavigateMovimientos,
}) => {
  const [antThresholdUsd, setAntThresholdUsd] = useState<number>(10);
  const annualView = isYearPeriod(period);
  const periodLabel = getPeriodDisplayLabel(period);

  // 1. ¿En qué se me va el dinero? — Gastos del mes por categoría (%)
  const categoryBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { category: string; icon: string; amount: number; usd: number; count: number }
    >();
    let totalExpense = 0;

    for (const tx of periodTransactions) {
      if (tx.type !== 'gasto') continue;
      totalExpense += tx.amount;
      const key = tx.category.trim().toLowerCase();
      const matchedCat = categories.find(
        (c) => c.type === 'gasto' && c.name.trim().toLowerCase() === key
      );
      const existing = map.get(key);
      const txUsd = getTransactionUSD(tx, bcvRate);
      if (existing) {
        existing.amount += tx.amount;
        existing.usd += txUsd;
        existing.count += 1;
      } else {
        map.set(key, {
          category: matchedCat?.name || tx.category,
          icon: matchedCat?.icon || tx.icon || getCategoryIcon(tx.category, 'gasto'),
          amount: tx.amount,
          usd: txUsd,
          count: 1,
        });
      }
    }

    const sorted = Array.from(map.values()).sort((a, b) => b.amount - a.amount);
    const items = sorted.map((item) => ({
      ...item,
      pct: totalExpense > 0 ? Math.round((item.amount / totalExpense) * 100) : 0,
      exactPct: totalExpense > 0 ? (item.amount / totalExpense) * 100 : 0,
    }));

    return { totalExpense, items };
  }, [periodTransactions, categories, bcvRate]);

  // 2. Comparativa mensual o anual (Ingresos vs Gastos vs Ahorros + mensajes contra período anterior)
  const { monthlyTrend, comparisonInsights, previousPeriod } = useMemo(() => {
    const annual = isYearPeriod(period);
    const chronoPeriods = [
      shiftPeriod(period, -2),
      shiftPeriod(period, -1),
      period,
    ];

    const trend = chronoPeriods.map((p) => {
      let income = 0;
      let expense = 0;
      let saving = 0;
      let count = 0;
      for (const tx of allTransactions) {
        if (!transactionMatchesPeriod(tx.period, p)) continue;
        count += 1;
        if (tx.type === 'ingreso') income += tx.amount;
        else if (tx.type === 'gasto') expense += tx.amount;
        else saving += tx.amount;
      }
      return {
        period: p,
        shortLabel: annual ? p.replace(/^Año\s+/i, '') : p.split(' ')[0],
        income,
        expense,
        saving,
        count,
        isCurrent: p === period,
      };
    });

    const prevPeriod: PeriodId = shiftPeriod(period, -1);

    const insights: {
      id: string;
      text: string;
      tone: 'good' | 'warn' | 'neutral';
      icon: string;
    }[] = [];

    if (prevPeriod) {
      const currStats = trend.find((t) => t.period === period);
      const prevStats = trend.find((t) => t.period === prevPeriod);

      if (currStats && prevStats && prevStats.count > 0) {
        const subjectLabel = annual ? 'Este año' : 'Este mes';
        if (prevStats.expense > 0 && currStats.expense > 0) {
          const expDeltaPct = Math.round(
            ((currStats.expense - prevStats.expense) / prevStats.expense) * 100
          );
          if (expDeltaPct < 0) {
            insights.push({
              id: 'total-exp',
              text: `${subjectLabel} llevas ${Math.abs(expDeltaPct)}% menos en gastos totales que en ${prevPeriod}.`,
              tone: 'good',
              icon: 'trending_down',
            });
          } else if (expDeltaPct > 0) {
            insights.push({
              id: 'total-exp',
              text: `Llevas ${expDeltaPct}% más en gastos totales que en ${prevPeriod}.`,
              tone: 'warn',
              icon: 'trending_up',
            });
          } else {
            insights.push({
              id: 'total-exp',
              text: `Tus gastos totales están al mismo nivel que en ${prevPeriod}.`,
              tone: 'neutral',
              icon: 'trending_flat',
            });
          }
        }

        // Category-level comparisons
        const currByCat = new Map<string, { label: string; amount: number }>();
        const prevByCat = new Map<string, { label: string; amount: number }>();

        for (const tx of allTransactions) {
          if (tx.type !== 'gasto') continue;
          const key = tx.category.trim().toLowerCase();
          if (transactionMatchesPeriod(tx.period, period)) {
            const existing = currByCat.get(key);
            if (existing) existing.amount += tx.amount;
            else currByCat.set(key, { label: tx.category, amount: tx.amount });
          } else if (transactionMatchesPeriod(tx.period, prevPeriod)) {
            const existing = prevByCat.get(key);
            if (existing) existing.amount += tx.amount;
            else prevByCat.set(key, { label: tx.category, amount: tx.amount });
          }
        }

        const catDiffs: {
          key: string;
          label: string;
          pctDiff: number;
          absDiff: number;
        }[] = [];

        for (const [key, currCat] of currByCat.entries()) {
          const prevCat = prevByCat.get(key);
          if (!prevCat || prevCat.amount <= 0) continue;
          const pctDiff = Math.round(
            ((currCat.amount - prevCat.amount) / prevCat.amount) * 100
          );
          if (pctDiff !== 0) {
            catDiffs.push({
              key,
              label: currCat.label,
              pctDiff,
              absDiff: Math.abs(currCat.amount - prevCat.amount),
            });
          }
        }

        catDiffs.sort((a, b) => b.absDiff - a.absDiff);
        for (const item of catDiffs.slice(0, 2)) {
          if (item.pctDiff < 0) {
            insights.push({
              id: `cat-${item.key}`,
              text: `Este mes llevas ${Math.abs(item.pctDiff)}% menos en ${item.label} que en ${prevPeriod}.`,
              tone: 'good',
              icon: 'south',
            });
          } else {
            insights.push({
              id: `cat-${item.key}`,
              text: `Tu gasto en ${item.label} subió ${item.pctDiff}% frente a ${prevPeriod}.`,
              tone: 'warn',
              icon: 'north',
            });
          }
        }

        if (prevStats.saving > 0 && currStats.saving > 0) {
          const savDeltaPct = Math.round(
            ((currStats.saving - prevStats.saving) / prevStats.saving) * 100
          );
          if (savDeltaPct > 0) {
            insights.push({
              id: 'total-sav',
              text: `Ahorraste ${savDeltaPct}% más que en ${prevPeriod}.`,
              tone: 'good',
              icon: 'savings',
            });
          }
        }
      }
    }

    return {
      monthlyTrend: trend,
      comparisonInsights: insights,
      previousPeriod: prevPeriod,
    };
  }, [allTransactions, period]);

  const trendMaxValue = useMemo(() => {
    let maxVal = 0;
    for (const m of monthlyTrend) {
      maxVal = Math.max(maxVal, m.income, m.expense, m.saving);
    }
    return maxVal > 0 ? maxVal : 1;
  }, [monthlyTrend]);

  // 3. Detector de "gastos hormiga"
  const antDetector = useMemo(() => {
    const thresholdBs =
      bcvRate > 0 ? Math.round(antThresholdUsd * bcvRate * 100) / 100 : 0;

    const smallExpenses = periodTransactions.filter((tx) => {
      if (tx.type !== 'gasto') return false;
      const usdVal = getTransactionUSD(tx, bcvRate);
      if (usdVal > 0) return usdVal <= antThresholdUsd;
      return thresholdBs > 0 ? tx.amount <= thresholdBs : false;
    });

    const totalBs = smallExpenses.reduce((acc, tx) => acc + tx.amount, 0);
    const totalUsd = smallExpenses.reduce(
      (acc, tx) => acc + getTransactionUSD(tx, bcvRate),
      0
    );
    const shareOfExpensesPct =
      categoryBreakdown.totalExpense > 0
        ? Math.round((totalBs / categoryBreakdown.totalExpense) * 100)
        : 0;

    const byGroup = new Map<
      string,
      {
        label: string;
        icon: string;
        count: number;
        totalBs: number;
        latestTxId: string;
      }
    >();

    for (const tx of smallExpenses) {
      const key = tx.category.trim().toLowerCase();
      const existing = byGroup.get(key);
      if (existing) {
        existing.count += 1;
        existing.totalBs += tx.amount;
      } else {
        byGroup.set(key, {
          label: tx.category,
          icon: tx.icon || getCategoryIcon(tx.category, 'gasto'),
          count: 1,
          totalBs: tx.amount,
          latestTxId: tx.id,
        });
      }
    }

    const topGroups = Array.from(byGroup.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return b.totalBs - a.totalBs;
    });

    return {
      thresholdBs,
      count: smallExpenses.length,
      totalBs,
      totalUsd,
      shareOfExpensesPct,
      topGroups,
    };
  }, [
    periodTransactions,
    bcvRate,
    antThresholdUsd,
    categoryBreakdown.totalExpense,
  ]);

  return (
    <section
      aria-label="Análisis visual y hábitos de gasto"
      className="flex flex-col gap-gutter-md"
    >
      {showHeader && (
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Análisis y hábitos de gasto
          </h2>
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {periodLabel}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md items-stretch">
        {/* Card 1: ¿En qué se me va el dinero? */}
        <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-xs">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                ¿En qué se me va el dinero?
              </h3>
              <span className="font-mono text-label-sm text-expense-fg dark:text-dark-expense-fg tabular-nums">
                {formatCurrency(
                  categoryBreakdown.totalExpense,
                  currency,
                  hideAmounts,
                  peekAmounts
                )}
              </span>
            </div>

            {categoryBreakdown.items.length === 0 ? (
              <div className="py-gutter-lg flex flex-col items-center text-center gap-gutter-xs">
                <MaterialIcon
                  name="donut_small"
                  size={28}
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                />
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Sin gastos en {periodLabel}. Cuando registres gastos verás aquí qué porcentaje se lleva cada categoría.
                </p>
              </div>
            ) : (
              <>
                {/* Proportional Stacked Distribution Bar */}
                <div className="w-full h-3.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden flex gap-0.5">
                  {categoryBreakdown.items.slice(0, 6).map((item, idx) => (
                    <div
                      key={item.category}
                      title={`${item.category}: ${item.pct}%`}
                      className={`h-full transition-all duration-300 ${CAT_BAR_COLORS[idx % CAT_BAR_COLORS.length]}`}
                      style={{ width: `${Math.max(3, item.exactPct)}%` }}
                    />
                  ))}
                </div>

                {/* Ranked Category Breakdown */}
                <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
                  {categoryBreakdown.items.slice(0, 5).map((item, idx) => (
                    <div key={item.category} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-gutter-xs">
                        <div className="flex items-center gap-gutter-xs min-w-0">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${CAT_BAR_COLORS[idx % CAT_BAR_COLORS.length]}`}
                          />
                          <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {item.category}
                          </span>
                        </div>
                        <div className="flex items-center gap-gutter-xs shrink-0 tabular-nums">
                          <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {formatCurrency(
                              item.amount,
                              currency,
                              hideAmounts,
                              peekAmounts
                            )}
                          </span>
                          <span className="font-mono text-label-sm font-semibold text-light-on-surface dark:text-dark-on-surface w-10 text-right">
                            {item.pct}%
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                        <div
                          className={`h-full rounded-full ${CAT_BAR_COLORS[idx % CAT_BAR_COLORS.length]}`}
                          style={{ width: `${Math.max(4, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {categoryBreakdown.items.length > 0 && (
            <div className="pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span>
                Mayor gasto: {categoryBreakdown.items[0].category} (
                {categoryBreakdown.items[0].pct}%)
              </span>
              <button
                type="button"
                onClick={() => onNavigateMovimientos()}
                className="text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                Ver detalle →
              </button>
            </div>
          )}
        </article>

        {/* Card 2: Comparativa contra meses anteriores */}
        <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-xs">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Comparativa mensual
              </h3>
              <div className="flex items-center gap-gutter-xs font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-income-fg dark:bg-dark-income-fg" />
                  Ing.
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-light-secondary dark:bg-dark-secondary" />
                  Gas.
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-saving-fg dark:bg-dark-saving-fg" />
                  Aho.
                </span>
              </div>
            </div>

            {/* 3-Month Grouped Bar Chart */}
            <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm">
              <div className="grid grid-cols-3 gap-gutter-sm items-end h-28 pt-2">
                {monthlyTrend.map((m) => {
                  const incH =
                    m.income > 0
                      ? Math.max(8, Math.round((m.income / trendMaxValue) * 100))
                      : 3;
                  const expH =
                    m.expense > 0
                      ? Math.max(8, Math.round((m.expense / trendMaxValue) * 100))
                      : 3;
                  const savH =
                    m.saving > 0
                      ? Math.max(8, Math.round((m.saving / trendMaxValue) * 100))
                      : 3;

                  return (
                    <div
                      key={m.period}
                      className="h-full flex flex-col justify-end items-center gap-1.5"
                    >
                      <div className="w-full flex-1 flex items-end justify-center gap-1.5 px-1">
                        <div
                          title={`Ingresos ${m.period}: ${formatCurrency(m.income, currency, hideAmounts, peekAmounts)}`}
                          className="w-3 rounded-t-sm bg-income-fg dark:bg-dark-income-fg transition-all duration-300"
                          style={{ height: `${incH}%` }}
                        />
                        <div
                          title={`Gastos ${m.period}: ${formatCurrency(m.expense, currency, hideAmounts, peekAmounts)}`}
                          className="w-3 rounded-t-sm bg-light-secondary dark:bg-dark-secondary transition-all duration-300"
                          style={{ height: `${expH}%` }}
                        />
                        <div
                          title={`Ahorro ${m.period}: ${formatCurrency(m.saving, currency, hideAmounts, peekAmounts)}`}
                          className="w-3 rounded-t-sm bg-saving-fg dark:bg-dark-saving-fg transition-all duration-300"
                          style={{ height: `${savH}%` }}
                        />
                      </div>
                      <span
                        className={`font-label text-label-sm ${
                          m.isCurrent
                            ? 'text-light-primary dark:text-dark-primary font-semibold'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {m.shortLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Actionable Comparison Messages */}
            <div className="flex flex-col gap-gutter-xs">
              {comparisonInsights.length === 0 ? (
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {previousPeriod
                    ? `Registra movimientos en ${previousPeriod} para ver frases comparativas contra el mes pasado.`
                    : 'Cambia a noviembre o diciembre para comparar tus hábitos contra el mes anterior.'}
                </p>
              ) : (
                comparisonInsights.map((ins) => {
                  const toneCls =
                    ins.tone === 'good'
                      ? 'bg-income-bg/70 dark:bg-dark-income-bg/70 text-income-fg dark:text-dark-income-fg'
                      : ins.tone === 'warn'
                        ? 'bg-expense-bg/80 dark:bg-dark-expense-bg/80 text-expense-fg dark:text-dark-expense-fg'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant';
                  return (
                    <div
                      key={ins.id}
                      className={`rounded-lg px-gutter-sm py-gutter-xs flex items-start gap-gutter-xs font-body text-body-md ${toneCls}`}
                    >
                      <MaterialIcon
                        name={ins.icon}
                        size={16}
                        className="mt-0.5 shrink-0"
                      />
                      <span>{ins.text}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            <span>
              {previousPeriod ? `vs. ${previousPeriod}` : 'Histórico de períodos'}
            </span>
            <span>
              Ahorro:{' '}
              {formatCurrency(
                monthlyTrend.find((m) => m.isCurrent)?.saving || 0,
                currency,
                hideAmounts,
                peekAmounts
              )}
            </span>
          </div>
        </article>

        {/* Card 3: Detector de gastos hormiga */}
        <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-xs">
              <div className="flex items-center gap-gutter-xs min-w-0">
                <MaterialIcon
                  name="pest_control"
                  size={18}
                  className="text-butter-fg dark:text-dark-butter-fg shrink-0"
                />
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                  Gastos hormiga
                </h3>
              </div>

              <div
                role="group"
                aria-label="Límite por gasto hormiga"
                className="inline-flex p-0.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container shrink-0"
              >
                {ANT_THRESHOLDS_USD.map((th) => {
                  const active = antThresholdUsd === th;
                  return (
                    <button
                      key={th}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setAntThresholdUsd(th)}
                      className={`px-2 py-0.5 rounded-full font-label text-[11px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg font-semibold'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      ≤${th}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg bg-butter-bg/65 dark:bg-dark-butter-bg/65 text-butter-fg dark:text-dark-butter-fg p-gutter-md flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-label text-label-sm">
                  Acumulado en gastos pequeños
                </span>
                <span className="font-headline text-headline-md tabular-nums truncate">
                  {formatCurrency(
                    antDetector.totalBs,
                    currency,
                    hideAmounts,
                    peekAmounts
                  )}
                </span>
                <span className="font-mono text-label-sm opacity-85 tabular-nums">
                  ≈ {formatUSD(antDetector.totalBs, bcvRate, hideAmounts, peekAmounts)} ·{' '}
                  {antDetector.count}{' '}
                  {antDetector.count === 1 ? 'gasto' : 'gastos'}
                </span>
              </div>
              <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest/85 dark:bg-dark-surface-container-low/85 font-mono text-label-sm font-semibold tabular-nums shrink-0">
                {antDetector.shareOfExpensesPct}%
              </span>
            </div>

            {antDetector.count === 0 ? (
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No tienes gastos menores a US$ {antThresholdUsd} (
                {formatCurrency(
                  antDetector.thresholdBs,
                  currency,
                  hideAmounts,
                  peekAmounts
                )}
                ) {annualView ? 'en este año' : 'este mes'}.
              </p>
            ) : (
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Donde más se repiten:
                </span>
                {antDetector.topGroups.slice(0, 3).map((g) => (
                  <button
                    key={g.label}
                    type="button"
                    onClick={() => onNavigateMovimientos(g.latestTxId)}
                    className="w-full text-left py-1 px-gutter-xs rounded-md flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-gutter-xs min-w-0">
                      <MaterialIcon
                        name={g.icon}
                        size={16}
                        className="text-butter-fg dark:text-dark-butter-fg shrink-0"
                      />
                      <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {g.label} · {g.count}{' '}
                        {g.count === 1 ? 'vez' : 'veces'}
                      </span>
                    </div>
                    <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                      {formatCurrency(
                        g.totalBs,
                        currency,
                        hideAmounts,
                        peekAmounts
                      )}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span>
              Tope por gasto: ≤ US$ {antThresholdUsd}
            </span>
            <span>{antDetector.shareOfExpensesPct}% de tus gastos</span>
          </div>
        </article>
      </div>
    </section>
  );
};
