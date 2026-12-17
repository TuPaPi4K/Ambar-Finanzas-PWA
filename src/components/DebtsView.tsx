import React, { useMemo, useState } from 'react';
import {
  CurrencyCode,
  DebtDirection,
  DebtItem,
  InputCurrency,
  WalletBalanceItem,
} from '../types/ambar';
import {
  formatBCVRate,
  formatCurrency,
  formatDateGroupLabel,
  formatNumberVE,
  formatUSDAmount,
  formatWalletAmount,
  getOffsetISODate,
  parseFormattedAmount,
} from '../utils/format';
import { MaterialIcon } from './MaterialIcon';

interface DebtsViewProps {
  currency: CurrencyCode;
  hideAmounts: boolean;
  darkMode: boolean;
  bcvRate: number;
  debts: DebtItem[];
  debtSummary: {
    toCollectUsd: number;
    toCollectBs: number;
    toPayUsd: number;
    toPayBs: number;
    netUsd: number;
    netBs: number;
    activeCollectCount: number;
    activePayCount: number;
    settledCount: number;
  };
  wallets: WalletBalanceItem[];
  onToggleDarkMode: () => void;
  onNavigateResumen: () => void;
  onAddDebt: (input: {
    direction: DebtDirection;
    person: string;
    concept: string;
    currency: InputCurrency;
    totalAmount: number;
    dueDateText?: string;
    isoDate?: string;
    initialPaidAmount?: number;
    initialWalletId?: string;
  }) => void;
  onUpdateDebt: (
    id: string,
    patch: Partial<
      Pick<
        DebtItem,
        'direction' | 'person' | 'concept' | 'currency' | 'totalAmount' | 'dueDateText'
      >
    >
  ) => void;
  onAddDebtPayment: (
    debtId: string,
    input: {
      amount: number;
      note?: string;
      isoDate?: string;
      walletId?: string;
    }
  ) => void;
  onReopenDebt: (debtId: string) => void;
  onDeleteDebtPayment: (debtId: string, paymentId: string) => void;
  onDeleteDebt: (debtId: string) => void;
}

type DebtFilterTab = 'todos' | 'me_deben' | 'debo' | 'pagados';

export const DebtsView: React.FC<DebtsViewProps> = ({
  currency,
  hideAmounts,
  darkMode,
  bcvRate,
  debts,
  debtSummary,
  wallets,
  onToggleDarkMode,
  onNavigateResumen,
  onAddDebt,
  onUpdateDebt,
  onAddDebtPayment,
  onReopenDebt,
  onDeleteDebtPayment,
  onDeleteDebt,
}) => {
  const [filterTab, setFilterTab] = useState<DebtFilterTab>('todos');
  const [expandedDebtId, setExpandedDebtId] = useState<string | null>(null);

  // Create / Edit Debt Modal
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<DebtItem | null>(null);
  const [formDirection, setFormDirection] =
    useState<DebtDirection>('me_deben');
  const [formPerson, setFormPerson] = useState('');
  const [formConcept, setFormConcept] = useState('');
  const [formCurrency, setFormCurrency] = useState<InputCurrency>('USD');
  const [formAmountStr, setFormAmountStr] = useState('0');
  const [formDueText, setFormDueText] = useState('');
  const [formDate, setFormDate] = useState(() => getOffsetISODate(0));
  const [formError, setFormError] = useState<string | null>(null);

  // Partial Payment / Settle Modal
  const [paymentDebt, setPaymentDebt] = useState<DebtItem | null>(null);
  const [paymentIsFullSettle, setPaymentIsFullSettle] = useState(false);
  const [paymentAmountStr, setPaymentAmountStr] = useState('0');
  const [paymentWalletId, setPaymentWalletId] = useState<string>('');
  const [paymentNote, setPaymentNote] = useState('');
  const [paymentDate, setPaymentDate] = useState(() => getOffsetISODate(0));
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const walletById = useMemo(
    () => new Map(wallets.map((w) => [w.id, w])),
    [wallets]
  );

  const filteredDebts = useMemo(() => {
    const list = debts.filter((d) => {
      if (filterTab === 'me_deben') return d.direction === 'me_deben' && !d.settled;
      if (filterTab === 'debo') return d.direction === 'debo' && !d.settled;
      if (filterTab === 'pagados') return d.settled;
      return true;
    });

    return [...list].sort((a, b) => {
      if (a.settled !== b.settled) return a.settled ? 1 : -1;
      return b.isoDate.localeCompare(a.isoDate);
    });
  }, [debts, filterTab]);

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

  const openNewDebtModal = (presetDirection: DebtDirection = 'me_deben') => {
    setEditingDebt(null);
    setFormDirection(presetDirection);
    setFormPerson('');
    setFormConcept('');
    setFormCurrency('USD');
    setFormAmountStr('0');
    setFormDueText('');
    setFormDate(getOffsetISODate(0));
    setFormError(null);
    setDebtModalOpen(true);
  };

  const openEditDebtModal = (debt: DebtItem) => {
    setEditingDebt(debt);
    setFormDirection(debt.direction);
    setFormPerson(debt.person);
    setFormConcept(debt.concept);
    setFormCurrency(debt.currency);
    const hasDec = Math.round(debt.totalAmount * 100) % 100 !== 0;
    setFormAmountStr(
      formatNumberVE(debt.totalAmount, hasDec || debt.currency === 'USD' ? 2 : 0)
    );
    setFormDueText(debt.dueDateText || '');
    setFormDate(debt.isoDate || getOffsetISODate(0));
    setFormError(null);
    setDebtModalOpen(true);
  };

  const handleSaveDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPerson = formPerson.trim();
    const total = parseFormattedAmount(formAmountStr);
    if (!cleanPerson) {
      setFormError('Escribe el nombre de la persona');
      return;
    }
    if (total <= 0) {
      setFormError('Ingresa un monto mayor a 0');
      return;
    }
    setFormError(null);

    if (editingDebt) {
      onUpdateDebt(editingDebt.id, {
        direction: formDirection,
        person: cleanPerson,
        concept: formConcept.trim() || 'Préstamo / cuenta compartida',
        currency: formCurrency,
        totalAmount: total,
        dueDateText: formDueText.trim() || undefined,
      });
    } else {
      onAddDebt({
        direction: formDirection,
        person: cleanPerson,
        concept: formConcept.trim() || 'Préstamo / cuenta compartida',
        currency: formCurrency,
        totalAmount: total,
        dueDateText: formDueText.trim() || undefined,
        isoDate: /^\d{4}-\d{2}-\d{2}$/.test(formDate)
          ? formDate
          : getOffsetISODate(0),
      });
    }
    setDebtModalOpen(false);
  };

  const openPaymentModal = (debt: DebtItem, fullSettle = false) => {
    const remaining = Math.max(
      0,
      Math.round((debt.totalAmount - debt.paidAmount) * 100) / 100
    );
    const hasDec = Math.round(remaining * 100) % 100 !== 0;
    setPaymentDebt(debt);
    setPaymentIsFullSettle(fullSettle);
    setPaymentAmountStr(
      fullSettle && remaining > 0
        ? formatNumberVE(remaining, hasDec || debt.currency === 'USD' ? 2 : 0)
        : '0'
    );
    const matchingWallet = wallets.find((w) => w.currency === debt.currency);
    setPaymentWalletId(fullSettle && matchingWallet ? matchingWallet.id : '');
    setPaymentNote(fullSettle ? 'Pago completo' : '');
    setPaymentDate(getOffsetISODate(0));
    setPaymentError(null);
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentDebt) return;
    const amt = parseFormattedAmount(paymentAmountStr);
    if (amt <= 0) {
      setPaymentError('Ingresa un monto mayor a 0');
      return;
    }
    onAddDebtPayment(paymentDebt.id, {
      amount: amt,
      note:
        paymentNote.trim() ||
        (paymentIsFullSettle ? 'Pago completo' : 'Abono parcial'),
      isoDate: /^\d{4}-\d{2}-\d{2}$/.test(paymentDate)
        ? paymentDate
        : getOffsetISODate(0),
      walletId: paymentWalletId || undefined,
    });
    setPaymentDebt(null);
  };

  const convertPreview = (amt: number, curr: InputCurrency) => {
    if (curr === 'USD') {
      return formatCurrency(amt * bcvRate, currency, false);
    }
    return bcvRate > 0 ? formatUSDAmount(amt / bcvRate, false) : 'US$ 0,00';
  };

  const getSecondaryAmount = (amt: number, curr: InputCurrency) => {
    if (curr === 'USD') {
      return formatCurrency(amt * bcvRate, currency, hideAmounts);
    }
    return bcvRate > 0
      ? formatUSDAmount(amt / bcvRate, hideAmounts)
      : formatUSDAmount(0, hideAmounts);
  };

  const renderMainContent = () => (
    <>
      {/* Hero Summary */}
      <section
        aria-label="Resumen de deudas y cuentas por cobrar"
        className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-center">
          <div className="md:col-span-6 flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Balance neto (Me deben − Debo)
            </span>
            <div className="flex flex-wrap items-baseline gap-gutter-sm">
              <span
                className={`font-display text-display-lg-mobile sm:text-display-lg tabular-nums ${
                  debtSummary.netUsd >= 0
                    ? 'text-income-fg dark:text-dark-income-fg'
                    : 'text-expense-fg dark:text-dark-expense-fg'
                }`}
              >
                {debtSummary.netUsd >= 0 ? '+' : '-'}
                {formatUSDAmount(Math.abs(debtSummary.netUsd), hideAmounts)}
              </span>
              <span className="font-mono text-headline-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                ≈{' '}
                {formatCurrency(
                  Math.abs(debtSummary.netBs),
                  currency,
                  hideAmounts
                )}
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              No altera tus estadísticas de gastos, ingresos ni ahorros.
            </p>
          </div>

          <div className="md:col-span-6 grid grid-cols-2 gap-gutter-sm">
            <div className="rounded-lg bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg p-gutter-md flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-label text-label-sm">Me deben</span>
                <MaterialIcon name="south_west" size={16} />
              </div>
              <span className="font-mono text-headline-md font-semibold tabular-nums truncate">
                {formatUSDAmount(debtSummary.toCollectUsd, hideAmounts)}
              </span>
              <span className="font-mono text-label-sm opacity-85 tabular-nums truncate">
                ≈ {formatCurrency(debtSummary.toCollectBs, currency, hideAmounts)} ·{' '}
                {debtSummary.activeCollectCount}{' '}
                {debtSummary.activeCollectCount === 1 ? 'activa' : 'activas'}
              </span>
            </div>

            <div className="rounded-lg bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg p-gutter-md flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-label text-label-sm">Debo</span>
                <MaterialIcon name="north_east" size={16} />
              </div>
              <span className="font-mono text-headline-md font-semibold tabular-nums truncate">
                {formatUSDAmount(debtSummary.toPayUsd, hideAmounts)}
              </span>
              <span className="font-mono text-label-sm opacity-85 tabular-nums truncate">
                ≈ {formatCurrency(debtSummary.toPayBs, currency, hideAmounts)} ·{' '}
                {debtSummary.activePayCount}{' '}
                {debtSummary.activePayCount === 1 ? 'activa' : 'activas'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Filter & Quick Add */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div
          role="tablist"
          aria-label="Filtrar deudas"
          className="inline-flex flex-wrap p-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container gap-gutter-xs"
        >
          {(
            [
              { id: 'todos', label: 'Todos' },
              {
                id: 'me_deben',
                label: `Me deben (${debtSummary.activeCollectCount})`,
              },
              { id: 'debo', label: `Debo (${debtSummary.activePayCount})` },
              {
                id: 'pagados',
                label: `Pagados (${debtSummary.settledCount})`,
              },
            ] as { id: DebtFilterTab; label: string }[]
          ).map((tab) => {
            const active = filterTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilterTab(tab.id)}
                className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={() => openNewDebtModal('me_deben')}
            className="min-h-[40px] inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm hover:bg-light-primary-container dark:hover:bg-dark-primary-container dark:hover:text-dark-on-primary-container transition-colors whitespace-nowrap cursor-pointer"
          >
            <MaterialIcon name="add" size={16} />
            <span>Anotar préstamo / deuda</span>
          </button>
        </div>
      </div>

      {/* Debt Cards List */}
      {filteredDebts.length === 0 ? (
        <section className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col items-center text-center gap-gutter-sm">
          <span className="w-12 h-12 rounded-full bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg inline-flex items-center justify-center">
            <MaterialIcon name="handshake" size={24} />
          </span>
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            {debts.length === 0
              ? 'Sin préstamos ni cuentas compartidas'
              : 'No hay registros en esta pestaña'}
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
            Anota cuando prestes dinero, dividas una cuenta o tengas algo pendiente por pagar. Puedes registrar abonos parciales sin afectar tus gastos o ahorros.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-gutter-xs pt-gutter-xs">
            <button
              type="button"
              onClick={() => openNewDebtModal('me_deben')}
              className="min-h-[40px] inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg font-label text-label-sm cursor-pointer"
            >
              <MaterialIcon name="south_west" size={16} />
              <span>Me deben</span>
            </button>
            <button
              type="button"
              onClick={() => openNewDebtModal('debo')}
              className="min-h-[40px] inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded-full bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg font-label text-label-sm cursor-pointer"
            >
              <MaterialIcon name="north_east" size={16} />
              <span>Debo dinero</span>
            </button>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          {filteredDebts.map((debt) => {
            const remaining = Math.max(
              0,
              Math.round((debt.totalAmount - debt.paidAmount) * 100) / 100
            );
            const pct =
              debt.totalAmount > 0
                ? Math.min(
                    100,
                    Math.round((debt.paidAmount / debt.totalAmount) * 100)
                  )
                : 0;
            const isReceive = debt.direction === 'me_deben';
            const badgeCls = debt.settled
              ? 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
              : isReceive
                ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
                : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';
            const barCls = debt.settled
              ? 'bg-income-fg dark:bg-dark-income-fg'
              : isReceive
                ? 'bg-income-fg dark:bg-dark-income-fg'
                : 'bg-light-secondary dark:bg-dark-secondary';
            const isExpanded = expandedDebtId === debt.id;

            return (
              <article
                key={debt.id}
                className={`rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md ${
                  debt.settled ? 'opacity-85' : ''
                }`}
              >
                <div className="flex flex-col gap-gutter-sm">
                  {/* Top row */}
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span
                        className={`w-10 h-10 shrink-0 rounded-full inline-flex items-center justify-center font-label text-label-lg ${badgeCls}`}
                      >
                        {(debt.person.trim()[0] || '?').toUpperCase()}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-gutter-xs flex-wrap">
                          <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {debt.person}
                          </h3>
                          <span
                            className={`px-2 py-0.5 rounded-full font-label text-[11px] whitespace-nowrap ${badgeCls}`}
                          >
                            {debt.settled
                              ? 'Pagado'
                              : isReceive
                                ? 'Me debe'
                                : 'Le debo'}
                          </span>
                        </div>
                        <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {debt.concept}
                          {debt.dueDateText ? ` · ${debt.dueDateText}` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditDebtModal(debt)}
                        aria-label={`Editar deuda de ${debt.person}`}
                        className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                      >
                        <MaterialIcon name="edit" size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDebt(debt.id)}
                        aria-label={`Eliminar deuda de ${debt.person}`}
                        className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-error-container hover:text-light-on-error-container dark:hover:bg-dark-error-container dark:hover:text-dark-on-error-container cursor-pointer"
                      >
                        <MaterialIcon name="delete_outline" size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Amount & Progress */}
                  <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex flex-col gap-gutter-xs">
                    <div className="flex items-baseline justify-between gap-gutter-sm">
                      <div className="flex flex-col">
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {debt.settled ? 'Monto total liquidado' : 'Restante'}
                        </span>
                        <span className="font-display text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                          {formatWalletAmount(
                            debt.settled ? debt.totalAmount : remaining,
                            debt.currency,
                            hideAmounts
                          )}
                        </span>
                      </div>
                      <div className="flex flex-col items-end tabular-nums">
                        <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          ≈{' '}
                          {getSecondaryAmount(
                            debt.settled ? debt.totalAmount : remaining,
                            debt.currency
                          )}
                        </span>
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Total:{' '}
                          {formatWalletAmount(
                            debt.totalAmount,
                            debt.currency,
                            hideAmounts
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-2 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barCls}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      <span>
                        Abonado:{' '}
                        {formatWalletAmount(
                          debt.paidAmount,
                          debt.currency,
                          hideAmounts
                        )}
                      </span>
                      <span>{pct}%</span>
                    </div>
                  </div>

                  {/* Payments history toggle */}
                  {debt.payments.length > 0 && (
                    <div className="flex flex-col gap-gutter-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedDebtId(isExpanded ? null : debt.id)
                        }
                        className="self-start inline-flex items-center gap-1 font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline cursor-pointer"
                      >
                        <MaterialIcon
                          name={isExpanded ? 'expand_less' : 'expand_more'}
                          size={16}
                        />
                        <span>
                          {debt.payments.length}{' '}
                          {debt.payments.length === 1
                            ? 'abono registrado'
                            : 'abonos registrados'}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                          {debt.payments.map((p) => {
                            const w = p.walletId
                              ? walletById.get(p.walletId)
                              : undefined;
                            return (
                              <div
                                key={p.id}
                                className="px-gutter-sm py-gutter-xs flex items-center justify-between gap-gutter-xs"
                              >
                                <div className="flex flex-col min-w-0">
                                  <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                                    {p.note}
                                  </span>
                                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                                    {formatDateGroupLabel(p.isoDate)} · {p.time}
                                    {w ? ` · ${w.name}` : ''}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="font-mono text-label-sm font-semibold text-income-fg dark:text-dark-income-fg tabular-nums">
                                    {formatWalletAmount(
                                      p.amount,
                                      debt.currency,
                                      hideAmounts
                                    )}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onDeleteDebtPayment(debt.id, p.id)
                                    }
                                    aria-label="Eliminar abono"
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
                    </div>
                  )}
                </div>

                {/* Action buttons */}
                <div className="flex items-center gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
                  {!debt.settled ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openPaymentModal(debt, false)}
                        className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <MaterialIcon name="payments" size={16} />
                        <span>Abonar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openPaymentModal(debt, true)}
                        className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-gutter-sm py-gutter-xs rounded-full bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg font-label text-label-sm hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
                      >
                        <MaterialIcon name="check_circle" size={16} />
                        <span>Marcar pagado</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onReopenDebt(debt.id)}
                      className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <MaterialIcon name="replay" size={16} />
                      <span>Reabrir deuda</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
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
              Deudas
            </h1>
          </div>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-pressed={darkMode}
            aria-label={
              darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro cálido'
            }
            className="inline-flex shrink-0 items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface transition-colors hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <MaterialIcon
              name={darkMode ? 'light_mode' : 'bedtime'}
              size={20}
            />
          </button>
        </header>

        {renderMainContent()}
      </div>

      {/* DESKTOP VIEW (>= lg) */}
      <section className="hidden lg:flex flex-col gap-gutter-lg">
        <header className="flex items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Deudas y dinero por cobrar
            </h1>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Control de préstamos y cuentas compartidas sin ensuciar tus estadísticas · Tasa BCV:{' '}
              {formatBCVRate(bcvRate)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => openNewDebtModal('me_deben')}
            className="min-h-[44px] inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container dark:hover:text-dark-on-primary-container transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MaterialIcon name="add" size={18} />
            <span>Nueva deuda / préstamo</span>
          </button>
        </header>

        {renderMainContent()}
      </section>

      {/* Modal: Nueva / Editar Deuda */}
      {debtModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setDebtModalOpen(false)}
        >
          <form
            onSubmit={handleSaveDebt}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {editingDebt ? 'Editar registro' : 'Nuevo préstamo o deuda'}
              </h3>
              <button
                type="button"
                onClick={() => setDebtModalOpen(false)}
                aria-label="Cerrar"
                className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
              >
                <MaterialIcon name="close" size={17} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container">
              {(
                [
                  { id: 'me_deben', label: 'Me deben' },
                  { id: 'debo', label: 'Debo' },
                ] as { id: DebtDirection; label: string }[]
              ).map((dir) => (
                <button
                  key={dir.id}
                  type="button"
                  onClick={() => setFormDirection(dir.id)}
                  className={`py-gutter-xs rounded-full font-label text-label-sm cursor-pointer ${
                    formDirection === dir.id
                      ? dir.id === 'me_deben'
                        ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg font-semibold'
                        : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg font-semibold'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {dir.label}
                </button>
              ))}
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Persona o contacto
              </span>
              <input
                type="text"
                required
                value={formPerson}
                onChange={(e) => {
                  setFormPerson(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="Ej. Carlos, María, Vecino"
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Motivo o cuenta compartida
              </span>
              <input
                type="text"
                value={formConcept}
                onChange={(e) => setFormConcept(e.target.value)}
                placeholder="Ej. Cena compartida, Uber, Préstamo"
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Monto ({formCurrency === 'USD' ? 'US$' : 'Bs.'})
                </span>
                <div className="inline-flex p-0.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container">
                  {(['USD', 'VES'] as InputCurrency[]).map((curr) => (
                    <button
                      key={curr}
                      type="button"
                      onClick={() => setFormCurrency(curr)}
                      className={`px-2.5 py-0.5 rounded-full font-label text-[11px] cursor-pointer ${
                        formCurrency === curr
                          ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {curr === 'USD' ? 'US$' : 'Bs.'}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                required
                inputMode="decimal"
                value={formAmountStr}
                onFocus={(e) => {
                  if (formAmountStr === '0') e.target.select();
                }}
                onChange={(e) => {
                  setFormAmountStr(normalizeInputAmount(e.target.value));
                  if (formError) setFormError(null);
                }}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
              />
              <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                ≈{' '}
                {convertPreview(
                  parseFormattedAmount(formAmountStr),
                  formCurrency
                )}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Recordatorio (opc.)
                </span>
                <input
                  type="text"
                  value={formDueText}
                  onChange={(e) => setFormDueText(e.target.value)}
                  placeholder="Ej. Quincena"
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                />
              </label>

              {!editingDebt && (
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Fecha
                  </span>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface"
                  />
                </label>
              )}
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25 font-label text-label-sm text-center"
              >
                <MaterialIcon name="error" size={16} />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setDebtModalOpen(false)}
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

      {/* Modal: Registrar Abono / Marcar Pagado */}
      {paymentDebt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setPaymentDebt(null)}
        >
          <form
            onSubmit={handleConfirmPayment}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col min-w-0">
                <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                  {paymentIsFullSettle ? 'Marcar como pagado' : 'Registrar abono'}
                </h3>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {paymentDebt.person} · {paymentDebt.concept}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPaymentDebt(null)}
                aria-label="Cerrar"
                className="w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
              >
                <MaterialIcon name="close" size={17} />
              </button>
            </div>

            {(() => {
              const rem = Math.max(
                0,
                Math.round(
                  (paymentDebt.totalAmount - paymentDebt.paidAmount) * 100
                ) / 100
              );
              const presets = [
                { label: '25%', val: Math.round(rem * 0.25 * 100) / 100 },
                { label: '50%', val: Math.round(rem * 0.5 * 100) / 100 },
                { label: 'Todo', val: rem },
              ];
              return (
                <>
                  <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex items-center justify-between">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Saldo pendiente
                    </span>
                    <span className="font-mono text-mono-md font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {formatWalletAmount(
                        rem,
                        paymentDebt.currency,
                        hideAmounts
                      )}
                    </span>
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between gap-gutter-xs">
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Monto ({paymentDebt.currency === 'USD' ? 'US$' : 'Bs.'})
                      </span>
                      <div className="flex items-center gap-1">
                        {presets.map((p) => (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() => {
                              const hasDec =
                                Math.round(p.val * 100) % 100 !== 0;
                              setPaymentAmountStr(
                                formatNumberVE(
                                  p.val,
                                  hasDec || paymentDebt.currency === 'USD'
                                    ? 2
                                    : 0
                                )
                              );
                              if (paymentError) setPaymentError(null);
                            }}
                            className="px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-[11px] hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      required
                      inputMode="decimal"
                      value={paymentAmountStr}
                      onFocus={(e) => {
                        if (paymentAmountStr === '0') e.target.select();
                      }}
                      onChange={(e) => {
                        setPaymentAmountStr(
                          normalizeInputAmount(e.target.value)
                        );
                        if (paymentError) setPaymentError(null);
                      }}
                      className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
                    />
                    <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      ≈{' '}
                      {convertPreview(
                        parseFormattedAmount(paymentAmountStr),
                        paymentDebt.currency
                      )}
                    </span>
                  </div>
                </>
              );
            })()}

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {paymentDebt.direction === 'me_deben'
                  ? '¿En qué billetera entró el dinero? (opcional)'
                  : '¿De qué billetera pagaste? (opcional)'}
              </span>
              <select
                value={paymentWalletId}
                onChange={(e) => setPaymentWalletId(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              >
                <option value="">Solo registro (sin tocar billeteras)</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.currency === 'USD' ? '$' : 'Bs.'})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Nota
                </span>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="Ej. Pago móvil"
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Fecha
                </span>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface"
                />
              </label>
            </div>

            {paymentError && (
              <div
                role="alert"
                className="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25 font-label text-label-sm text-center"
              >
                <MaterialIcon name="error" size={16} />
                <span>{paymentError}</span>
              </div>
            )}

            <div className="flex items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setPaymentDebt(null)}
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
      )}
    </>
  );
};
