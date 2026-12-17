import React, { useMemo, useState } from 'react';
import {
  CategoryItem,
  CurrencyCode,
  InputCurrency,
  MovementType,
  PeriodId,
  SavingsBucket,
  SavingsWithdrawalMode,
  WalletBalanceItem,
} from '../types/ambar';
import {
  formatCurrency,
  formatDateGroupLabel,
  formatNumberVE,
  formatTransactionUSD,
  formatUSD,
  getOffsetISODate,
  parseFormattedAmount,
} from '../utils/format';
import { CategoryEditorModal } from './CategoryEditorModal';
import { MaterialIcon } from './MaterialIcon';
import { PeriodSelectorButton } from './PeriodSelectorButton';

interface SavingsViewProps {
  period: PeriodId;
  currency: CurrencyCode;
  hideAmounts: boolean;
  darkMode: boolean;
  bcvRate: number;
  buckets: SavingsBucket[];
  totalSaved: number;
  categories: CategoryItem[];
  wallets?: WalletBalanceItem[];
  onSelectPeriod: (period: PeriodId) => void;
  onToggleDarkMode: () => void;
  onNavigateResumen: () => void;
  onNavigateMovimientos: (txId?: string) => void;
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
  onSetGoalTarget: (name: string, target: number, icon?: string) => void;
  onRemoveGoalTarget: (name: string) => void;
  onWithdrawSavings: (input: {
    bucketKey: string;
    bucketName: string;
    icon: string;
    mode: SavingsWithdrawalMode;
    amount: number;
    originalCurrency?: InputCurrency;
    originalAmount?: number;
    usdAmount?: number;
    bcvRateAtTx?: number;
    walletId?: string;
    note: string;
    isoDate?: string;
  }) => void;
  onDeleteWithdrawal: (id: string) => void;
  onAddCategory: (input: {
    name: string;
    icon: string;
    type: MovementType;
  }) => void;
}

const SEGMENT_COLORS = [
  'bg-light-primary dark:bg-dark-primary',
  'bg-income-fg dark:bg-dark-income-fg',
  'bg-light-tertiary dark:bg-dark-tertiary',
  'bg-light-secondary dark:bg-dark-secondary',
  'bg-light-primary-container dark:bg-dark-primary-container',
];

const DOT_COLORS = [
  'bg-light-primary dark:bg-dark-primary',
  'bg-income-fg dark:bg-dark-income-fg',
  'bg-light-tertiary dark:bg-dark-tertiary',
  'bg-light-secondary dark:bg-dark-secondary',
  'bg-light-primary-container dark:bg-dark-primary-container',
];

export const SavingsView: React.FC<SavingsViewProps> = ({
  period,
  currency,
  hideAmounts,
  darkMode,
  bcvRate,
  buckets,
  totalSaved,
  categories,
  wallets = [],
  onSelectPeriod,
  onToggleDarkMode,
  onNavigateResumen,
  onNavigateMovimientos,
  onSaveMovement,
  onSetGoalTarget,
  onRemoveGoalTarget,
  onWithdrawSavings,
  onDeleteWithdrawal,
  onAddCategory,
}) => {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  // Quick Deposit Modal
  const [depositBucket, setDepositBucket] = useState<SavingsBucket | null>(
    null
  );
  const [depositCurrency, setDepositCurrency] = useState<InputCurrency>('VES');
  const [depositWalletId, setDepositWalletId] = useState('');
  const [depositAmountStr, setDepositAmountStr] = useState('0');
  const [depositNote, setDepositNote] = useState('');
  const [depositDate, setDepositDate] = useState(() => getOffsetISODate(0));
  const [depositError, setDepositError] = useState<string | null>(null);

  // Withdraw / Use Savings Modal
  const [withdrawBucket, setWithdrawBucket] = useState<SavingsBucket | null>(
    null
  );
  const [withdrawMode, setWithdrawMode] =
    useState<SavingsWithdrawalMode>('usar');
  const [withdrawCurrency, setWithdrawCurrency] =
    useState<InputCurrency>('VES');
  const [withdrawWalletId, setWithdrawWalletId] = useState('');
  const [withdrawAmountStr, setWithdrawAmountStr] = useState('0');
  const [withdrawNote, setWithdrawNote] = useState('');
  const [withdrawDate, setWithdrawDate] = useState(() => getOffsetISODate(0));
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  // Target Modal
  const [targetBucket, setTargetBucket] = useState<SavingsBucket | null>(null);
  const [targetAmountStr, setTargetAmountStr] = useState('0');
  const [targetError, setTargetError] = useState<string | null>(null);

  // New Savings Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);

  const activeBuckets = useMemo(
    () =>
      buckets.filter(
        (b) => b.totalSaved > 0 || b.target > 0 || b.withdrawalsCount > 0
      ),
    [buckets]
  );

  const idleBuckets = useMemo(
    () =>
      buckets.filter(
        (b) => b.totalSaved === 0 && b.target === 0 && b.withdrawalsCount === 0
      ),
    [buckets]
  );

  const periodTotalSaved = useMemo(
    () => buckets.reduce((acc, b) => acc + b.periodSaved, 0),
    [buckets]
  );

  const totalMovementsCount = useMemo(
    () => buckets.reduce((acc, b) => acc + b.movementsCount, 0),
    [buckets]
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

  const openDepositModal = (bucket: SavingsBucket) => {
    setDepositBucket(bucket);
    setDepositCurrency('VES');
    setDepositWalletId('');
    setDepositAmountStr('0');
    setDepositNote('');
    setDepositDate(getOffsetISODate(0));
    setDepositError(null);
  };

  const handleConfirmDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!depositBucket) return;
    const rawAmt = parseFormattedAmount(depositAmountStr);
    if (rawAmt <= 0) {
      setDepositError('Ingresa un monto mayor a 0');
      return;
    }
    if (depositCurrency === 'USD' && bcvRate <= 0) {
      setDepositError('Espera la tasa BCV para convertir a Bs.');
      return;
    }
    setDepositError(null);
    const amountBs =
      depositCurrency === 'USD'
        ? Math.round(rawAmt * bcvRate * 100) / 100
        : rawAmt;
    const usdAmount =
      depositCurrency === 'USD'
        ? rawAmt
        : bcvRate > 0
          ? Math.round((rawAmt / bcvRate) * 100) / 100
          : 0;
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(depositDate)
      ? depositDate
      : getOffsetISODate(0);
    onSaveMovement({
      type: 'ahorro',
      amount: amountBs,
      category: depositBucket.name,
      note: depositNote.trim() || `Ahorro en ${depositBucket.name}`,
      dateGroup: formatDateGroupLabel(iso),
      isoDate: iso,
      recurring: false,
      originalCurrency: depositCurrency,
      originalAmount: rawAmt,
      usdAmount,
      bcvRateAtTx: bcvRate > 0 ? bcvRate : undefined,
      walletId: depositWalletId || undefined,
    });
    setDepositBucket(null);
  };

  const openWithdrawModal = (bucket: SavingsBucket) => {
    setWithdrawBucket(bucket);
    setWithdrawMode('usar');
    setWithdrawCurrency('VES');
    setWithdrawWalletId('');
    setWithdrawAmountStr('0');
    setWithdrawNote('');
    setWithdrawDate(getOffsetISODate(0));
    setWithdrawError(null);
  };

  const handleConfirmWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    if (!withdrawBucket) return;
    const rawAmt = parseFormattedAmount(withdrawAmountStr);
    if (rawAmt <= 0) {
      setWithdrawError('Ingresa un monto mayor a 0');
      return;
    }
    if (withdrawCurrency === 'USD' && bcvRate <= 0) {
      setWithdrawError('Espera la tasa BCV para convertir a Bs.');
      return;
    }
    const amountBs =
      withdrawCurrency === 'USD'
        ? Math.round(rawAmt * bcvRate * 100) / 100
        : rawAmt;

    if (amountBs > withdrawBucket.totalSaved + 0.05) {
      setWithdrawError(
        `No puedes retirar más de lo acumulado (${formatCurrency(withdrawBucket.totalSaved, currency)})`
      );
      return;
    }

    const usdAmount =
      withdrawCurrency === 'USD'
        ? rawAmt
        : bcvRate > 0
          ? Math.round((rawAmt / bcvRate) * 100) / 100
          : 0;
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(withdrawDate)
      ? withdrawDate
      : getOffsetISODate(0);

    setWithdrawError(null);
    onWithdrawSavings({
      bucketKey: withdrawBucket.key,
      bucketName: withdrawBucket.name,
      icon: withdrawBucket.icon,
      mode: withdrawMode,
      amount: Math.min(amountBs, withdrawBucket.totalSaved),
      originalCurrency: withdrawCurrency,
      originalAmount: rawAmt,
      usdAmount,
      bcvRateAtTx: bcvRate > 0 ? bcvRate : undefined,
      walletId: withdrawWalletId || undefined,
      note:
        withdrawNote.trim() ||
        (withdrawMode === 'liberar'
          ? `Retiro de ${withdrawBucket.name} a billetera`
          : `Uso de ${withdrawBucket.name}`),
      isoDate: iso,
    });
    setWithdrawBucket(null);
  };

  const openTargetModal = (bucket: SavingsBucket) => {
    setTargetBucket(bucket);
    if (bucket.target > 0) {
      const hasDec = Math.round(bucket.target * 100) % 100 !== 0;
      setTargetAmountStr(formatNumberVE(bucket.target, hasDec ? 2 : 0));
    } else {
      setTargetAmountStr('0');
    }
    setTargetError(null);
  };

  const handleConfirmTarget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetBucket) return;
    const amt = parseFormattedAmount(targetAmountStr);
    if (amt <= 0) {
      setTargetError('Ingresa un monto mayor a 0');
      return;
    }
    setTargetError(null);
    onSetGoalTarget(targetBucket.name, amt, targetBucket.icon);
    setTargetBucket(null);
  };

  const handleSaveNewCategory = (data: { name: string; icon: string }) => {
    onAddCategory({ name: data.name, icon: data.icon, type: 'ahorro' });
    setCatModalOpen(false);
  };

  const renderHeroSummary = () => (
    <section
      aria-label="Resumen de ahorros"
      className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-center">
        <div className="md:col-span-7 flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Total acumulado en ahorros
          </span>
          <div className="flex flex-wrap items-baseline gap-gutter-sm">
            <span className="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {formatCurrency(totalSaved, currency, hideAmounts)}
            </span>
            <span className="font-mono text-headline-md text-saving-fg dark:text-dark-saving-fg tabular-nums">
              ≈ {formatUSD(totalSaved, bcvRate, hideAmounts)}
            </span>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {activeBuckets.length}{' '}
            {activeBuckets.length === 1
              ? 'destino con ahorro'
              : 'destinos con ahorro'}{' '}
            · {totalMovementsCount}{' '}
            {totalMovementsCount === 1 ? 'aporte' : 'aportes'}
          </p>
        </div>

        <div className="md:col-span-5 rounded-lg bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg p-gutter-md flex items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <span className="font-label text-label-sm truncate">
              Ahorrado en {period}
            </span>
            <span className="font-headline text-headline-md tabular-nums truncate">
              {formatCurrency(periodTotalSaved, currency, hideAmounts)}
            </span>
            <span className="font-mono text-label-sm opacity-85 tabular-nums">
              ≈ {formatUSD(periodTotalSaved, bcvRate, hideAmounts)} (BCV)
            </span>
          </div>
          <span className="w-10 h-10 shrink-0 rounded-full bg-light-surface-container-lowest/80 dark:bg-dark-surface-container-low/80 text-saving-fg dark:text-dark-saving-fg inline-flex items-center justify-center">
            <MaterialIcon name="savings" size={20} />
          </span>
        </div>
      </div>

      {/* Proportional Distribution Bar */}
      {totalSaved > 0 && activeBuckets.length > 0 && (
        <div className="flex flex-col gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Distribución por destino
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              100%
            </span>
          </div>
          <div className="w-full h-3 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden flex gap-0.5">
            {activeBuckets
              .filter((b) => b.totalSaved > 0)
              .map((b, idx) => {
                const exactPct = (b.totalSaved / totalSaved) * 100;
                return (
                  <div
                    key={b.key}
                    title={`${b.name}: ${b.sharePct}%`}
                    className={`h-full transition-all duration-300 ${SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}`}
                    style={{ width: `${Math.max(2, exactPct)}%` }}
                  />
                );
              })}
          </div>
          <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-gutter-xs">
            {activeBuckets
              .filter((b) => b.totalSaved > 0)
              .map((b, idx) => (
                <div
                  key={b.key}
                  className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface tabular-nums"
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${DOT_COLORS[idx % DOT_COLORS.length]}`}
                  />
                  <span>{b.name}</span>
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {b.sharePct}%
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}
    </section>
  );

  const renderBucketCard = (b: SavingsBucket, idx: number) => {
    const isExpanded = expandedKey === b.key;
    const hasTarget = b.target > 0;
    const barWidth = hasTarget ? b.targetPct : b.sharePct;
    const remaining = hasTarget ? Math.max(0, b.target - b.totalSaved) : 0;
    const badgeCls =
      b.tone === 'saving'
        ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
        : 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg';
    const barCls = SEGMENT_COLORS[idx % SEGMENT_COLORS.length];

    return (
      <article
        key={b.key}
        className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm"
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span
              className={`w-10 h-10 shrink-0 rounded-full inline-flex items-center justify-center ${badgeCls}`}
            >
              <MaterialIcon name={b.icon} size={20} />
            </span>
            <div className="flex flex-col min-w-0">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                {b.name}
              </h3>
              <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {b.movementsCount}{' '}
                {b.movementsCount === 1 ? 'aporte' : 'aportes'}
                {b.totalWithdrawn > 0
                  ? ` · Usado: ${formatCurrency(b.totalWithdrawn, currency, hideAmounts)}`
                  : b.lastDateLabel
                    ? ` · Último: ${b.lastDateLabel}`
                    : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end shrink-0">
            <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {formatCurrency(b.totalSaved, currency, hideAmounts)}
            </span>
            <span className="font-mono text-label-sm text-saving-fg dark:text-dark-saving-fg tabular-nums">
              ≈ {formatUSD(b.totalSaved, bcvRate, hideAmounts)}
            </span>
          </div>
        </div>

        {/* Progress or Share Bar */}
        <div className="flex flex-col gap-1">
          <div className="w-full h-2.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${barCls}`}
              style={{ width: `${barWidth}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {hasTarget ? (
              <>
                <span>
                  Meta: {formatCurrency(b.target, currency, hideAmounts)} (
                  {b.targetPct}%)
                </span>
                <span>
                  {remaining > 0
                    ? `Faltan ${formatCurrency(remaining, currency, hideAmounts)}`
                    : 'Meta alcanzada'}
                </span>
              </>
            ) : (
              <>
                <span>{b.sharePct}% de tus ahorros</span>
                <span>
                  En {period}:{' '}
                  {formatCurrency(b.periodSaved, currency, hideAmounts)}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-xs">
          <button
            type="button"
            onClick={() => openDepositModal(b)}
            className="min-h-[38px] inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:bg-light-primary-container dark:hover:bg-dark-primary-container dark:hover:text-dark-on-primary-container transition-colors whitespace-nowrap cursor-pointer"
          >
            <MaterialIcon name="add" size={16} />
            <span>Aportar</span>
          </button>

          <button
            type="button"
            disabled={b.totalSaved <= 0}
            onClick={() => openWithdrawModal(b)}
            className="min-h-[38px] inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg font-label text-label-sm hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-default"
          >
            <MaterialIcon name="output" size={15} />
            <span>Retirar / Usar</span>
          </button>

          <button
            type="button"
            onClick={() => openTargetModal(b)}
            className="min-h-[38px] inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap cursor-pointer"
          >
            <MaterialIcon name="flag" size={15} />
            <span>{hasTarget ? 'Editar meta' : 'Meta'}</span>
          </button>

          {(b.movementsCount > 0 || b.withdrawalsCount > 0) && (
            <button
              type="button"
              onClick={() => setExpandedKey(isExpanded ? null : b.key)}
              aria-expanded={isExpanded}
              className="min-h-[38px] inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ml-auto"
            >
              <span>
                {isExpanded
                  ? 'Ocultar'
                  : `Historial (${b.movementsCount + b.withdrawalsCount})`}
              </span>
              <MaterialIcon
                name={isExpanded ? 'expand_less' : 'expand_more'}
                size={16}
              />
            </button>
          )}
        </div>

        {/* Expanded contributions & withdrawals history for this bucket */}
        {isExpanded &&
          (b.transactions.length > 0 || b.withdrawals.length > 0) && (
            <div className="pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
              {b.withdrawals.length > 0 && (
                <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {b.withdrawals.map((wd) => {
                    const dateLabel = wd.isoDate
                      ? formatDateGroupLabel(wd.isoDate)
                      : wd.dateGroup;
                    const linkedWallet = wd.walletId
                      ? wallets.find((w) => w.id === wd.walletId)
                      : undefined;
                    return (
                      <div
                        key={wd.id}
                        className="py-gutter-xs px-gutter-xs flex items-center justify-between gap-gutter-sm"
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {wd.note}
                          </span>
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            {wd.mode === 'liberar'
                              ? 'Pasado a billetera'
                              : 'Usado del ahorro'}{' '}
                            · {dateLabel} · {wd.time}
                            {linkedWallet ? ` · ${linkedWallet.name}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-gutter-xs shrink-0">
                          <div className="flex flex-col items-end">
                            <span className="font-mono text-mono-md font-semibold text-butter-fg dark:text-dark-butter-fg tabular-nums">
                              - {formatCurrency(wd.amount, currency, hideAmounts)}
                            </span>
                            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              {formatTransactionUSD(wd, bcvRate, hideAmounts)}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteWithdrawal(wd.id)}
                            aria-label="Eliminar retiro de ahorro"
                            className="w-7 h-7 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-error-container hover:text-light-on-error-container dark:hover:bg-dark-error-container dark:hover:text-dark-on-error-container cursor-pointer"
                          >
                            <MaterialIcon name="close" size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {b.transactions.length > 0 && (
                <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {b.transactions.map((tx) => {
                    const dateLabel = tx.isoDate
                      ? formatDateGroupLabel(tx.isoDate)
                      : tx.dateGroup;
                    return (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => onNavigateMovimientos(tx.id)}
                        className="w-full text-left py-gutter-xs px-gutter-xs flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container dark:hover:bg-dark-surface-container rounded-md transition-colors cursor-pointer"
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {tx.note}
                          </span>
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {dateLabel} · {tx.time} · {tx.period}
                          </span>
                        </div>
                        <div className="flex flex-col items-end shrink-0">
                          <span className="font-mono text-mono-md font-semibold text-saving-fg dark:text-dark-saving-fg tabular-nums">
                            + {formatCurrency(tx.amount, currency, hideAmounts)}
                          </span>
                          <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {formatTransactionUSD(tx, bcvRate, hideAmounts)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
      </article>
    );
  };

  const renderMainContent = () => (
    <>
      {renderHeroSummary()}

      {/* Active Savings Buckets */}
      <section className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
            En qué estás ahorrando
          </h2>
          <button
            type="button"
            onClick={() => setCatModalOpen(true)}
            className="min-h-[36px] inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap cursor-pointer"
          >
            <MaterialIcon name="add" size={16} />
            <span>Nueva categoría</span>
          </button>
        </div>

        {activeBuckets.length === 0 ? (
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col items-center text-center gap-gutter-sm">
            <span className="w-12 h-12 rounded-full bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg inline-flex items-center justify-center">
              <MaterialIcon name="savings" size={24} />
            </span>
            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Aún no tienes ahorros registrados
            </h3>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
              Cuando registres un ahorro en cualquier categoría (Viaje, Casa, Fondo emergencia o una propia), aquí verás cuánto llevas en cada destino.
            </p>
            {buckets[0] && (
              <button
                type="button"
                onClick={() => openDepositModal(buckets[0])}
                className="mt-gutter-xs min-h-[44px] inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
              >
                <MaterialIcon name="add" size={18} />
                <span>Registrar primer ahorro</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
            {activeBuckets.map((b, idx) => renderBucketCard(b, idx))}
          </div>
        )}
      </section>

      {/* Idle Categories Ready to Save */}
      {idleBuckets.length > 0 && (
        <section className="flex flex-col gap-gutter-sm">
          <h2 className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Otras categorías listas para ahorrar
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-sm">
            {idleBuckets.map((b) => (
              <div
                key={b.key}
                className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm"
              >
                <div className="flex items-center gap-gutter-sm min-w-0">
                  <span className="w-9 h-9 shrink-0 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-saving-fg dark:text-dark-saving-fg inline-flex items-center justify-center">
                    <MaterialIcon name={b.icon} size={18} />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {b.name}
                    </span>
                    <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {formatCurrency(0, currency, hideAmounts)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openDepositModal(b)}
                  className="min-h-[36px] inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-full bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg font-label text-label-sm hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MaterialIcon name="add" size={15} />
                  <span>Aportar</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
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
              Mis ahorros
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

        {renderMainContent()}
      </div>

      {/* DESKTOP VIEW (>= lg) */}
      <section className="hidden lg:flex flex-col gap-gutter-lg">
        <header className="flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              ¿En qué estoy ahorrando?
            </h1>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Desglose de tus ahorros acumulados y del período · {period}
            </span>
          </div>

          {buckets[0] && (
            <button
              type="button"
              onClick={() => openDepositModal(buckets[0])}
              className="min-h-[44px] inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container dark:hover:text-dark-on-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MaterialIcon name="add" size={18} />
              <span>Registrar ahorro</span>
            </button>
          )}
        </header>

        {renderMainContent()}
      </section>

      {/* Modal: Aportar a categoría de ahorro */}
      {depositBucket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setDepositBucket(null)}
        >
          <form
            onSubmit={handleConfirmDeposit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center gap-gutter-sm">
              <span className="w-10 h-10 shrink-0 rounded-full bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg inline-flex items-center justify-center">
                <MaterialIcon name={depositBucket.icon} size={20} />
              </span>
              <div className="flex flex-col min-w-0">
                <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                  Ahorrar en {depositBucket.name}
                </h3>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Llevas {formatCurrency(depositBucket.totalSaved, currency)}
                </span>
              </div>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Destino del ahorro
              </span>
              <select
                value={depositBucket.name}
                onChange={(e) => {
                  const found = buckets.find((b) => b.name === e.target.value);
                  if (found) setDepositBucket(found);
                }}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              >
                {buckets.map((b) => (
                  <option key={b.key} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {depositCurrency === 'USD'
                    ? `Monto (US$) · ≈ ${formatCurrency(
                        Math.round(
                          parseFormattedAmount(depositAmountStr) *
                            bcvRate *
                            100
                        ) / 100,
                        currency
                      )}`
                    : `Monto (Bs.) · ≈ ${formatUSD(
                        parseFormattedAmount(depositAmountStr),
                        bcvRate
                      )}`}
                </span>
                <div className="inline-flex p-0.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container">
                  {(['VES', 'USD'] as InputCurrency[]).map((curr) => (
                    <button
                      key={curr}
                      type="button"
                      onClick={() => setDepositCurrency(curr)}
                      className={`px-2 py-0.5 rounded-full font-label text-label-sm cursor-pointer ${
                        depositCurrency === curr
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {curr === 'VES' ? 'Bs.' : 'US$'}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                inputMode="decimal"
                autoFocus
                value={depositAmountStr}
                onFocus={(e) => {
                  if (depositAmountStr === '0') e.target.select();
                }}
                onChange={(e) => {
                  setDepositAmountStr(normalizeInputAmount(e.target.value));
                  if (depositError) setDepositError(null);
                }}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
              />
            </div>

            {wallets.length > 0 && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Sale de billetera (opcional)
                </span>
                <select
                  value={depositWalletId}
                  onChange={(e) => setDepositWalletId(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="">Sin descontar de billetera</option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.currency === 'USD' ? 'US$' : 'Bs.'})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Nota opcional
                </span>
                <input
                  type="text"
                  value={depositNote}
                  onChange={(e) => setDepositNote(e.target.value)}
                  placeholder="Ej. Quincena"
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Fecha
                </span>
                <input
                  type="date"
                  value={depositDate}
                  onChange={(e) => setDepositDate(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface"
                />
              </label>
            </div>

            {depositError && (
              <div
                role="alert"
                className="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25 font-label text-label-sm text-center"
              >
                <MaterialIcon name="error" size={16} />
                <span>{depositError}</span>
              </div>
            )}

            <div className="flex items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setDepositBucket(null)}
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

      {/* Modal: Retirar o usar ahorro */}
      {withdrawBucket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setWithdrawBucket(null)}
        >
          <form
            onSubmit={handleConfirmWithdraw}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center gap-gutter-sm">
              <span className="w-10 h-10 shrink-0 rounded-full bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg inline-flex items-center justify-center">
                <MaterialIcon name={withdrawBucket.icon} size={20} />
              </span>
              <div className="flex flex-col min-w-0">
                <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                  Usar ahorro · {withdrawBucket.name}
                </h3>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Disponible: {formatCurrency(withdrawBucket.totalSaved, currency)} · ≈{' '}
                  {formatUSD(withdrawBucket.totalSaved, bcvRate)}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="grid grid-cols-2 gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container">
                {(
                  [
                    { id: 'usar', label: 'Usar / Pagar' },
                    { id: 'liberar', label: 'Pasar a billetera' },
                  ] as { id: SavingsWithdrawalMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setWithdrawMode(m.id);
                      if (m.id === 'liberar' && !withdrawWalletId && wallets[0]) {
                        setWithdrawWalletId(wallets[0].id);
                      } else if (m.id === 'usar') {
                        setWithdrawWalletId('');
                      }
                    }}
                    className={`py-gutter-xs rounded-full font-label text-label-sm cursor-pointer ${
                      withdrawMode === m.id
                        ? 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg font-semibold'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {withdrawMode === 'usar'
                  ? 'Descuenta de este pote (ej. boleto o emergencia) sin contarlo como gasto del mes.'
                  : 'Mueve dinero de este pote a una billetera sin contarlo como ingreso del mes.'}
              </p>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {withdrawCurrency === 'USD'
                    ? `Monto (US$) · ≈ ${formatCurrency(
                        Math.round(
                          parseFormattedAmount(withdrawAmountStr) *
                            bcvRate *
                            100
                        ) / 100,
                        currency
                      )}`
                    : `Monto (Bs.) · ≈ ${formatUSD(
                        parseFormattedAmount(withdrawAmountStr),
                        bcvRate
                      )}`}
                </span>
                <div className="inline-flex p-0.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container">
                  {(['VES', 'USD'] as InputCurrency[]).map((curr) => (
                    <button
                      key={curr}
                      type="button"
                      onClick={() => {
                        if (curr === withdrawCurrency) return;
                        const val = parseFormattedAmount(withdrawAmountStr);
                        if (val > 0 && bcvRate > 0) {
                          const conv =
                            curr === 'USD'
                              ? Math.round((val / bcvRate) * 100) / 100
                              : Math.round(val * bcvRate * 100) / 100;
                          setWithdrawAmountStr(
                            formatNumberVE(conv, curr === 'USD' ? 2 : 0)
                          );
                        }
                        setWithdrawCurrency(curr);
                      }}
                      className={`px-2 py-0.5 rounded-full font-label text-label-sm cursor-pointer ${
                        withdrawCurrency === curr
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {curr === 'VES' ? 'Bs.' : 'US$'}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                inputMode="decimal"
                autoFocus
                value={withdrawAmountStr}
                onFocus={(e) => {
                  if (withdrawAmountStr === '0') e.target.select();
                }}
                onChange={(e) => {
                  setWithdrawAmountStr(normalizeInputAmount(e.target.value));
                  if (withdrawError) setWithdrawError(null);
                }}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
              />

              <div className="flex items-center gap-1 pt-0.5">
                {[0.25, 0.5, 1].map((frac) => {
                  const baseVal =
                    withdrawCurrency === 'USD'
                      ? bcvRate > 0
                        ? Math.round(
                            (withdrawBucket.totalSaved / bcvRate) * frac * 100
                          ) / 100
                        : 0
                      : Math.round(withdrawBucket.totalSaved * frac * 100) / 100;
                  const label = frac === 1 ? 'Todo' : `${frac * 100}%`;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        const hasDec = Math.round(baseVal * 100) % 100 !== 0;
                        setWithdrawAmountStr(
                          formatNumberVE(
                            baseVal,
                            hasDec || withdrawCurrency === 'USD' ? 2 : 0
                          )
                        );
                        if (withdrawError) setWithdrawError(null);
                      }}
                      className="px-2.5 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-[11px] hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {wallets.length > 0 && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {withdrawMode === 'liberar'
                    ? 'Entra en billetera'
                    : 'Billetera (opcional)'}
                </span>
                <select
                  value={withdrawWalletId}
                  onChange={(e) => setWithdrawWalletId(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="">
                    {withdrawMode === 'liberar'
                      ? 'Sin vincular a billetera'
                      : 'Sin tocar billeteras (ya apartado)'}
                  </option>
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.currency === 'USD' ? 'US$' : 'Bs.'})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Motivo / Nota
                </span>
                <input
                  type="text"
                  value={withdrawNote}
                  onChange={(e) => setWithdrawNote(e.target.value)}
                  placeholder="Ej. Boleto de viaje"
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Fecha
                </span>
                <input
                  type="date"
                  value={withdrawDate}
                  onChange={(e) => setWithdrawDate(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface"
                />
              </label>
            </div>

            {withdrawError && (
              <div
                role="alert"
                className="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25 font-label text-label-sm text-center"
              >
                <MaterialIcon name="error" size={16} />
                <span>{withdrawError}</span>
              </div>
            )}

            <div className="flex items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setWithdrawBucket(null)}
                className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg font-label text-label-lg cursor-pointer"
              >
                Confirmar retiro
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Definir o editar meta para categoría */}
      {targetBucket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setTargetBucket(null)}
        >
          <form
            onSubmit={handleConfirmTarget}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center gap-gutter-sm">
              <span className="w-10 h-10 shrink-0 rounded-full bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg inline-flex items-center justify-center">
                <MaterialIcon name={targetBucket.icon} size={20} />
              </span>
              <div className="flex flex-col min-w-0">
                <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                  Meta para {targetBucket.name}
                </h3>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Ahorrado actual: {formatCurrency(targetBucket.totalSaved, currency)}
                </span>
              </div>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Objetivo total (Bs.) · ≈{' '}
                {formatUSD(parseFormattedAmount(targetAmountStr), bcvRate)}
              </span>
              <input
                type="text"
                inputMode="decimal"
                autoFocus
                value={targetAmountStr}
                onFocus={(e) => {
                  if (targetAmountStr === '0') e.target.select();
                }}
                onChange={(e) => {
                  setTargetAmountStr(normalizeInputAmount(e.target.value));
                  if (targetError) setTargetError(null);
                }}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
              />
            </label>

            {targetError && (
              <div
                role="alert"
                className="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25 font-label text-label-sm text-center"
              >
                <MaterialIcon name="error" size={16} />
                <span>{targetError}</span>
              </div>
            )}

            <div className="flex items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setTargetBucket(null)}
                className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
              >
                Guardar meta
              </button>
            </div>

            {targetBucket.target > 0 && (
              <button
                type="button"
                onClick={() => {
                  onRemoveGoalTarget(targetBucket.name);
                  setTargetBucket(null);
                }}
                className="w-full min-h-[40px] rounded-full text-light-error dark:text-dark-error font-label text-label-sm hover:bg-light-error-container dark:hover:bg-dark-error-container transition-colors cursor-pointer"
              >
                Quitar meta (mantener lo ahorrado)
              </button>
            )}
          </form>
        </div>
      )}

      <CategoryEditorModal
        open={catModalOpen}
        type="ahorro"
        editingCategory={null}
        canDelete={categories.filter((c) => c.type === 'ahorro').length > 1}
        onClose={() => setCatModalOpen(false)}
        onSave={handleSaveNewCategory}
        onDelete={() => {}}
      />
    </>
  );
};
