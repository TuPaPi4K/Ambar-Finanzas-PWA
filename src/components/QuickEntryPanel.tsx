import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BudgetLimit,
  CategoryItem,
  CurrencyCode,
  InputCurrency,
  MovementType,
  SavingsGoal,
  WalletBalanceItem,
} from '../types/ambar';
import {
  BS_PREFIX,
  formatBCVRate,
  formatCurrency,
  formatDateGroupLabel,
  formatNumberVE,
  formatUSD,
  formatUSDAmount,
  formatWalletAmount,
  getOffsetISODate,
  parseFormattedAmount,
} from '../utils/format';
import { AmbarLogo } from './AmbarLogo';
import { CategoryEditorModal } from './CategoryEditorModal';
import { MaterialIcon } from './MaterialIcon';

interface QuickEntryPanelProps {
  variant: 'compact' | 'full';
  currency: CurrencyCode;
  hideAmounts: boolean;
  darkMode: boolean;
  bcvRate: number;
  categories: CategoryItem[];
  budgets: (BudgetLimit & { spent: number; pct: number })[];
  goals: SavingsGoal[];
  wallets?: WalletBalanceItem[];
  onToggleDarkMode?: () => void;
  onNavigateResumen?: () => void;
  onAddCategory?: (input: {
    name: string;
    icon: string;
    type: MovementType;
  }) => void;
  onUpdateCategory?: (id: string, patch: { name: string; icon: string }) => void;
  onDeleteCategory?: (id: string) => void;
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
}

const TYPE_CONFIG: Record<
  MovementType,
  {
    label: string;
    eyebrow: string;
    cta: string;
    heading: string;
    tabClass: string;
    chipSelectedClass: string;
    items: { name: string; icon: string }[];
  }
> = {
  gasto: {
    label: 'Gasto',
    eyebrow: 'Ingrese el monto',
    cta: 'Guardar gasto',
    heading: 'Categoría',
    tabClass:
      'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg',
    chipSelectedClass:
      'bg-expense-bg dark:bg-dark-expense-bg text-expense-fg dark:text-dark-expense-fg border-light-secondary-container dark:border-dark-outline-variant',
    items: [
      { name: 'Comida', icon: 'restaurant' },
      { name: 'Transporte', icon: 'directions_bus' },
      { name: 'Hogar', icon: 'home' },
      { name: 'Café', icon: 'local_cafe' },
      { name: 'Salud', icon: 'favorite' },
    ],
  },
  ingreso: {
    label: 'Ingreso',
    eyebrow: 'Ingrese el monto',
    cta: 'Registrar ingreso',
    heading: 'Origen',
    tabClass:
      'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg',
    chipSelectedClass:
      'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg border-income-bg dark:border-dark-income-bg',
    items: [
      { name: 'Sueldo', icon: 'payments' },
      { name: 'Freelance', icon: 'laptop_mac' },
      { name: 'Venta', icon: 'storefront' },
      { name: 'Reembolso', icon: 'undo' },
    ],
  },
  ahorro: {
    label: 'Ahorro',
    eyebrow: 'Ingrese el monto',
    cta: 'Sumar al ahorro',
    heading: 'Destino del ahorro',
    tabClass:
      'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg',
    chipSelectedClass:
      'bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg border-light-primary-container dark:border-dark-outline-variant',
    items: [
      { name: 'Fondo emergencia', icon: 'shield' },
      { name: 'Viaje', icon: 'flight_takeoff' },
      { name: 'Casa', icon: 'cottage' },
      { name: 'Ahorro libre', icon: 'savings' },
    ],
  },
};

export const QuickEntryPanel: React.FC<QuickEntryPanelProps> = ({
  variant,
  currency,
  hideAmounts,
  darkMode,
  bcvRate,
  categories,
  goals,
  wallets = [],
  onToggleDarkMode,
  onNavigateResumen,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onSaveMovement,
}) => {
  const [type, setType] = useState<MovementType>('gasto');
  const [category, setCategory] = useState<string>('Comida');
  const [inputCurrency, setInputCurrency] = useState<InputCurrency>('VES');
  const [selectedWalletId, setSelectedWalletId] = useState<string>(
    () => wallets[0]?.id || ''
  );
  const [amountStr, setAmountStr] = useState<string>('0');
  const [note, setNote] = useState<string>('');
  const [recurring, setRecurring] = useState<boolean>(false);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getOffsetISODate(0)
  );
  const [isDateModalOpen, setIsDateModalOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<{
    msg: string;
    tone: 'success' | 'error';
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [isEditingCats, setIsEditingCats] = useState<boolean>(false);
  const [catModalOpen, setCatModalOpen] = useState<boolean>(false);
  const [editingCat, setEditingCat] = useState<CategoryItem | null>(null);

  const showToast = (
    msg: string,
    tone: 'success' | 'error' = 'success',
    duration = 2400
  ) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ msg, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, duration);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const dateGroupLabel = useMemo(
    () => formatDateGroupLabel(selectedDate),
    [selectedDate]
  );
  const dateChipLabel = useMemo(
    () =>
      dateGroupLabel
        .replace('Hoy · ', 'Hoy, ')
        .replace('Ayer · ', 'Ayer, '),
    [dateGroupLabel]
  );

  const cfg = TYPE_CONFIG[type];
  const customForType = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );
  const activeItems: CategoryItem[] = useMemo(() => {
    if (customForType.length > 0) return customForType;
    return cfg.items.map((item) => ({
      id: `fallback-${type}-${item.name}`,
      name: item.name,
      icon: item.icon,
      type,
    }));
  }, [customForType, cfg.items, type]);

  const canCustomizeCats = Boolean(
    onAddCategory && onUpdateCategory && onDeleteCategory
  );

  const openNewCatModal = () => {
    setEditingCat(null);
    setCatModalOpen(true);
  };

  const openEditCatModal = (item: CategoryItem) => {
    setEditingCat(item);
    setCatModalOpen(true);
  };

  const handleSaveCategoryModal = (data: { name: string; icon: string }) => {
    if (editingCat && onUpdateCategory) {
      onUpdateCategory(editingCat.id, data);
      if (category === editingCat.name) {
        setCategory(data.name);
      }
      showToast(`Categoría "${data.name}" actualizada`, 'success', 2200);
    } else if (onAddCategory) {
      const duplicate = customForType.some(
        (c) => c.name.toLowerCase() === data.name.toLowerCase()
      );
      if (duplicate) {
        showToast('Ya existe una categoría con ese nombre', 'error', 2200);
        return;
      }
      onAddCategory({ name: data.name, icon: data.icon, type });
      setCategory(data.name);
      showToast(`Categoría "${data.name}" agregada`, 'success', 2200);
    }
    setCatModalOpen(false);
  };

  const handleDeleteCategoryModal = (id: string) => {
    if (!onDeleteCategory) return;
    onDeleteCategory(id);
    setCatModalOpen(false);
    showToast('Categoría eliminada', 'success', 2200);
  };

  useEffect(() => {
    if (
      wallets.length > 0 &&
      selectedWalletId !== '' &&
      !wallets.some((w) => w.id === selectedWalletId)
    ) {
      setSelectedWalletId(wallets[0].id);
    } else if (wallets.length > 0 && selectedWalletId === '' && type !== 'ahorro') {
      setSelectedWalletId(wallets[0].id);
    }
  }, [wallets, selectedWalletId, type]);

  useEffect(() => {
    if (
      activeItems.length > 0 &&
      !activeItems.some((item) => item.name === category)
    ) {
      setCategory(activeItems[0].name);
    }
  }, [activeItems, category]);

  const parsedAmount = useMemo(
    () => parseFormattedAmount(amountStr),
    [amountStr]
  );

  const convertedBsAmount = useMemo(() => {
    if (inputCurrency === 'USD') {
      if (bcvRate <= 0) return 0;
      return Math.round(parsedAmount * bcvRate * 100) / 100;
    }
    return parsedAmount;
  }, [inputCurrency, parsedAmount, bcvRate]);

  const handleToggleInputCurrency = (nextCurr: InputCurrency) => {
    if (nextCurr === inputCurrency) return;
    if (parsedAmount > 0 && bcvRate > 0) {
      const converted =
        nextCurr === 'USD'
          ? Math.round((parsedAmount / bcvRate) * 100) / 100
          : Math.round(parsedAmount * bcvRate * 100) / 100;
      const hasDec = Math.round(converted * 100) % 100 !== 0;
      setAmountStr(
        formatNumberVE(converted, nextCurr === 'USD' || hasDec ? 2 : 0)
      );
    }
    setInputCurrency(nextCurr);
  };

  const handleSelectWallet = (wallet: WalletBalanceItem | null) => {
    if (!wallet) {
      setSelectedWalletId('');
      return;
    }
    setSelectedWalletId(wallet.id);
    if (parsedAmount === 0) {
      setInputCurrency(wallet.currency);
    }
  };

  const handleSelectType = (nextType: MovementType) => {
    setType(nextType);
    const nextCustom = categories.filter((c) => c.type === nextType);
    const nextItems =
      nextCustom.length > 0 ? nextCustom : TYPE_CONFIG[nextType].items;
    setCategory(nextItems[0].name);
  };

  const handleAmountChange = (raw: string) => {
    // Strip dots used as thousand separators and keep only digits + optional single comma
    let cleaned = raw.replace(/\./g, '').replace(/[^\d,]/g, '');
    const commaIdx = cleaned.indexOf(',');
    if (commaIdx !== -1) {
      const intRaw = cleaned.slice(0, commaIdx) || '0';
      const decRaw = cleaned
        .slice(commaIdx + 1)
        .replace(/,/g, '')
        .slice(0, 2);
      const intNum = parseInt(intRaw, 10) || 0;
      const formattedInt = formatNumberVE(intNum, 0);
      setAmountStr(`${formattedInt},${decRaw}`);
      return;
    }

    if (cleaned === '') {
      setAmountStr('0');
      return;
    }

    const num = parseInt(cleaned, 10) || 0;
    setAmountStr(formatNumberVE(num, 0));
  };

  const handleAmountFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    if (amountStr === '0') {
      e.target.select();
    }
  };

  const handleAmountBlur = () => {
    if (!amountStr.trim() || parseFormattedAmount(amountStr) === 0) {
      setAmountStr('0');
    }
  };

  const contextHint = useMemo(() => {
    if (type === 'gasto' || type === 'ingreso') {
      return null;
    }
    const matchingGoal = goals.find(
      (g) =>
        g.name.toLowerCase() === category.toLowerCase() ||
        (category === 'Viaje' && g.name.toLowerCase().includes('viaje')) ||
        (category === 'Fondo emergencia' &&
          g.name.toLowerCase().includes('emergencia'))
    );
    if (matchingGoal) {
      return `Llevas ${formatCurrency(matchingGoal.saved, currency, hideAmounts)} de ${formatCurrency(matchingGoal.target, currency, hideAmounts)}`;
    }
    return null;
  }, [type, category, goals, currency, hideAmounts]);

  const handleSave = () => {
    const rawAmount = parseFormattedAmount(amountStr);
    if (rawAmount <= 0) {
      showToast('Ingresa un monto mayor a 0', 'error', 2400);
      return;
    }

    if (inputCurrency === 'USD' && bcvRate <= 0) {
      showToast('Espera la tasa BCV para convertir a Bs.', 'error', 2400);
      return;
    }

    const amountBs =
      inputCurrency === 'USD'
        ? Math.round(rawAmount * bcvRate * 100) / 100
        : rawAmount;
    const usdAmount =
      inputCurrency === 'USD'
        ? rawAmount
        : bcvRate > 0
          ? Math.round((rawAmount / bcvRate) * 100) / 100
          : 0;

    onSaveMovement({
      type,
      amount: amountBs,
      category,
      note,
      dateGroup: dateGroupLabel,
      isoDate: selectedDate,
      recurring,
      originalCurrency: inputCurrency,
      originalAmount: rawAmount,
      usdAmount,
      bcvRateAtTx: bcvRate > 0 ? bcvRate : undefined,
      walletId: selectedWalletId || undefined,
    });

    const actionWord =
      type === 'gasto'
        ? 'Gasto'
        : type === 'ingreso'
          ? 'Ingreso'
          : 'Ahorro';
    const displaySaved =
      inputCurrency === 'USD'
        ? formatUSDAmount(rawAmount)
        : formatCurrency(amountBs, currency);
    showToast(`${actionWord}: ${displaySaved} en ${category}`, 'success', 2500);
    setAmountStr('0');
    setNote('');
  };

  const renderToastBanner = () =>
    toast ? (
      <div
        role={toast.tone === 'error' ? 'alert' : 'status'}
        className={`flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full font-label text-label-sm text-center ${
          toast.tone === 'error'
            ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error/25 dark:border-dark-error/25'
            : 'bg-income-bg dark:bg-dark-income-bg text-income-fg dark:text-dark-income-fg'
        }`}
      >
        <MaterialIcon
          name={toast.tone === 'error' ? 'error' : 'check_circle'}
          size={16}
        />
        <span>{toast.msg}</span>
      </div>
    ) : null;

  const renderDatePickerModal = () =>
    isDateModalOpen ? (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4"
        onClick={() => setIsDateModalOpen(false)}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-xs rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Elegir fecha
            </h3>
            <button
              type="button"
              onClick={() => setIsDateModalOpen(false)}
              aria-label="Cerrar"
              className="w-8 h-8 shrink-0 rounded-full inline-flex items-center justify-center bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer"
            >
              <MaterialIcon name="close" size={17} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-gutter-xs">
            <button
              type="button"
              onClick={() => {
                setSelectedDate(getOffsetISODate(0));
                setIsDateModalOpen(false);
              }}
              className={`min-h-[40px] rounded-full font-label text-label-sm cursor-pointer ${
                selectedDate === getOffsetISODate(0)
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface'
              }`}
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedDate(getOffsetISODate(-1));
                setIsDateModalOpen(false);
              }}
              className={`min-h-[40px] rounded-full font-label text-label-sm cursor-pointer ${
                selectedDate === getOffsetISODate(-1)
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface'
              }`}
            >
              Ayer
            </button>
          </div>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Otra fecha
            </span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface"
            />
          </label>

          <button
            type="button"
            onClick={() => setIsDateModalOpen(false)}
            className="w-full min-h-[44px] rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg cursor-pointer"
          >
            Listo
          </button>
        </div>
      </div>
    ) : null;

  if (variant === 'compact') {
    return (
      <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Registro rápido
          </h2>
          <button
            type="button"
            onClick={() => setIsDateModalOpen(true)}
            aria-label="Seleccionar fecha"
            className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MaterialIcon name="calendar_today" size={14} />
            <span>{dateChipLabel}</span>
          </button>
        </div>

        {/* Type Tabs */}
        <div
          role="tablist"
          aria-label="Tipo de movimiento"
          className="grid grid-cols-3 gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container"
        >
          {(['gasto', 'ingreso', 'ahorro'] as MovementType[]).map((t) => {
            const active = type === t;
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectType(t)}
                className={`py-gutter-xs px-gutter-sm rounded-full font-label text-label-lg transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                  active
                    ? TYPE_CONFIG[t].tabClass
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {TYPE_CONFIG[t].label}
              </button>
            );
          })}
        </div>

        {/* Amount Input — Toggle Bs. / USD, always 0 unless user enters an amount */}
        <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col items-center gap-gutter-xs">
          <div className="w-full flex items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {cfg.eyebrow}
            </span>
            <div
              role="group"
              aria-label="Moneda del monto"
              className="inline-flex p-0.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-low"
            >
              {(['VES', 'USD'] as InputCurrency[]).map((curr) => {
                const active = inputCurrency === curr;
                return (
                  <button
                    key={curr}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleInputCurrency(curr)}
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {curr === 'VES' ? 'Bs.' : 'US$'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-baseline justify-center gap-gutter-xs">
            <span className="font-headline text-headline-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {inputCurrency === 'USD' ? 'US$' : BS_PREFIX}
            </span>
            <input
              type="text"
              inputMode="decimal"
              aria-label={
                inputCurrency === 'USD'
                  ? 'Monto en dólares'
                  : 'Monto en bolívares'
              }
              value={amountStr}
              onChange={(e) => handleAmountChange(e.target.value)}
              onFocus={handleAmountFocus}
              onBlur={handleAmountBlur}
              className="w-40 text-center bg-transparent border-0 p-0 font-display text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums focus:ring-0 focus:outline-none"
            />
          </div>
          <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {inputCurrency === 'USD'
              ? `≈ ${formatCurrency(convertedBsAmount, currency)} · BCV ${formatBCVRate(bcvRate)}`
              : `≈ ${formatUSD(parsedAmount, bcvRate)} (BCV)`}
          </span>
        </div>

        {/* Categories — visual minimalist inline chips + inline customize */}
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {cfg.heading}
            </span>
            {canCustomizeCats && (
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={openNewCatModal}
                  aria-label="Agregar categoría"
                  className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full text-light-primary dark:text-dark-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MaterialIcon name="add" size={14} />
                  <span>Nueva</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingCats((v) => !v)}
                  className={`inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                    isEditingCats
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <MaterialIcon
                    name={isEditingCats ? 'check' : 'edit'}
                    size={13}
                  />
                  <span>{isEditingCats ? 'Listo' : 'Editar'}</span>
                </button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-gutter-xs">
            {activeItems.map((item) => {
              const selected = !isEditingCats && item.name === category;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    isEditingCats
                      ? openEditCatModal(item)
                      : setCategory(item.name)
                  }
                  className={`inline-flex items-center gap-1.5 px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                    isEditingCats
                      ? 'bg-light-surface-container-low dark:bg-dark-surface-container border border-dashed border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                      : selected
                        ? cfg.chipSelectedClass
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                  }`}
                >
                  <MaterialIcon name={item.icon} size={15} />
                  <span>{item.name}</span>
                  {isEditingCats && (
                    <MaterialIcon
                      name="edit"
                      size={12}
                      className="opacity-65"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Wallet Selector (compact) */}
        {wallets.length > 0 && (
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {type === 'ingreso'
                ? 'Recibido en'
                : type === 'ahorro'
                  ? 'Sale de (opcional)'
                  : 'Pagado desde'}
            </span>
            <div className="flex flex-wrap gap-gutter-xs">
              {wallets.map((w) => {
                const selected = selectedWalletId === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectWallet(w)}
                    className={`inline-flex items-center gap-1.5 px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                    }`}
                  >
                    <MaterialIcon name={w.icon} size={14} />
                    <span>{w.name}</span>
                    <span className="opacity-75 font-mono">
                      ({formatWalletAmount(w.balance, w.currency, hideAmounts)})
                    </span>
                  </button>
                );
              })}
              {type === 'ahorro' && (
                <button
                  type="button"
                  aria-pressed={selectedWalletId === ''}
                  onClick={() => handleSelectWallet(null)}
                  className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                    selectedWalletId === ''
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                  }`}
                >
                  Sin descontar
                </button>
              )}
            </div>
          </div>
        )}

        {/* Note & Recurring */}
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Nota opcional (ej. Almuerzo)"
          className="w-full px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
        />

        <div className="flex items-center justify-between px-gutter-sm py-gutter-xs">
          <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
            Repetir cada mes
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={recurring}
            aria-label="Repetir cada mes"
            onClick={() => setRecurring((r) => !r)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
              recurring
                ? 'bg-light-primary dark:bg-dark-primary'
                : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full transition-transform ${
                recurring
                  ? 'translate-x-6 bg-light-on-primary dark:bg-dark-on-primary'
                  : 'translate-x-1 bg-light-on-surface-variant dark:bg-dark-on-surface-variant'
              }`}
            />
          </button>
        </div>

        {renderToastBanner()}

        <button
          type="button"
          onClick={handleSave}
          className="w-full min-h-[44px] inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container dark:hover:text-dark-on-primary-container transition-colors cursor-pointer"
        >
          <MaterialIcon name="check" size={18} />
          <span>{cfg.cta}</span>
        </button>

        <CategoryEditorModal
          open={catModalOpen}
          type={type}
          editingCategory={editingCat}
          canDelete={customForType.length > 1}
          onClose={() => setCatModalOpen(false)}
          onSave={handleSaveCategoryModal}
          onDelete={handleDeleteCategoryModal}
        />

        {renderDatePickerModal()}
      </div>
    );
  }

  // Full Mobile Screen Mode (Registro_r_pido.html)
  return (
    <div className="w-full max-w-md mx-auto flex flex-col flex-1 justify-between gap-gutter-md">
      <header className="flex items-center justify-between gap-gutter-xs sm:gap-gutter-sm">
        <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm min-w-0">
          <button
            type="button"
            onClick={onNavigateResumen}
            aria-label="Ir al resumen del mes"
            className="inline-flex shrink-0 items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface transition-colors hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <MaterialIcon name="bar_chart" size={20} />
          </button>
          <AmbarLogo className="w-7 h-7" />
          <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
            Ambar
          </span>
        </div>

        <div className="flex items-center gap-gutter-xs shrink-0">
          <button
            type="button"
            onClick={() => setIsDateModalOpen(true)}
            aria-label="Seleccionar fecha"
            className="inline-flex shrink-0 items-center gap-1 min-h-[40px] px-2.5 sm:px-gutter-md py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm transition-colors hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high whitespace-nowrap cursor-pointer"
          >
            <MaterialIcon name="calendar_today" size={16} />
            <span>{dateChipLabel}</span>
          </button>

          {onToggleDarkMode && (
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
          )}
        </div>
      </header>

      <div className="flex flex-col gap-gutter-md flex-1">
        {/* Segmented Movement Type Tabs */}
        <div
          role="tablist"
          aria-label="Tipo de movimiento"
          className="grid grid-cols-3 gap-gutter-xs p-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container"
        >
          {(['gasto', 'ingreso', 'ahorro'] as MovementType[]).map((t) => {
            const active = type === t;
            return (
              <button
                key={t}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => handleSelectType(t)}
                className={`py-gutter-sm px-gutter-sm sm:px-gutter-md rounded-full font-label text-label-lg transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                  active
                    ? TYPE_CONFIG[t].tabClass
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {TYPE_CONFIG[t].label}
              </button>
            );
          })}
        </div>

        {/* Hero Amount Card — Toggle Bs. / USD, always 0 unless user types something */}
        <section className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col items-center gap-gutter-sm">
          <div className="w-full flex items-center justify-between gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {cfg.eyebrow}
            </span>
            <div
              role="group"
              aria-label="Moneda del monto"
              className="inline-flex p-0.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container"
            >
              {(['VES', 'USD'] as InputCurrency[]).map((curr) => {
                const active = inputCurrency === curr;
                return (
                  <button
                    key={curr}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleInputCurrency(curr)}
                    className={`min-h-[32px] px-3 py-1 rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    {curr === 'VES' ? 'Bs.' : 'US$'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-baseline justify-center gap-gutter-xs w-full">
            <span className="font-headline text-headline-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {inputCurrency === 'USD' ? 'US$' : BS_PREFIX}
            </span>
            <input
              type="text"
              inputMode="decimal"
              aria-label={
                inputCurrency === 'USD'
                  ? 'Monto en dólares'
                  : 'Monto en bolívares'
              }
              value={amountStr}
              onChange={(e) => handleAmountChange(e.target.value)}
              onFocus={handleAmountFocus}
              onBlur={handleAmountBlur}
              className="w-48 text-center bg-transparent border-0 p-0 font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface dark:text-dark-on-surface tabular-nums focus:ring-0 focus:outline-none"
            />
          </div>

          <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {inputCurrency === 'USD'
              ? `≈ ${formatCurrency(convertedBsAmount, currency)} · BCV ${formatBCVRate(bcvRate)}`
              : `≈ ${formatUSD(parsedAmount, bcvRate)} (BCV)`}
          </span>

          {contextHint && (
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-center pt-gutter-xs tabular-nums">
              {contextHint}
            </p>
          )}
        </section>

        {/* Category / Goal Chips */}
        <section className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-xs">
            <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
              {cfg.heading}
            </h2>
            {canCustomizeCats ? (
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={openNewCatModal}
                  aria-label="Agregar categoría"
                  className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full text-light-primary dark:text-dark-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MaterialIcon name="add" size={15} />
                  <span>Nueva</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingCats((v) => !v)}
                  className={`inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                    isEditingCats
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <MaterialIcon
                    name={isEditingCats ? 'check' : 'edit'}
                    size={14}
                  />
                  <span>{isEditingCats ? 'Listo' : 'Editar'}</span>
                </button>
              </div>
            ) : (
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Toca para elegir
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {activeItems.map((item) => {
              const selected = !isEditingCats && item.name === category;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() =>
                    isEditingCats
                      ? openEditCatModal(item)
                      : setCategory(item.name)
                  }
                  className={`inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-md py-gutter-sm rounded-full border font-label text-label-lg transition-colors duration-state-change whitespace-nowrap cursor-pointer ${
                    isEditingCats
                      ? 'bg-light-surface-container-low dark:bg-dark-surface-container border-dashed border-light-outline dark:border-dark-outline text-light-on-surface dark:text-dark-on-surface'
                      : selected
                        ? cfg.chipSelectedClass
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                  }`}
                >
                  <MaterialIcon name={item.icon} size={18} />
                  <span>{item.name}</span>
                  {isEditingCats && (
                    <MaterialIcon
                      name="edit"
                      size={14}
                      className="opacity-65"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Wallet Selector (full mobile) */}
        {wallets.length > 0 && (
          <section className="flex flex-col gap-gutter-sm">
            <h2 className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
              {type === 'ingreso'
                ? 'Recibido en'
                : type === 'ahorro'
                  ? 'Sale de (opcional)'
                  : 'Pagado desde'}
            </h2>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              {wallets.map((w) => {
                const selected = selectedWalletId === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectWallet(w)}
                    className={`inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-md py-gutter-sm rounded-full border font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
                    }`}
                  >
                    <MaterialIcon name={w.icon} size={17} />
                    <span>{w.name}</span>
                    <span className="opacity-80 font-mono tabular-nums">
                      ({formatWalletAmount(w.balance, w.currency, hideAmounts)})
                    </span>
                  </button>
                );
              })}
              {type === 'ahorro' && (
                <button
                  type="button"
                  aria-pressed={selectedWalletId === ''}
                  onClick={() => handleSelectWallet(null)}
                  className={`inline-flex items-center min-h-[44px] px-gutter-md py-gutter-sm rounded-full border font-label text-label-sm transition-colors whitespace-nowrap cursor-pointer ${
                    selectedWalletId === ''
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                      : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  Sin descontar
                </button>
              )}
            </div>
          </section>
        )}

        {/* Note & Recurring */}
        <section className="flex flex-col gap-gutter-sm">
          <label className="flex flex-col gap-gutter-xs w-full">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Nota opcional
            </span>
            <div className="relative flex items-center">
              <MaterialIcon
                name="edit_note"
                size={18}
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 pointer-events-none"
              />
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ej. Almuerzo del martes"
                className="w-full pl-10 pr-gutter-md py-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-body text-body-md placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </div>
          </label>

          <div className="flex items-center justify-between px-gutter-md py-gutter-sm rounded-md bg-light-surface-container dark:bg-dark-surface-container">
            <div className="flex items-center gap-gutter-sm">
              <MaterialIcon
                name="autorenew"
                size={18}
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
              />
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Repetir cada mes
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={recurring}
              aria-label="Repetir cada mes"
              onClick={() => setRecurring((r) => !r)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-state-change cursor-pointer ${
                recurring
                  ? 'bg-light-primary dark:bg-dark-primary'
                  : 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full transition-transform duration-state-change ${
                  recurring
                    ? 'translate-x-6 bg-light-on-primary dark:bg-dark-on-primary'
                    : 'translate-x-1 bg-light-on-surface-variant dark:bg-dark-on-surface-variant'
                }`}
              />
            </button>
          </div>
        </section>
      </div>

      {/* Bottom CTA */}
      <footer className="flex flex-col gap-gutter-sm pt-gutter-sm">
        {renderToastBanner()}

        <button
          type="button"
          onClick={handleSave}
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg transition-colors duration-state-change hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary active:opacity-90 cursor-pointer"
        >
          <MaterialIcon name="check" size={20} />
          <span>{cfg.cta}</span>
        </button>
      </footer>

      <CategoryEditorModal
        open={catModalOpen}
        type={type}
        editingCategory={editingCat}
        canDelete={customForType.length > 1}
        onClose={() => setCatModalOpen(false)}
        onSave={handleSaveCategoryModal}
        onDelete={handleDeleteCategoryModal}
      />

      {renderDatePickerModal()}
    </div>
  );
};
