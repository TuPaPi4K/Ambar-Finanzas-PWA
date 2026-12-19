import React, { useState } from 'react';
import {
  BudgetLimit,
  CategoryItem,
  CurrencyCode,
  DueBill,
  FixedMovement,
  InputCurrency,
  MovementType,
  PeriodId,
  SavingsBucket,
  SavingsGoal,
  Transaction,
  WalletBalanceItem,
} from '../types/ambar';
import {
  formatBCVRate,
  formatCurrency,
  formatDateGroupLabel,
  formatNumberVE,
  formatSignedMovement,
  formatUSD,
  formatUSDAmount,
  formatWalletAmount,
  getCurrentPeriodId,
  getDueBillUrgency,
  getPeriodDisplayLabel,
  isYearPeriod,
  parseFormattedAmount,
} from '../utils/format';
import { AmbarLogo } from './AmbarLogo';
import { MaterialIcon } from './MaterialIcon';
import { PeriodSelectorButton } from './PeriodSelectorButton';
import { QuickEntryPanel } from './QuickEntryPanel';
import { WalletConfirmModal } from './WalletConfirmModal';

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
  wallets?: WalletBalanceItem[];
  debtSummary?: {
    toCollectUsd: number;
    toCollectBs: number;
    toPayUsd: number;
    toPayBs: number;
    activeCollectCount: number;
    activePayCount: number;
  };
  dueBills: DueBill[];
  pendingFixed?: FixedMovement[];
  recentTransactions: Transaction[];
  allTransactions?: Transaction[];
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
    originalCurrency?: InputCurrency;
    originalAmount?: number;
    usdAmount?: number;
    bcvRateAtTx?: number;
    walletId?: string;
  }) => void;
  onAddDueBill: (input: {
    name: string;
    dueText: string;
    dueDay?: number;
    amount: number;
    category: string;
    defaultWalletId?: string;
  }) => void;
  onUpdateDueBill?: (
    id: string,
    patch: {
      name?: string;
      dueText?: string;
      dueDay?: number | null;
      amount?: number;
      category?: string;
      defaultWalletId?: string | null;
    }
  ) => void;
  onDeleteDueBill?: (id: string) => void;
  onPayBill: (
    billId: string,
    walletId?: string,
    saveAsDefault?: boolean
  ) => void;
  onConfirmFixed?: (
    fixedId: string,
    walletId?: string,
    saveAsDefault?: boolean
  ) => void;
  onDismissFixed?: (fixedId: string) => void;
  onOpenReport?: () => void;
  onNavigateMovimientos: (txId?: string) => void;
  onNavigateAnalisis?: () => void;
  onNavigateBilleteras: () => void;
  onNavigateDeudas?: () => void;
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
  wallets = [],
  debtSummary,
  dueBills,
  pendingFixed = [],
  recentTransactions,
  allTransactions = recentTransactions,
  onSelectPeriod,
  onToggleDarkMode,
  onSaveMovement,
  onAddDueBill,
  onUpdateDueBill,
  onDeleteDueBill,
  onPayBill,
  onConfirmFixed,
  onDismissFixed,
  onOpenReport,
  onNavigateMovimientos,
  onNavigateAnalisis,
  onNavigateBilleteras,
  onNavigateDeudas,
  onNavigateAhorros,
  onNavigatePlanificacion,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
}) => {
  const [peekAmounts, setPeekAmounts] = useState(false);
  const [isAddBillOpen, setIsAddBillOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<DueBill | null>(null);
  const [billName, setBillName] = useState('');
  const [billDueText, setBillDueText] = useState('');
  const [billDueDay, setBillDueDay] = useState('');
  const [billAmountStr, setBillAmountStr] = useState('0');
  const [billDefaultWalletId, setBillDefaultWalletId] = useState('');
  const [billError, setBillError] = useState<string | null>(null);
  const [walletConfirmTarget, setWalletConfirmTarget] = useState<
    | { kind: 'bill'; bill: DueBill }
    | { kind: 'fixed'; fixed: FixedMovement }
    | null
  >(null);
  const expenseCategories = categories.filter((c) => c.type === 'gasto');
  const [billCategory, setBillCategory] = useState(
    expenseCategories[0]?.name || 'Hogar'
  );
  const isAnnual = isYearPeriod(period);
  const targetActionPeriod = isAnnual ? getCurrentPeriodId() : period;
  const periodLabel = getPeriodDisplayLabel(period);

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
    setEditingBill(null);
    setBillName('');
    setBillDueText('');
    setBillDueDay('');
    setBillAmountStr('0');
    setBillDefaultWalletId(wallets[0]?.id || '');
    setBillError(null);
    setBillCategory(
      expenseCategories.find((c) => c.name === 'Hogar')?.name ||
        expenseCategories[0]?.name ||
        'Hogar'
    );
    setIsAddBillOpen(true);
  };

  const openEditBillModal = (bill: DueBill) => {
    setEditingBill(bill);
    setBillName(bill.name);
    setBillDueText(bill.dueText);
    setBillDueDay(bill.dueDay ? String(bill.dueDay) : '');
    setBillAmountStr(
      formatNumberVE(bill.amount, bill.amount % 1 === 0 ? 0 : 2)
    );
    setBillDefaultWalletId(bill.defaultWalletId || '');
    setBillError(null);
    setBillCategory(bill.category || expenseCategories[0]?.name || 'Hogar');
    setIsAddBillOpen(true);
  };

  const requestPayBill = (bill: DueBill) => {
    if (wallets.length > 0) {
      setWalletConfirmTarget({ kind: 'bill', bill });
    } else {
      onPayBill(bill.id);
    }
  };

  const requestConfirmFixed = (fixed: FixedMovement) => {
    if (!onConfirmFixed) return;
    if (wallets.length > 0) {
      setWalletConfirmTarget({ kind: 'fixed', fixed });
    } else {
      onConfirmFixed(fixed.id);
    }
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
    const parsedDayNum = parseInt(billDueDay, 10);
    const validDueDay =
      !Number.isNaN(parsedDayNum) && parsedDayNum >= 1 && parsedDayNum <= 31
        ? parsedDayNum
        : undefined;
    const finalDueText =
      billDueText.trim() ||
      (validDueDay ? `Día ${validDueDay}` : 'Esta semana');

    setBillError(null);
    if (editingBill && onUpdateDueBill) {
      onUpdateDueBill(editingBill.id, {
        name: billName.trim(),
        dueText: finalDueText,
        dueDay: validDueDay ?? null,
        amount,
        category: billCategory,
        defaultWalletId: billDefaultWalletId || null,
      });
    } else {
      onAddDueBill({
        name: billName.trim(),
        dueText: finalDueText,
        dueDay: validDueDay,
        amount,
        category: billCategory,
        defaultWalletId: billDefaultWalletId || undefined,
      });
    }
    setEditingBill(null);
    setIsAddBillOpen(false);
  };

  const handleDeleteEditingBill = () => {
    if (!editingBill || !onDeleteDueBill) return;
    onDeleteDueBill(editingBill.id);
    setEditingBill(null);
    setIsAddBillOpen(false);
  };

  const urgentBills = dueBills
    .map((bill) => {
      const isPaid = bill.paidPeriods.includes(targetActionPeriod);
      return { bill, urgency: getDueBillUrgency(bill, isPaid) };
    })
    .filter(
      (item) =>
        item.urgency.status === 'overdue' || item.urgency.status === 'soon'
    );

  const totalPatrimonioBs = summary.available + totalGoalsSaved;
  const activeSavingsBuckets = savingsBuckets.filter(
    (b) => b.totalSaved > 0 || b.target > 0
  );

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
      aria-label="Dinero total en dólares"
      className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
    >
      <div className="flex items-center justify-between gap-gutter-sm">
        <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
          Dinero Total (Disponible + Ahorros)
        </h2>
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
            Total en dólares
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
            {isAnnual ? 'Disponible del año' : 'Disponible del mes'}
          </span>
          <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {formatUSD(summary.available, bcvRate, hideAmounts, peekAmounts)}
          </span>
        </div>
        <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            En ahorros
          </span>
          <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {formatUSD(totalGoalsSaved, bcvRate, hideAmounts, peekAmounts)}
          </span>
        </div>
      </div>
    </section>
  );

  const renderWalletsSection = () =>
    wallets.length > 0 ? (
      <section
        aria-label="Mis billeteras"
        className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
            Mis billeteras
          </h2>
          <button
            type="button"
            onClick={onNavigateBilleteras}
            className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap cursor-pointer"
          >
            Cambiar / Administrar →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-xs sm:gap-gutter-sm">
          {wallets.slice(0, 3).map((w) => {
            const badgeCls =
              w.tone === 'income'
                ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
                : w.tone === 'saving'
                  ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
                  : w.tone === 'butter'
                    ? 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg'
                    : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';

            return (
              <button
                key={w.id}
                type="button"
                onClick={onNavigateBilleteras}
                className="text-left rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex flex-col gap-gutter-xs hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-gutter-xs min-w-0">
                  <span
                    className={`w-7 h-7 shrink-0 rounded-full inline-flex items-center justify-center ${badgeCls}`}
                  >
                    <MaterialIcon name={w.icon} size={15} />
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {w.name}
                  </span>
                </div>
                <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums truncate">
                  {formatWalletAmount(
                    w.balance,
                    w.currency,
                    hideAmounts,
                    peekAmounts
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    ) : null;

  const renderDebtsSection = () =>
    onNavigateDeudas ? (
      <section
        aria-label="Deudas y dinero por cobrar"
        className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs min-w-0">
            <MaterialIcon
              name="handshake"
              size={18}
              className="text-light-primary dark:text-dark-primary shrink-0"
            />
            <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
              Deudas (Me deben / Debo)
            </h2>
          </div>
          <button
            type="button"
            onClick={onNavigateDeudas}
            className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ver / Anotar →
          </button>
        </div>

        <div className="grid grid-cols-2 gap-gutter-sm">
          <button
            type="button"
            onClick={onNavigateDeudas}
            className="text-left rounded-lg bg-income-bg/75 dark:bg-dark-income-bg/75 text-income-fg dark:text-dark-income-fg p-gutter-sm flex flex-col gap-0.5 hover:opacity-90 transition-opacity cursor-pointer"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-label text-label-sm">Me deben</span>
              <span className="font-label text-[11px] opacity-80">
                {debtSummary?.activeCollectCount || 0}
              </span>
            </div>
            <span className="font-mono text-mono-md font-semibold tabular-nums truncate">
              {formatUSDAmount(
                debtSummary?.toCollectUsd || 0,
                hideAmounts,
                peekAmounts
              )}
            </span>
            <span className="font-mono text-[11px] opacity-80 tabular-nums truncate">
              ≈{' '}
              {formatCurrency(
                debtSummary?.toCollectBs || 0,
                currency,
                hideAmounts,
                peekAmounts
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={onNavigateDeudas}
            className="text-left rounded-lg bg-expense-bg/80 dark:bg-dark-expense-bg/80 text-expense-fg dark:text-dark-expense-fg p-gutter-sm flex flex-col gap-0.5 hover:opacity-90 transition-opacity cursor-pointer"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-label text-label-sm">Debo</span>
              <span className="font-label text-[11px] opacity-80">
                {debtSummary?.activePayCount || 0}
              </span>
            </div>
            <span className="font-mono text-mono-md font-semibold tabular-nums truncate">
              {formatUSDAmount(
                debtSummary?.toPayUsd || 0,
                hideAmounts,
                peekAmounts
              )}
            </span>
            <span className="font-mono text-[11px] opacity-80 tabular-nums truncate">
              ≈{' '}
              {formatCurrency(
                debtSummary?.toPayBs || 0,
                currency,
                hideAmounts,
                peekAmounts
              )}
            </span>
          </button>
        </div>
      </section>
    ) : null;

  const renderRemindersBanner = () =>
    urgentBills.length > 0 || (pendingFixed.length > 0 && onConfirmFixed) ? (
      <section
        aria-label="Avisos y recordatorios"
        className="rounded-xl bg-butter-bg/65 dark:bg-dark-butter-bg/45 border border-butter-fg/20 dark:border-dark-butter-fg/25 p-gutter-md flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-xs text-butter-fg dark:text-dark-butter-fg">
            <MaterialIcon name="notifications_active" size={18} />
            <h2 className="font-label text-label-lg">
              Avisos de hoy ({urgentBills.length + pendingFixed.length})
            </h2>
          </div>
          {pendingFixed.length > 0 && (
            <button
              type="button"
              onClick={onNavigatePlanificacion}
              className="font-label text-label-sm text-butter-fg dark:text-dark-butter-fg hover:underline whitespace-nowrap cursor-pointer"
            >
              Ver fijos →
            </button>
          )}
        </div>

        <div className="flex flex-col gap-gutter-xs">
          {urgentBills.map(({ bill, urgency }) => {
            const isOverdue = urgency.status === 'overdue';
            return (
              <div
                key={`urgent-${bill.id}`}
                className={`rounded-lg px-gutter-sm py-gutter-xs flex items-center justify-between gap-gutter-sm border ${
                  isOverdue
                    ? 'bg-light-error-container/85 dark:bg-dark-error-container/80 text-light-on-error-container dark:text-dark-on-error-container border-light-error/30 dark:border-dark-error/30'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                <div className="flex items-center gap-gutter-xs min-w-0">
                  <MaterialIcon
                    name={isOverdue ? 'warning' : 'schedule'}
                    size={18}
                    className={
                      isOverdue
                        ? 'text-light-error dark:text-dark-error shrink-0'
                        : 'text-butter-fg dark:text-dark-butter-fg shrink-0'
                    }
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md truncate">
                      {bill.name} · {urgency.label}
                    </span>
                    <span className="font-mono text-label-sm opacity-85 tabular-nums">
                      {formatCurrency(
                        bill.amount,
                        currency,
                        hideAmounts,
                        peekAmounts
                      )}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => requestPayBill(bill)}
                  className={`min-h-[34px] px-gutter-sm py-1 rounded-full font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer ${
                    isOverdue
                      ? 'bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error'
                      : 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  }`}
                >
                  Pagar
                </button>
              </div>
            );
          })}

          {onConfirmFixed &&
            pendingFixed.map((f) => (
              <div
                key={`fixed-alert-${f.id}`}
                className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-xs flex items-center justify-between gap-gutter-sm"
              >
                <div className="flex items-center gap-gutter-xs min-w-0">
                  <MaterialIcon
                    name={f.icon}
                    size={18}
                    className="text-light-primary dark:text-dark-primary shrink-0"
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md truncate">
                      ¿Registrar {f.name} hoy?
                    </span>
                    <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      Fijo día {f.day} ·{' '}
                      {formatSignedMovement(
                        f.amount,
                        f.type,
                        currency,
                        hideAmounts,
                        peekAmounts
                      )}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => requestConfirmFixed(f)}
                    className="min-h-[34px] px-gutter-sm py-1 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm whitespace-nowrap cursor-pointer"
                  >
                    Registrar hoy
                  </button>
                  {onDismissFixed && (
                    <button
                      type="button"
                      onClick={() => onDismissFixed(f.id)}
                      aria-label={`Omitir ${f.name} este mes`}
                      className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
                    >
                      <MaterialIcon name="close" size={16} />
                    </button>
                  )}
                </div>
              </div>
            ))}
        </div>
      </section>
    ) : null;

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
              {isAnnual ? `Disponible en ${periodLabel}` : 'Disponible este mes'}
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
        {renderRemindersBanner()}

        {renderBCVCalculationCard()}

        {/* Mis billeteras */}
        {renderWalletsSection()}

        {/* Deudas (Me deben / Debo) */}
        {renderDebtsSection()}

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
              className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
            >
              Presupuestos y fijos →
            </button>
          </div>

          <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            {budgets.length === 0 ? (
              <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Sin presupuestos este mes
                </span>
                <button
                  type="button"
                  onClick={onNavigatePlanificacion}
                  className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm whitespace-nowrap cursor-pointer"
                >
                  Crear presupuesto
                </button>
              </div>
            ) : (
              budgets.slice(0, 3).map((b) => {
                const c = budgetColors(b.tone);
                const isExceeded = b.spent > b.limit;
                const realPct =
                  b.limit > 0 ? Math.round((b.spent / b.limit) * 100) : 0;
                const excess = Math.max(0, b.spent - b.limit);
                return (
                  <div key={b.id} className="flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <span
                          className={`w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center ${
                            isExceeded
                              ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                              : c.badge
                          }`}
                        >
                          <MaterialIcon name={b.icon} size={16} />
                        </span>
                        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {b.category}
                        </span>
                      </div>
                      <span
                        className={`font-mono text-mono-md tabular-nums ${
                          isExceeded
                            ? 'text-light-error dark:text-dark-error font-semibold'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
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
                        className={`h-full rounded-full transition-all duration-300 ${
                          isExceeded
                            ? 'bg-light-error dark:bg-dark-error'
                            : c.bar
                        }`}
                        style={{ width: `${b.pct}%` }}
                      />
                    </div>
                    {isExceeded && (
                      <div className="flex items-center justify-between font-label text-label-sm text-light-error dark:text-dark-error tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <MaterialIcon name="error" size={14} />
                          Excedido por{' '}
                          {formatCurrency(
                            excess,
                            currency,
                            hideAmounts,
                            peekAmounts
                          )}
                        </span>
                        <span>{realPct}%</span>
                      </div>
                    )}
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

        {/* Compact Shortcut to Dedicated Analysis Module (Mobile) */}
        {onNavigateAnalisis && (
          <section
            aria-label="Análisis y hábitos de gasto"
            className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm"
          >
            <div className="flex items-center gap-gutter-sm min-w-0">
              <span className="w-10 h-10 shrink-0 rounded-full bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg inline-flex items-center justify-center">
                <MaterialIcon name="insights" size={20} />
              </span>
              <div className="flex flex-col min-w-0">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                  Análisis y hábitos
                </h2>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  Categorías, comparativa y gastos hormiga
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onNavigateAnalisis}
              className="min-h-[36px] px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver →
            </button>
          </section>
        )}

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
                const isPaid = bill.paidPeriods.includes(targetActionPeriod);
                const urgency = getDueBillUrgency(bill, isPaid);
                const iconCls =
                  urgency.status === 'overdue'
                    ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                    : bill.tone === 'butter' || urgency.status === 'soon'
                      ? 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg'
                      : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';
                const subtitleCls =
                  urgency.status === 'paid'
                    ? 'text-income-fg dark:text-dark-income-fg'
                    : urgency.status === 'overdue'
                      ? 'text-light-error dark:text-dark-error font-semibold'
                      : urgency.status === 'soon'
                        ? 'text-butter-fg dark:text-dark-butter-fg font-medium'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant';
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
                        <span className={`font-label text-label-sm ${subtitleCls}`}>
                          {urgency.label}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-gutter-xs shrink-0">
                      <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {formatCurrency(
                          bill.amount,
                          currency,
                          hideAmounts,
                          peekAmounts
                        )}
                      </span>
                      {(onUpdateDueBill || onDeleteDueBill) && (
                        <button
                          type="button"
                          onClick={() => openEditBillModal(bill)}
                          aria-label={`Editar ${bill.name}`}
                          className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                        >
                          <MaterialIcon name="edit" size={15} />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isPaid}
                        onClick={() => requestPayBill(bill)}
                        className={`min-h-[36px] px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer disabled:cursor-default ${
                          isPaid
                            ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
                            : urgency.status === 'overdue'
                              ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                              : bill.tone === 'butter' || urgency.status === 'soon'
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
          <header className="flex items-center justify-between gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              {isAnnual ? `Resumen de ${periodLabel}` : 'Resumen del mes'}
            </h1>
            <div className="flex items-center gap-gutter-sm">
              {onOpenReport && (
                <button
                  type="button"
                  onClick={onOpenReport}
                  className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap cursor-pointer"
                >
                  <MaterialIcon name="picture_as_pdf" size={16} />
                  <span>Reporte PDF</span>
                </button>
              )}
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
                {isAnnual ? 'Disponible del año' : 'Disponible este mes'}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {periodLabel}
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

          {/* Reminders & Urgent Alerts */}
          {renderRemindersBanner()}

          {/* Dedicated USD BCV Calculation Card */}
          {renderBCVCalculationCard()}

          {/* Mis billeteras */}
          {renderWalletsSection()}

          {/* Deudas (Me deben / Debo) */}
          {renderDebtsSection()}

          {/* Presupuestos clave */}
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Presupuestos clave
              </h2>
              <button
                type="button"
                onClick={onNavigatePlanificacion}
                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
              >
                Administrar →
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              {budgets.length === 0 ? (
                <div className="py-gutter-xs flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Aún no has definido presupuestos para este mes.
                  </span>
                  <button
                    type="button"
                    onClick={onNavigatePlanificacion}
                    className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm whitespace-nowrap cursor-pointer"
                  >
                    Crear presupuesto
                  </button>
                </div>
              ) : (
                budgets.slice(0, 3).map((b) => {
                  const c = budgetColors(b.tone);
                  const isExceeded = b.spent > b.limit;
                  const realPct =
                    b.limit > 0 ? Math.round((b.spent / b.limit) * 100) : 0;
                  const excess = Math.max(0, b.spent - b.limit);
                  return (
                    <div key={b.id} className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-gutter-sm">
                          <span
                            className={`w-7 h-7 rounded-full inline-flex items-center justify-center ${
                              isExceeded
                                ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                                : c.badge
                            }`}
                          >
                            <MaterialIcon name={b.icon} size={15} />
                          </span>
                          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                            {b.category}
                          </span>
                        </div>
                        <span
                          className={`font-mono text-mono-md tabular-nums ${
                            isExceeded
                              ? 'text-light-error dark:text-dark-error font-semibold'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }`}
                        >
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
                          className={`h-full rounded-full transition-all duration-300 ${
                            isExceeded
                              ? 'bg-light-error dark:bg-dark-error'
                              : c.bar
                          }`}
                          style={{ width: `${b.pct}%` }}
                        />
                      </div>
                      {isExceeded && (
                        <div className="flex items-center justify-between font-label text-label-sm text-light-error dark:text-dark-error tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <MaterialIcon name="error" size={14} />
                            Excedido por{' '}
                            {formatCurrency(
                              excess,
                              currency,
                              hideAmounts,
                              peekAmounts
                            )}
                          </span>
                          <span>{realPct}%</span>
                        </div>
                      )}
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
            wallets={wallets}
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
                  const isPaid = bill.paidPeriods.includes(targetActionPeriod);
                  const urgency = getDueBillUrgency(bill, isPaid);
                  const iconCls =
                    urgency.status === 'overdue'
                      ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                      : bill.tone === 'butter' || urgency.status === 'soon'
                        ? 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg'
                        : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';
                  const subtitleCls =
                    urgency.status === 'paid'
                      ? 'text-income-fg dark:text-dark-income-fg'
                      : urgency.status === 'overdue'
                        ? 'text-light-error dark:text-dark-error font-semibold'
                        : urgency.status === 'soon'
                          ? 'text-butter-fg dark:text-dark-butter-fg font-medium'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant';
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
                          <span className={`font-label text-label-sm ${subtitleCls}`}>
                            {urgency.label}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-gutter-xs shrink-0">
                        <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                          {formatCurrency(
                            bill.amount,
                            currency,
                            hideAmounts,
                            peekAmounts
                          )}
                        </span>
                        {(onUpdateDueBill || onDeleteDueBill) && (
                          <button
                            type="button"
                            onClick={() => openEditBillModal(bill)}
                            aria-label={`Editar ${bill.name}`}
                            className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                          >
                            <MaterialIcon name="edit" size={15} />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isPaid}
                          onClick={() => requestPayBill(bill)}
                          className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm transition-colors cursor-pointer disabled:cursor-default ${
                            isPaid
                              ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
                              : urgency.status === 'overdue'
                                ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
                                : urgency.status === 'soon'
                                  ? 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg'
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

      {/* DESKTOP VIEW (>= lg): Compact Shortcut to Dedicated Analysis Module */}
      {onNavigateAnalisis && (
        <section
          aria-label="Análisis y hábitos de gasto"
          className="hidden lg:flex rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md items-center justify-between gap-gutter-md"
        >
          <div className="flex items-center gap-gutter-md min-w-0">
            <span className="w-11 h-11 shrink-0 rounded-full bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg inline-flex items-center justify-center">
              <MaterialIcon name="insights" size={22} />
            </span>
            <div className="flex flex-col min-w-0">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                Análisis y hábitos de gasto
              </h2>
              <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                Explora tu distribución por categoría, comparativa contra meses anteriores y gastos hormiga.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateAnalisis}
            className="min-h-[42px] inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Abrir módulo</span>
            <MaterialIcon name="arrow_forward" size={18} />
          </button>
        </section>
      )}

      {/* Modal: Agregar / Editar próximo vencimiento */}
      {isAddBillOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => {
            setEditingBill(null);
            setIsAddBillOpen(false);
          }}
        >
          <form
            onSubmit={handleConfirmAddBill}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {editingBill ? 'Editar vencimiento' : 'Nuevo vencimiento'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingBill(null);
                  setIsAddBillOpen(false);
                }}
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
                  Día del mes (alerta)
                </span>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={billDueDay}
                  onChange={(e) => setBillDueDay(e.target.value)}
                  placeholder="Ej. 18"
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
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

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Nota o fecha de aviso (opcional)
              </span>
              <input
                type="text"
                value={billDueText}
                onChange={(e) => setBillDueText(e.target.value)}
                placeholder="Ej. Vence en 3 días, Día 18"
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>

            {wallets.length > 0 && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Billetera por defecto (opcional)
                </span>
                <select
                  value={billDefaultWalletId}
                  onChange={(e) => setBillDefaultWalletId(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="">Preguntar al pagar</option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {billError && (
              <div
                role="alert"
                className="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25 font-label text-label-sm text-center"
              >
                <MaterialIcon name="error" size={16} />
                <span>{billError}</span>
              </div>
            )}

            <div className="flex items-center gap-gutter-xs pt-gutter-xs">
              {editingBill && onDeleteDueBill && (
                <button
                  type="button"
                  onClick={handleDeleteEditingBill}
                  className="min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-lg cursor-pointer"
                >
                  Eliminar
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingBill(null);
                  setIsAddBillOpen(false);
                }}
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

      <WalletConfirmModal
        open={walletConfirmTarget !== null}
        title={
          walletConfirmTarget?.kind === 'bill'
            ? 'Pagar vencimiento'
            : 'Registrar movimiento fijo'
        }
        itemName={
          walletConfirmTarget?.kind === 'bill'
            ? walletConfirmTarget.bill.name
            : walletConfirmTarget?.fixed.name || ''
        }
        amount={
          walletConfirmTarget?.kind === 'bill'
            ? walletConfirmTarget.bill.amount
            : walletConfirmTarget?.fixed.amount || 0
        }
        type={
          walletConfirmTarget?.kind === 'bill'
            ? 'gasto'
            : walletConfirmTarget?.fixed.type || 'gasto'
        }
        currency={currency}
        hideAmounts={hideAmounts}
        bcvRate={bcvRate}
        wallets={wallets}
        defaultWalletId={
          walletConfirmTarget?.kind === 'bill'
            ? walletConfirmTarget.bill.defaultWalletId
            : walletConfirmTarget?.fixed.defaultWalletId
        }
        confirmLabel={
          walletConfirmTarget?.kind === 'bill'
            ? 'Confirmar pago'
            : 'Registrar hoy'
        }
        onCancel={() => setWalletConfirmTarget(null)}
        onConfirm={(walletId, saveAsDefault) => {
          if (!walletConfirmTarget) return;
          if (walletConfirmTarget.kind === 'bill') {
            onPayBill(walletConfirmTarget.bill.id, walletId, saveAsDefault);
          } else if (onConfirmFixed) {
            onConfirmFixed(
              walletConfirmTarget.fixed.id,
              walletId,
              saveAsDefault
            );
          }
          setWalletConfirmTarget(null);
        }}
      />
    </>
  );
};
