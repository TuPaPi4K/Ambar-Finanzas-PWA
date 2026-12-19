import React, { useEffect, useState } from 'react';
import { CurrencyCode, MovementType, WalletBalanceItem } from '../types/ambar';
import {
  formatSignedMovement,
  formatUSD,
  formatWalletAmount,
} from '../utils/format';
import { MaterialIcon } from './MaterialIcon';

interface WalletConfirmModalProps {
  open: boolean;
  title: string;
  itemName: string;
  amount: number;
  type: MovementType;
  currency: CurrencyCode;
  hideAmounts: boolean;
  bcvRate: number;
  wallets: WalletBalanceItem[];
  defaultWalletId?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: (walletId: string | undefined, saveAsDefault: boolean) => void;
}

export const WalletConfirmModal: React.FC<WalletConfirmModalProps> = ({
  open,
  title,
  itemName,
  amount,
  type,
  currency,
  hideAmounts,
  bcvRate,
  wallets,
  defaultWalletId,
  confirmLabel = 'Confirmar y registrar',
  onCancel,
  onConfirm,
}) => {
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [rememberDefault, setRememberDefault] = useState<boolean>(true);

  useEffect(() => {
    if (!open) return;
    if (defaultWalletId && wallets.some((w) => w.id === defaultWalletId)) {
      setSelectedWalletId(defaultWalletId);
    } else if (wallets.length > 0) {
      setSelectedWalletId(wallets[0].id);
    } else {
      setSelectedWalletId('');
    }
    setRememberDefault(true);
  }, [open, defaultWalletId, wallets]);

  if (!open) return null;

  const isIncome = type === 'ingreso';
  const amountBadgeCls =
    type === 'ingreso'
      ? 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
      : type === 'ahorro'
        ? 'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg'
        : 'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <div className="flex flex-col min-w-0">
            <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
              {title}
            </h3>
            <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {itemName}
            </span>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar"
            className="w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
          >
            <MaterialIcon name="close" size={17} />
          </button>
        </div>

        <div
          className={`rounded-lg p-gutter-sm flex items-center justify-between gap-gutter-sm ${amountBadgeCls}`}
        >
          <span className="font-label text-label-sm">
            {isIncome
              ? 'Entra a tu cuenta'
              : type === 'ahorro'
                ? 'Se aparta desde'
                : 'Sale de tu cuenta'}
          </span>
          <div className="flex flex-col items-end shrink-0">
            <span className="font-mono text-mono-md font-semibold tabular-nums">
              {formatSignedMovement(amount, type, currency, hideAmounts)}
            </span>
            <span className="font-mono text-[11px] opacity-80 tabular-nums">
              ≈ {formatUSD(amount, bcvRate, hideAmounts)}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {isIncome
              ? '¿En qué billetera entró el dinero?'
              : '¿De qué billetera salió el dinero?'}
          </span>

          <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto">
            {wallets.map((w) => {
              const selected = selectedWalletId === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setSelectedWalletId(w.id)}
                  className={`w-full text-left px-gutter-sm py-2 rounded-lg border flex items-center justify-between gap-gutter-sm transition-colors cursor-pointer ${
                    selected
                      ? 'bg-light-primary/10 dark:bg-dark-primary/15 border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                      : 'bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                  }`}
                >
                  <div className="flex items-center gap-gutter-xs min-w-0">
                    <span className="w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container-high">
                      <MaterialIcon name={w.icon} size={16} />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-title-md text-sm truncate">
                        {w.name}
                      </span>
                      <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        Saldo: {formatWalletAmount(w.balance, w.currency, hideAmounts)}
                      </span>
                    </div>
                  </div>
                  <MaterialIcon
                    name={
                      selected
                        ? 'radio_button_checked'
                        : 'radio_button_unchecked'
                    }
                    size={18}
                    className={
                      selected
                        ? 'text-light-primary dark:text-dark-primary shrink-0'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0'
                    }
                  />
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setSelectedWalletId('')}
              className={`w-full text-left px-gutter-sm py-2 rounded-lg border flex items-center justify-between gap-gutter-sm transition-colors cursor-pointer ${
                selectedWalletId === ''
                  ? 'bg-light-primary/10 dark:bg-dark-primary/15 border-light-primary dark:border-dark-primary text-light-on-surface dark:text-dark-on-surface'
                  : 'bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <span className="font-label text-label-sm">
                Sin vincular a billetera
              </span>
              <MaterialIcon
                name={
                  selectedWalletId === ''
                    ? 'radio_button_checked'
                    : 'radio_button_unchecked'
                }
                size={18}
                className={
                  selectedWalletId === ''
                    ? 'text-light-primary dark:text-dark-primary shrink-0'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0'
                }
              />
            </button>
          </div>

          {selectedWalletId && (
            <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberDefault}
                onChange={(e) => setRememberDefault(e.target.checked)}
                className="w-4 h-4 accent-[#534372] cursor-pointer"
              />
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Usar esta billetera por defecto la próxima vez
              </span>
            </label>
          )}
        </div>

        <div className="flex items-center gap-gutter-xs">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-lg cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() =>
              onConfirm(selectedWalletId || undefined, rememberDefault)
            }
            className="flex-1 min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
