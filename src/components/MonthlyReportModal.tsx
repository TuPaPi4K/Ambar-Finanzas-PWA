import React, { useMemo } from 'react';
import {
  CategoryItem,
  CurrencyCode,
  DebtItem,
  PeriodId,
  SavingsBucket,
  Transaction,
  WalletBalanceItem,
} from '../types/ambar';
import {
  formatBCVRate,
  formatCurrency,
  formatDateGroupLabel,
  formatSignedMovement,
  formatUSD,
  formatUSDAmount,
  formatWalletAmount,
  getPeriodDisplayLabel,
  isYearPeriod,
} from '../utils/format';
import { AmbarLogo } from './AmbarLogo';
import { MaterialIcon } from './MaterialIcon';

interface MonthlyReportModalProps {
  open: boolean;
  period: PeriodId;
  currency: CurrencyCode;
  hideAmounts: boolean;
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
  periodTransactions: Transaction[];
  wallets: WalletBalanceItem[];
  savingsBuckets: SavingsBucket[];
  totalGoalsSaved: number;
  debts: DebtItem[];
  debtSummary: {
    toCollectUsd: number;
    toCollectBs: number;
    toPayUsd: number;
    toPayBs: number;
    activeCollectCount: number;
    activePayCount: number;
  };
  categories: CategoryItem[];
  onExportCSV: () => void;
  onClose: () => void;
}

export const MonthlyReportModal: React.FC<MonthlyReportModalProps> = ({
  open,
  period,
  currency,
  hideAmounts,
  bcvRate,
  summary,
  periodTransactions,
  wallets,
  savingsBuckets,
  totalGoalsSaved,
  debts,
  debtSummary,
  categories,
  onExportCSV,
  onClose,
}) => {
  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    let totalExpense = 0;
    for (const tx of periodTransactions) {
      if (tx.type !== 'gasto') continue;
      totalExpense += tx.amount;
      totals.set(tx.category, (totals.get(tx.category) || 0) + tx.amount);
    }
    const items = Array.from(totals.entries())
      .map(([name, amount]) => {
        const pct = totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0;
        const cat = categories.find(
          (c) => c.type === 'gasto' && c.name.toLowerCase() === name.toLowerCase()
        );
        return { name, amount, pct, icon: cat?.icon || 'receipt_long' };
      })
      .sort((a, b) => b.amount - a.amount);
    return { items, totalExpense };
  }, [periodTransactions, categories]);

  const activeDebts = useMemo(() => {
    const toCollect = debts.filter((d) => d.direction === 'me_deben' && !d.settled);
    const toPay = debts.filter((d) => d.direction === 'debo' && !d.settled);
    return { toCollect, toPay };
  }, [debts]);

  const activeSavings = useMemo(
    () => savingsBuckets.filter((b) => b.totalSaved > 0 || b.target > 0),
    [savingsBuckets]
  );

  const sortedTransactions = useMemo(() => {
    return [...periodTransactions].sort((a, b) => {
      const da = a.isoDate || '';
      const db = b.isoDate || '';
      if (da && db) return db.localeCompare(da);
      return 0;
    });
  }, [periodTransactions]);

  if (!open) return null;

  const isAnnual = isYearPeriod(period);
  const periodLabel = getPeriodDisplayLabel(period);
  const totalPatrimonio = summary.available + totalGoalsSaved;
  const generatedDate = new Date().toLocaleDateString('es-VE', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="print-only-root fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-start justify-center p-2 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Reporte ${periodLabel}`}
        onClick={(e) => e.stopPropagation()}
        className="print-sheet w-full max-w-4xl rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden my-auto sm:my-4"
      >
        {/* Top Action Bar (hidden when printing) */}
        <div className="no-print sticky top-0 z-10 px-gutter-md sm:px-gutter-lg py-gutter-sm bg-light-surface-container dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs min-w-0">
            <MaterialIcon
              name="picture_as_pdf"
              size={20}
              className="text-light-primary dark:text-dark-primary shrink-0"
            />
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
              Reporte {isAnnual ? 'anual' : 'mensual'} · {periodLabel}
            </span>
          </div>
          <div className="flex items-center gap-gutter-xs shrink-0">
            <button
              type="button"
              onClick={onExportCSV}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:opacity-90 cursor-pointer"
            >
              <MaterialIcon name="table_view" size={16} />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-gutter-md py-1.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:opacity-95 cursor-pointer"
            >
              <MaterialIcon name="print" size={16} />
              <span>Imprimir / Guardar PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar reporte"
              className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
            >
              <MaterialIcon name="close" size={18} />
            </button>
          </div>
        </div>

        {/* Printable Document Content */}
        <div className="p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg bg-[#FFFFFF] text-[#1C1C18]">
          {/* Header */}
          <header className="print-avoid-break flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-md border-b border-[#DDD9D4]">
            <div className="flex items-center gap-gutter-sm">
              <AmbarLogo className="w-10 h-10" />
              <div className="flex flex-col">
                <h1 className="font-headline text-headline-lg text-[#1C1C18]">
                  Ambar · Reporte {isAnnual ? 'Anual' : 'Mensual'}
                </h1>
                <span className="font-label text-label-lg text-[#534372]">
                  Período: {periodLabel}
                </span>
              </div>
            </div>
            <div className="flex flex-col sm:items-end text-left sm:text-right font-label text-label-sm text-[#49454E] gap-0.5">
              <span>Generado el {generatedDate}</span>
              <span className="font-mono tabular-nums">
                Tasa BCV ref.: {formatBCVRate(bcvRate)}
              </span>
              {hideAmounts && (
                <span className="text-[#7C563D]">
                  Modo privacidad activo (montos ocultos)
                </span>
              )}
            </div>
          </header>

          {/* KPI Grid */}
          <section className="print-avoid-break grid grid-cols-2 sm:grid-cols-5 gap-gutter-sm">
            <div className="rounded-lg bg-[#D8E8DF] text-[#234232] p-gutter-sm flex flex-col gap-0.5">
              <span className="font-label text-[11px] uppercase tracking-wide opacity-85">
                Ingresos
              </span>
              <span className="font-mono text-mono-md font-bold tabular-nums">
                {formatCurrency(summary.income, currency, hideAmounts)}
              </span>
              <span className="font-mono text-[11px] opacity-80 tabular-nums">
                {formatUSD(summary.income, bcvRate, hideAmounts)}
              </span>
            </div>

            <div className="rounded-lg bg-[#F8DFD1] text-[#5B2E1E] p-gutter-sm flex flex-col gap-0.5">
              <span className="font-label text-[11px] uppercase tracking-wide opacity-85">
                Gastos
              </span>
              <span className="font-mono text-mono-md font-bold tabular-nums">
                {formatCurrency(summary.expense, currency, hideAmounts)}
              </span>
              <span className="font-mono text-[11px] opacity-80 tabular-nums">
                {formatUSD(summary.expense, bcvRate, hideAmounts)}
              </span>
            </div>

            <div className="rounded-lg bg-[#E8DAFF] text-[#372855] p-gutter-sm flex flex-col gap-0.5">
              <span className="font-label text-[11px] uppercase tracking-wide opacity-85">
                Ahorros
              </span>
              <span className="font-mono text-mono-md font-bold tabular-nums">
                {formatCurrency(summary.saving, currency, hideAmounts)}
              </span>
              <span className="font-mono text-[11px] opacity-80 tabular-nums">
                {formatUSD(summary.saving, bcvRate, hideAmounts)}
              </span>
            </div>

            <div className="rounded-lg bg-[#F7F3ED] border border-[#DDD9D4] text-[#1C1C18] p-gutter-sm flex flex-col gap-0.5">
              <span className="font-label text-[11px] uppercase tracking-wide text-[#49454E]">
                Disponible
              </span>
              <span className="font-mono text-mono-md font-bold tabular-nums">
                {formatCurrency(summary.available, currency, hideAmounts)}
              </span>
              <span className="font-mono text-[11px] text-[#49454E] tabular-nums">
                {formatUSD(summary.available, bcvRate, hideAmounts)}
              </span>
            </div>

            <div className="col-span-2 sm:col-span-1 rounded-lg bg-[#F5ECCD] text-[#454101] p-gutter-sm flex flex-col gap-0.5">
              <span className="font-label text-[11px] uppercase tracking-wide opacity-85">
                Patrimonio total
              </span>
              <span className="font-mono text-mono-md font-bold tabular-nums">
                {formatCurrency(totalPatrimonio, currency, hideAmounts)}
              </span>
              <span className="font-mono text-[11px] opacity-80 tabular-nums">
                {formatUSD(totalPatrimonio, bcvRate, hideAmounts)}
              </span>
            </div>
          </section>

          {/* Expense Breakdown by Category */}
          <section className="print-avoid-break flex flex-col gap-gutter-sm">
            <div className="flex items-baseline justify-between border-b border-[#EBE8E2] pb-1">
              <h2 className="font-headline text-headline-md text-[#1C1C18]">
                Gastos por categoría
              </h2>
              <span className="font-mono text-label-sm text-[#49454E] tabular-nums">
                Total: {formatCurrency(categoryBreakdown.totalExpense, currency, hideAmounts)}
              </span>
            </div>

            {categoryBreakdown.items.length === 0 ? (
              <p className="font-body text-body-md text-[#49454E] py-2">
                No se registraron gastos en {periodLabel}.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-gutter-lg gap-y-2.5">
                {categoryBreakdown.items.map((cat) => (
                  <div key={cat.name} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-title font-semibold text-[#1C1C18] truncate">
                        {cat.name}
                      </span>
                      <span className="font-mono text-xs text-[#49454E] tabular-nums shrink-0">
                        {formatCurrency(cat.amount, currency, hideAmounts)} ·{' '}
                        <strong className="text-[#5B2E1E]">{cat.pct}%</strong>
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#F1EDE7] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#7C563D]"
                        style={{ width: `${Math.min(100, Math.max(2, cat.pct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Wallets & Savings Pots */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg">
            {/* Wallets */}
            <section className="print-avoid-break flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-[#1C1C18] border-b border-[#EBE8E2] pb-1">
                Billeteras / cuentas
              </h2>
              {wallets.length === 0 ? (
                <p className="font-body text-body-md text-[#49454E] py-1">
                  Sin billeteras registradas.
                </p>
              ) : (
                <div className="divide-y divide-[#EBE8E2]">
                  {wallets.map((w) => (
                    <div
                      key={w.id}
                      className="py-1.5 flex items-center justify-between gap-2"
                    >
                      <span className="font-body text-sm text-[#1C1C18] truncate">
                        {w.name}
                      </span>
                      <span className="font-mono text-sm font-semibold text-[#1C1C18] tabular-nums shrink-0">
                        {formatWalletAmount(w.balance, w.currency, hideAmounts)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Savings Pots */}
            <section className="print-avoid-break flex flex-col gap-gutter-xs">
              <div className="flex items-baseline justify-between border-b border-[#EBE8E2] pb-1">
                <h2 className="font-headline text-headline-md text-[#1C1C18]">
                  Ahorros por pote
                </h2>
                <span className="font-mono text-label-sm text-[#372855] tabular-nums">
                  {formatCurrency(totalGoalsSaved, currency, hideAmounts)}
                </span>
              </div>
              {activeSavings.length === 0 ? (
                <p className="font-body text-body-md text-[#49454E] py-1">
                  Sin ahorros acumulados aún.
                </p>
              ) : (
                <div className="divide-y divide-[#EBE8E2]">
                  {activeSavings.map((b) => (
                    <div
                      key={b.key}
                      className="py-1.5 flex items-center justify-between gap-2"
                    >
                      <span className="font-body text-sm text-[#1C1C18] truncate">
                        {b.name}
                        {b.target > 0 && (
                          <span className="text-xs text-[#49454E]">
                            {' '}
                            ({b.targetPct}% meta)
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-sm font-semibold text-[#372855] tabular-nums shrink-0">
                        {formatCurrency(b.totalSaved, currency, hideAmounts)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Pending Debts */}
          <section className="print-avoid-break flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-[#1C1C18] border-b border-[#EBE8E2] pb-1">
              Deudas pendientes
            </h2>
            {activeDebts.toCollect.length === 0 &&
            activeDebts.toPay.length === 0 ? (
              <p className="font-body text-body-md text-[#49454E] py-1">
                No tienes deudas ni préstamos pendientes.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="rounded-lg bg-[#D8E8DF]/45 p-gutter-sm flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-sm text-[#234232]">
                      Me deben ({debtSummary.activeCollectCount})
                    </span>
                    <span className="font-mono text-label-sm font-bold text-[#234232] tabular-nums">
                      {formatUSDAmount(debtSummary.toCollectUsd, hideAmounts)}
                    </span>
                  </div>
                  {activeDebts.toCollect.length === 0 ? (
                    <span className="font-body text-xs text-[#49454E]">
                      Nada por cobrar.
                    </span>
                  ) : (
                    activeDebts.toCollect.map((d) => {
                      const remaining = Math.max(
                        0,
                        d.totalAmount - d.paidAmount
                      );
                      return (
                        <div
                          key={d.id}
                          className="flex items-center justify-between text-xs gap-2"
                        >
                          <span className="truncate text-[#1C1C18]">
                            {d.person} — {d.concept}
                          </span>
                          <span className="font-mono tabular-nums shrink-0 text-[#234232]">
                            {formatWalletAmount(
                              remaining,
                              d.currency,
                              hideAmounts
                            )}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="rounded-lg bg-[#F8DFD1]/50 p-gutter-sm flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-sm text-[#5B2E1E]">
                      Debo ({debtSummary.activePayCount})
                    </span>
                    <span className="font-mono text-label-sm font-bold text-[#5B2E1E] tabular-nums">
                      {formatUSDAmount(debtSummary.toPayUsd, hideAmounts)}
                    </span>
                  </div>
                  {activeDebts.toPay.length === 0 ? (
                    <span className="font-body text-xs text-[#49454E]">
                      Sin deudas por pagar.
                    </span>
                  ) : (
                    activeDebts.toPay.map((d) => {
                      const remaining = Math.max(
                        0,
                        d.totalAmount - d.paidAmount
                      );
                      return (
                        <div
                          key={d.id}
                          className="flex items-center justify-between text-xs gap-2"
                        >
                          <span className="truncate text-[#1C1C18]">
                            {d.person} — {d.concept}
                          </span>
                          <span className="font-mono tabular-nums shrink-0 text-[#5B2E1E]">
                            {formatWalletAmount(
                              remaining,
                              d.currency,
                              hideAmounts
                            )}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Transactions Table */}
          <section className="flex flex-col gap-gutter-xs">
            <div className="flex items-baseline justify-between border-b border-[#EBE8E2] pb-1">
              <h2 className="font-headline text-headline-md text-[#1C1C18]">
                Movimientos del período
              </h2>
              <span className="font-label text-label-sm text-[#49454E]">
                {sortedTransactions.length} registro
                {sortedTransactions.length === 1 ? '' : 's'}
              </span>
            </div>

            {sortedTransactions.length === 0 ? (
              <p className="font-body text-body-md text-[#49454E] py-2">
                No hay movimientos registrados en {periodLabel}.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#DDD9D4] text-[11px] uppercase tracking-wide text-[#49454E]">
                      <th className="py-1.5 pr-2 font-semibold">Fecha</th>
                      <th className="py-1.5 pr-2 font-semibold">Categoría</th>
                      <th className="py-1.5 pr-2 font-semibold">Nota</th>
                      <th className="py-1.5 pr-2 font-semibold">Cuenta</th>
                      <th className="py-1.5 pr-2 font-semibold text-right">
                        Monto (Bs.)
                      </th>
                      <th className="py-1.5 font-semibold text-right">
                        USD BCV
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBE8E2]">
                    {sortedTransactions.map((tx) => {
                      const walletName = tx.walletId
                        ? wallets.find((w) => w.id === tx.walletId)?.name || '—'
                        : '—';
                      const dateText = (
                        tx.isoDate
                          ? formatDateGroupLabel(tx.isoDate)
                          : tx.dateGroup
                      ).split(' · ')[0];
                      const usdFrozen =
                        typeof tx.usdAmount === 'number'
                          ? tx.usdAmount
                          : bcvRate > 0
                            ? tx.amount / bcvRate
                            : 0;
                      const amtColor =
                        tx.type === 'ingreso'
                          ? 'text-[#234232]'
                          : tx.type === 'ahorro'
                            ? 'text-[#372855]'
                            : 'text-[#5B2E1E]';

                      return (
                        <tr key={tx.id} className="print-avoid-break">
                          <td className="py-1.5 pr-2 whitespace-nowrap text-xs text-[#49454E]">
                            {dateText}
                          </td>
                          <td className="py-1.5 pr-2 font-medium text-[#1C1C18]">
                            {tx.category}
                          </td>
                          <td className="py-1.5 pr-2 text-[#49454E] max-w-[200px] truncate">
                            {tx.note}
                          </td>
                          <td className="py-1.5 pr-2 text-xs text-[#49454E] whitespace-nowrap">
                            {walletName}
                          </td>
                          <td
                            className={`py-1.5 pr-2 font-mono text-xs font-semibold text-right tabular-nums whitespace-nowrap ${amtColor}`}
                          >
                            {formatSignedMovement(
                              tx.amount,
                              tx.type,
                              currency,
                              hideAmounts
                            )}
                          </td>
                          <td className="py-1.5 font-mono text-xs text-right text-[#49454E] tabular-nums whitespace-nowrap">
                            {formatUSDAmount(usdFrozen, hideAmounts)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <footer className="pt-gutter-sm border-t border-[#EBE8E2] flex items-center justify-between text-[11px] text-[#7A757F]">
            <span>Ambar · Finanzas personales</span>
            <span>{periodLabel}</span>
          </footer>
        </div>
      </div>
    </div>
  );
};
