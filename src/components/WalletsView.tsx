import React, { useMemo, useState } from 'react';
import {
  CurrencyCode,
  InputCurrency,
  WalletAccount,
  WalletBalanceItem,
  WalletTransfer,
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

interface WalletsViewProps {
  currency: CurrencyCode;
  hideAmounts: boolean;
  darkMode: boolean;
  bcvRate: number;
  wallets: WalletBalanceItem[];
  transfers: WalletTransfer[];
  onToggleDarkMode: () => void;
  onNavigateResumen: () => void;
  onAddWallet: (input: {
    name: string;
    currency: InputCurrency;
    initialBalance: number;
    icon: string;
  }) => void;
  onUpdateWallet: (
    id: string,
    patch: Partial<
      Pick<
        WalletAccount,
        'name' | 'currency' | 'initialBalance' | 'icon' | 'tone'
      >
    >
  ) => void;
  onDeleteWallet: (id: string) => void;
  onAddTransfer: (input: {
    fromWalletId: string;
    toWalletId: string;
    fromAmount: number;
    toAmount: number;
    exchangeRate?: number;
    note: string;
    isoDate?: string;
  }) => void;
  onDeleteTransfer: (id: string) => void;
}

const WALLET_ICONS = [
  'account_balance',
  'payments',
  'currency_exchange',
  'account_balance_wallet',
  'credit_card',
  'smartphone',
  'savings',
  'storefront',
];

export const WalletsView: React.FC<WalletsViewProps> = ({
  currency,
  hideAmounts,
  darkMode,
  bcvRate,
  wallets,
  transfers,
  onToggleDarkMode,
  onNavigateResumen,
  onAddWallet,
  onUpdateWallet,
  onDeleteWallet,
  onAddTransfer,
  onDeleteTransfer,
}) => {
  // Wallet Create/Edit Modal
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<WalletBalanceItem | null>(
    null
  );
  const [walletName, setWalletName] = useState('');
  const [walletCurrency, setWalletCurrency] = useState<InputCurrency>('VES');
  const [walletBalanceStr, setWalletBalanceStr] = useState('0');
  const [walletIcon, setWalletIcon] = useState('account_balance_wallet');
  const [walletError, setWalletError] = useState<string | null>(null);

  // Transfer / Currency Exchange Modal
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [fromWalletId, setFromWalletId] = useState(wallets[0]?.id || '');
  const [toWalletId, setToWalletId] = useState(
    wallets[1]?.id || wallets[0]?.id || ''
  );
  const [fromAmountStr, setFromAmountStr] = useState('0');
  const [toAmountStr, setToAmountStr] = useState('0');
  const [rateStr, setRateStr] = useState(() =>
    formatNumberVE(bcvRate || 36.5, 2)
  );
  const [transferNote, setTransferNote] = useState('');
  const [transferDate, setTransferDate] = useState(() => getOffsetISODate(0));
  const [transferError, setTransferError] = useState<string | null>(null);

  const totals = useMemo(() => {
    let totalBs = 0;
    let totalUsd = 0;
    let vesNative = 0;
    let usdNative = 0;
    for (const w of wallets) {
      totalBs += w.equivalentBs;
      totalUsd += w.equivalentUsd;
      if (w.currency === 'VES') vesNative += w.balance;
      else usdNative += w.balance;
    }
    return {
      totalBs: Math.round(totalBs * 100) / 100,
      totalUsd: Math.round(totalUsd * 100) / 100,
      vesNative: Math.round(vesNative * 100) / 100,
      usdNative: Math.round(usdNative * 100) / 100,
    };
  }, [wallets]);

  const walletById = useMemo(
    () => new Map(wallets.map((w) => [w.id, w])),
    [wallets]
  );

  const fromWallet = walletById.get(fromWalletId) || wallets[0];
  const toWallet = walletById.get(toWalletId) || wallets[1] || wallets[0];
  const isCrossCurrency =
    Boolean(fromWallet && toWallet && fromWallet.currency !== toWallet.currency);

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

  const openNewWalletModal = () => {
    setEditingWallet(null);
    setWalletName('');
    setWalletCurrency('USD');
    setWalletBalanceStr('0');
    setWalletIcon('account_balance_wallet');
    setWalletError(null);
    setWalletModalOpen(true);
  };

  const openEditWalletModal = (w: WalletBalanceItem) => {
    setEditingWallet(w);
    setWalletName(w.name);
    setWalletCurrency(w.currency);
    const hasDec = Math.round(Math.abs(w.balance) * 100) % 100 !== 0;
    setWalletBalanceStr(
      w.balance < 0
        ? '0'
        : formatNumberVE(w.balance, hasDec || w.currency === 'USD' ? 2 : 0)
    );
    setWalletIcon(w.icon);
    setWalletError(null);
    setWalletModalOpen(true);
  };

  const handleSaveWallet = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = walletName.trim();
    if (!cleanName) {
      setWalletError('Ingresa un nombre para la billetera');
      return;
    }
    const desiredBalance = parseFormattedAmount(walletBalanceStr);
    if (editingWallet) {
      const deltaFromTransactions =
        editingWallet.balance - editingWallet.initialBalance;
      const nextInitial = desiredBalance - deltaFromTransactions;
      onUpdateWallet(editingWallet.id, {
        name: cleanName,
        currency: walletCurrency,
        initialBalance: nextInitial,
        icon: walletIcon,
      });
    } else {
      onAddWallet({
        name: cleanName,
        currency: walletCurrency,
        initialBalance: desiredBalance,
        icon: walletIcon,
      });
    }
    setWalletModalOpen(false);
  };

  const computeToAmount = (
    fromVal: number,
    rateVal: number,
    fromCurr: InputCurrency,
    toCurr: InputCurrency
  ): number => {
    if (fromVal <= 0) return 0;
    if (fromCurr === toCurr) return fromVal;
    if (rateVal <= 0) return 0;
    if (fromCurr === 'VES' && toCurr === 'USD') {
      return Math.round((fromVal / rateVal) * 100) / 100;
    }
    return Math.round(fromVal * rateVal * 100) / 100;
  };

  const openTransferModal = (presetFromId?: string) => {
    const first = presetFromId || wallets[0]?.id || '';
    const second =
      wallets.find((w) => w.id !== first)?.id || wallets[0]?.id || '';
    setFromWalletId(first);
    setToWalletId(second);
    setFromAmountStr('0');
    setToAmountStr('0');
    setRateStr(formatNumberVE(bcvRate || 36.5, 2));
    setTransferNote('');
    setTransferDate(getOffsetISODate(0));
    setTransferError(null);
    setTransferModalOpen(true);
  };

  const handleFromAmountChange = (raw: string) => {
    const formatted = normalizeInputAmount(raw);
    setFromAmountStr(formatted);
    if (transferError) setTransferError(null);
    if (!fromWallet || !toWallet) return;
    const fVal = parseFormattedAmount(formatted);
    const rVal = parseFormattedAmount(rateStr);
    const nextTo = computeToAmount(
      fVal,
      rVal,
      fromWallet.currency,
      toWallet.currency
    );
    setToAmountStr(
      nextTo > 0
        ? formatNumberVE(nextTo, toWallet.currency === 'USD' ? 2 : 0)
        : '0'
    );
  };

  const handleRateChange = (raw: string) => {
    const formatted = normalizeInputAmount(raw);
    setRateStr(formatted);
    if (transferError) setTransferError(null);
    if (!fromWallet || !toWallet || fromWallet.currency === toWallet.currency)
      return;
    const fVal = parseFormattedAmount(fromAmountStr);
    const rVal = parseFormattedAmount(formatted);
    const nextTo = computeToAmount(
      fVal,
      rVal,
      fromWallet.currency,
      toWallet.currency
    );
    setToAmountStr(
      nextTo > 0
        ? formatNumberVE(nextTo, toWallet.currency === 'USD' ? 2 : 0)
        : '0'
    );
  };

  const handleToAmountChange = (raw: string) => {
    const formatted = normalizeInputAmount(raw);
    setToAmountStr(formatted);
    if (transferError) setTransferError(null);
    if (!fromWallet || !toWallet || fromWallet.currency === toWallet.currency)
      return;
    const fVal = parseFormattedAmount(fromAmountStr);
    const tVal = parseFormattedAmount(formatted);
    if (fVal > 0 && tVal > 0) {
      const effectiveRate =
        fromWallet.currency === 'VES' ? fVal / tVal : tVal / fVal;
      setRateStr(formatNumberVE(effectiveRate, 2));
    }
  };

  const handleSwapWallets = () => {
    if (!fromWallet || !toWallet) return;
    const prevFrom = fromWallet.id;
    const prevTo = toWallet.id;
    setFromWalletId(prevTo);
    setToWalletId(prevFrom);
    const fVal = parseFormattedAmount(fromAmountStr);
    const rVal = parseFormattedAmount(rateStr);
    const nextTo = computeToAmount(
      fVal,
      rVal,
      toWallet.currency,
      fromWallet.currency
    );
    setToAmountStr(
      nextTo > 0
        ? formatNumberVE(nextTo, fromWallet.currency === 'USD' ? 2 : 0)
        : '0'
    );
  };

  const handleConfirmTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromWallet || !toWallet || fromWallet.id === toWallet.id) {
      setTransferError('Elige dos billeteras distintas');
      return;
    }
    const fVal = parseFormattedAmount(fromAmountStr);
    const tVal = isCrossCurrency
      ? parseFormattedAmount(toAmountStr)
      : fVal;
    if (fVal <= 0 || tVal <= 0) {
      setTransferError('Ingresa un monto mayor a 0');
      return;
    }
    const rVal = isCrossCurrency ? parseFormattedAmount(rateStr) : undefined;
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(transferDate)
      ? transferDate
      : getOffsetISODate(0);
    const defaultNote = isCrossCurrency
      ? `Cambio ${fromWallet.name} → ${toWallet.name}`
      : `${fromWallet.name} → ${toWallet.name}`;
    onAddTransfer({
      fromWalletId: fromWallet.id,
      toWalletId: toWallet.id,
      fromAmount: fVal,
      toAmount: tVal,
      exchangeRate: rVal,
      note: transferNote.trim() || defaultNote,
      isoDate: iso,
    });
    setTransferModalOpen(false);
  };

  const walletToneBadge = (tone: WalletAccount['tone']) => {
    if (tone === 'income') {
      return 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg';
    }
    if (tone === 'saving') {
      return 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg';
    }
    if (tone === 'butter') {
      return 'bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg';
    }
    return 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';
  };

  const renderMainContent = () => (
    <>
      {/* Hero Consolidated Totals */}
      <section
        aria-label="Resumen de billeteras"
        className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-center">
          <div className="md:col-span-7 flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Total en tus billeteras
            </span>
            <div className="flex flex-wrap items-baseline gap-gutter-sm">
              <span className="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatUSDAmount(totals.totalUsd, hideAmounts)}
              </span>
              <span className="font-mono text-headline-md text-income-fg dark:text-dark-income-fg tabular-nums">
                ≈ {formatCurrency(totals.totalBs, currency, hideAmounts)}
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              En Bs.: {formatCurrency(totals.vesNative, currency, hideAmounts)}{' '}
              · En USD: {formatUSDAmount(totals.usdNative, hideAmounts)}
            </p>
          </div>

          <div className="md:col-span-5 flex flex-wrap sm:flex-nowrap gap-gutter-xs justify-start md:justify-end">
            <button
              type="button"
              disabled={wallets.length < 2}
              onClick={() => openTransferModal()}
              className="flex-1 md:flex-initial min-h-[44px] inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container dark:hover:text-dark-on-primary-container transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <MaterialIcon name="currency_exchange" size={18} />
              <span>Transferir o cambiar</span>
            </button>
          </div>
        </div>
      </section>

      {/* Wallet Cards */}
      <section className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
            Tus cuentas y billeteras
          </h2>
          <button
            type="button"
            onClick={openNewWalletModal}
            className="min-h-[36px] inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap cursor-pointer"
          >
            <MaterialIcon name="add" size={16} />
            <span>Nueva billetera</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          {wallets.map((w) => {
            const badgeCls = walletToneBadge(w.tone);
            const secondaryEq =
              w.currency === 'USD'
                ? formatCurrency(w.equivalentBs, currency, hideAmounts)
                : formatUSDAmount(w.equivalentUsd, hideAmounts);
            return (
              <article
                key={w.id}
                className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md"
              >
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <span
                      className={`w-10 h-10 shrink-0 rounded-full inline-flex items-center justify-center ${badgeCls}`}
                    >
                      <MaterialIcon name={w.icon} size={20} />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {w.name}
                      </h3>
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Cuenta en {w.currency === 'USD' ? 'Dólares ($)' : 'Bolívares (Bs.)'} ·{' '}
                        {w.movementsCount}{' '}
                        {w.movementsCount === 1 ? 'mov.' : 'movs.'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditWalletModal(w)}
                    aria-label={`Editar ${w.name}`}
                    className="w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
                  >
                    <MaterialIcon name="edit" size={16} />
                  </button>
                </div>

                <div className="flex flex-col gap-0.5">
                  <span
                    className={`font-display text-headline-lg tabular-nums ${
                      w.balance < 0
                        ? 'text-light-error dark:text-dark-error'
                        : 'text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {formatWalletAmount(w.balance, w.currency, hideAmounts)}
                  </span>
                  <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    ≈ {secondaryEq}
                  </span>
                </div>

                <div className="flex items-center gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
                  <button
                    type="button"
                    disabled={wallets.length < 2}
                    onClick={() => openTransferModal(w.id)}
                    className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <MaterialIcon name="swap_horiz" size={16} />
                    <span>Transferir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditWalletModal(w)}
                    className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <MaterialIcon name="tune" size={15} />
                    <span>Ajustar saldo</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Transfers & Currency Exchanges History */}
      <section className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
            Transferencias y cambios de moneda
          </h2>
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No cuentan como gastos ni ingresos
          </span>
        </div>

        <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
          {transfers.length === 0 ? (
            <div className="p-gutter-lg flex flex-col items-center text-center gap-gutter-xs">
              <MaterialIcon
                name="currency_exchange"
                size={28}
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
              />
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Sin transferencias registradas
              </span>
              <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
                Cuando cambies bolívares a dólares o pases saldo entre tus cuentas, regístralo aquí para mantener exacto el balance de cada billetera.
              </span>
            </div>
          ) : (
            transfers.map((tr) => {
              const from = walletById.get(tr.fromWalletId);
              const to = walletById.get(tr.toWalletId);
              const dateLabel = tr.isoDate
                ? formatDateGroupLabel(tr.isoDate)
                : tr.dateGroup;
              return (
                <div
                  key={tr.id}
                  className="p-gutter-md flex items-center justify-between gap-gutter-sm"
                >
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <span className="w-9 h-9 shrink-0 rounded-full bg-butter-bg dark:bg-dark-butter-bg text-butter-fg dark:text-dark-butter-fg inline-flex items-center justify-center">
                      <MaterialIcon name="swap_horiz" size={18} />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {from?.name || 'Cuenta'} → {to?.name || 'Cuenta'}
                      </span>
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {tr.note} · {dateLabel} · {tr.time}
                        {tr.exchangeRate
                          ? ` · Tasa ${formatBCVRate(tr.exchangeRate)}`
                          : ''}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-gutter-sm shrink-0">
                    <div className="flex flex-col items-end tabular-nums">
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        -{' '}
                        {formatWalletAmount(
                          tr.fromAmount,
                          from?.currency || 'VES',
                          hideAmounts
                        )}
                      </span>
                      <span className="font-mono text-mono-md font-semibold text-income-fg dark:text-dark-income-fg">
                        +{' '}
                        {formatWalletAmount(
                          tr.toAmount,
                          to?.currency || 'USD',
                          hideAmounts
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteTransfer(tr.id)}
                      aria-label="Eliminar transferencia"
                      className="w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-error-container hover:text-light-on-error-container dark:hover:bg-dark-error-container dark:hover:text-dark-on-error-container transition-colors cursor-pointer"
                    >
                      <MaterialIcon name="delete_outline" size={17} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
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
              Billeteras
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
              Billeteras y cambios
            </h1>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Saldos separados en bolívares y dólares · Tasa BCV:{' '}
              {formatBCVRate(bcvRate)}
            </span>
          </div>

          <button
            type="button"
            onClick={openNewWalletModal}
            className="min-h-[44px] inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-lg hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MaterialIcon name="add" size={18} />
            <span>Nueva billetera</span>
          </button>
        </header>

        {renderMainContent()}
      </section>

      {/* Modal: Crear / Editar Billetera */}
      {walletModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setWalletModalOpen(false)}
        >
          <form
            onSubmit={handleSaveWallet}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {editingWallet ? 'Editar billetera' : 'Nueva billetera'}
              </h3>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                aria-label="Cerrar"
                className="w-8 h-8 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
              >
                <MaterialIcon name="close" size={17} />
              </button>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Nombre de la cuenta
              </span>
              <input
                type="text"
                required
                value={walletName}
                onChange={(e) => {
                  setWalletName(e.target.value);
                  if (walletError) setWalletError(null);
                }}
                placeholder="Ej. Binance, Banesco, Caja chica"
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </label>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Moneda principal
              </span>
              <div className="grid grid-cols-2 gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container">
                {(['VES', 'USD'] as InputCurrency[]).map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => setWalletCurrency(curr)}
                    className={`py-gutter-xs rounded-full font-label text-label-sm cursor-pointer ${
                      walletCurrency === curr
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {curr === 'VES' ? 'Bolívares (Bs.)' : 'Dólares (US$)'}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {editingWallet ? 'Saldo actual' : 'Saldo inicial'} (
                {walletCurrency === 'USD' ? 'US$' : 'Bs.'})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={walletBalanceStr}
                onFocus={(e) => {
                  if (walletBalanceStr === '0') e.target.select();
                }}
                onChange={(e) =>
                  setWalletBalanceStr(normalizeInputAmount(e.target.value))
                }
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
              />
            </label>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Ícono
              </span>
              <div className="flex flex-wrap gap-gutter-xs">
                {WALLET_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setWalletIcon(ic)}
                    className={`w-10 h-10 rounded-full inline-flex items-center justify-center cursor-pointer ${
                      walletIcon === ic
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    <MaterialIcon name={ic} size={18} />
                  </button>
                ))}
              </div>
            </div>

            {walletError && (
              <div
                role="alert"
                className="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25 font-label text-label-sm text-center"
              >
                <MaterialIcon name="error" size={16} />
                <span>{walletError}</span>
              </div>
            )}

            <div className="flex items-center gap-gutter-xs pt-gutter-xs">
              {editingWallet && wallets.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteWallet(editingWallet.id);
                    setWalletModalOpen(false);
                  }}
                  className="min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-lg cursor-pointer"
                >
                  Eliminar
                </button>
              )}
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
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

      {/* Modal: Transferir o Cambiar Moneda */}
      {transferModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setTransferModalOpen(false)}
        >
          <form
            onSubmit={handleConfirmTransfer}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col">
                <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  {isCrossCurrency
                    ? 'Cambio de moneda'
                    : 'Transferencia entre cuentas'}
                </h3>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Mueve saldo sin contarlo como gasto
                </span>
              </div>
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                aria-label="Cerrar"
                className="w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
              >
                <MaterialIcon name="close" size={17} />
              </button>
            </div>

            {/* From -> To selectors */}
            <div className="flex items-end gap-gutter-xs">
              <label className="flex-1 flex flex-col gap-gutter-xs min-w-0">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Sale de
                </span>
                <select
                  value={fromWallet?.id || ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setFromWalletId(nextId);
                    if (nextId === toWalletId) {
                      const alt = wallets.find((w) => w.id !== nextId);
                      if (alt) setToWalletId(alt.id);
                    }
                  }}
                  className="w-full px-gutter-sm py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.currency === 'USD' ? '$' : 'Bs.'})
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={handleSwapWallets}
                aria-label="Intercambiar cuentas"
                className="w-10 h-10 shrink-0 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
              >
                <MaterialIcon name="swap_horiz" size={18} />
              </button>

              <label className="flex-1 flex flex-col gap-gutter-xs min-w-0">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Entra en
                </span>
                <select
                  value={toWallet?.id || ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setToWalletId(nextId);
                    const targetW = walletById.get(nextId);
                    if (fromWallet && targetW) {
                      const fVal = parseFormattedAmount(fromAmountStr);
                      const rVal = parseFormattedAmount(rateStr);
                      const nextTo = computeToAmount(
                        fVal,
                        rVal,
                        fromWallet.currency,
                        targetW.currency
                      );
                      setToAmountStr(
                        nextTo > 0
                          ? formatNumberVE(
                              nextTo,
                              targetW.currency === 'USD' ? 2 : 0
                            )
                          : '0'
                      );
                    }
                  }}
                  className="w-full px-gutter-sm py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {wallets
                    .filter((w) => w.id !== fromWallet?.id)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.currency === 'USD' ? '$' : 'Bs.'})
                      </option>
                    ))}
                </select>
              </label>
            </div>

            {fromWallet && (
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                Disponible en {fromWallet.name}:{' '}
                {formatWalletAmount(
                  fromWallet.balance,
                  fromWallet.currency,
                  hideAmounts
                )}
              </span>
            )}

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {isCrossCurrency
                  ? `Monto que sale (${fromWallet?.currency === 'USD' ? 'US$' : 'Bs.'})`
                  : `Monto (${fromWallet?.currency === 'USD' ? 'US$' : 'Bs.'})`}
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={fromAmountStr}
                onFocus={(e) => {
                  if (fromAmountStr === '0') e.target.select();
                }}
                onChange={(e) => handleFromAmountChange(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
              />
            </label>

            {isCrossCurrency && toWallet && (
              <div className="grid grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Tasa (Bs./US$)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={rateStr}
                    onChange={(e) => handleRateChange(e.target.value)}
                    className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Recibes ({toWallet.currency === 'USD' ? 'US$' : 'Bs.'})
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={toAmountStr}
                    onFocus={(e) => {
                      if (toAmountStr === '0') e.target.select();
                    }}
                    onChange={(e) => handleToAmountChange(e.target.value)}
                    className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums"
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Nota
                </span>
                <input
                  type="text"
                  value={transferNote}
                  onChange={(e) => setTransferNote(e.target.value)}
                  placeholder="Ej. Cambio divisa"
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Fecha
                </span>
                <input
                  type="date"
                  value={transferDate}
                  onChange={(e) => setTransferDate(e.target.value)}
                  className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface"
                />
              </label>
            </div>

            {transferError && (
              <div
                role="alert"
                className="flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25 font-label text-label-sm text-center"
              >
                <MaterialIcon name="error" size={16} />
                <span>{transferError}</span>
              </div>
            )}

            <div className="flex items-center gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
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
