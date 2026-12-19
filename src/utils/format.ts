import {
  CurrencyCode,
  InputCurrency,
  MovementType,
  Transaction,
} from '../types/ambar';

export const BS_PREFIX = 'Bs.';

export const MONTHS_TITLE = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
] as const;

export const MONTHS_FULL = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export function formatPeriodId(year: number, monthIndex: number): string {
  const safeIdx = ((monthIndex % 12) + 12) % 12;
  return `${MONTHS_TITLE[safeIdx]} ${year}`;
}

export function getYearPeriodId(year: number): string {
  return `Año ${year}`;
}

export function isYearPeriod(period: string): boolean {
  return /^Año\s+\d{4}$/i.test(period.trim());
}

export function parsePeriodId(period: string): {
  isYear: boolean;
  year: number;
  monthIndex: number | null;
} {
  const trimmed = period.trim();
  const yearMatch = trimmed.match(/^Año\s+(\d{4})$/i);
  if (yearMatch) {
    return {
      isYear: true,
      year: parseInt(yearMatch[1], 10),
      monthIndex: null,
    };
  }
  const monthMatch = trimmed.match(/^([A-Za-zÁÉÍÓÚáéíóúñÑ]+)\s+(\d{4})$/);
  if (monthMatch) {
    const abbr = monthMatch[1].slice(0, 3).toLowerCase();
    const idx = MONTHS_TITLE.findIndex((m) => m.toLowerCase() === abbr);
    if (idx !== -1) {
      return {
        isYear: false,
        year: parseInt(monthMatch[2], 10),
        monthIndex: idx,
      };
    }
  }
  const now = new Date();
  return {
    isYear: false,
    year: now.getFullYear(),
    monthIndex: now.getMonth(),
  };
}

export function getCurrentPeriodId(date = new Date()): string {
  return formatPeriodId(date.getFullYear(), date.getMonth());
}

export function shiftPeriod(period: string, delta: number): string {
  const parsed = parsePeriodId(period);
  if (parsed.isYear) {
    return getYearPeriodId(parsed.year + delta);
  }
  const d = new Date(parsed.year, (parsed.monthIndex ?? 0) + delta, 1);
  return formatPeriodId(d.getFullYear(), d.getMonth());
}

export function getPeriodDisplayLabel(period: string): string {
  const parsed = parsePeriodId(period);
  if (parsed.isYear) {
    return `Resumen anual ${parsed.year}`;
  }
  const monthName = MONTHS_FULL[parsed.monthIndex ?? 0];
  return `${monthName} ${parsed.year}`;
}

export function getRecentPeriods(
  count = 3,
  anchorPeriod = getCurrentPeriodId()
): string[] {
  const result: string[] = [];
  for (let i = 0; i < count; i += 1) {
    result.push(shiftPeriod(anchorPeriod, -i));
  }
  return result;
}

export function transactionMatchesPeriod(
  txPeriod: string,
  selectedPeriod: string
): boolean {
  const sel = parsePeriodId(selectedPeriod);
  if (sel.isYear) {
    const txP = parsePeriodId(txPeriod);
    return txP.year === sel.year;
  }
  return txPeriod.trim().toLowerCase() === selectedPeriod.trim().toLowerCase();
}

export const PERIODS: string[] = getRecentPeriods(3);

export function formatNumberVE(num: number, decimals = 0): string {
  const abs = Math.abs(num);
  const fixed = abs.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const withDots = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (decimals > 0 && decPart !== undefined) {
    return `${withDots},${decPart}`;
  }
  return withDots;
}

export function formatAmountInput(num: number): string {
  if (!Number.isFinite(num) || num <= 0) return '0';
  const hasDecimals = Math.round(num * 100) % 100 !== 0;
  return hasDecimals ? formatNumberVE(num, 2) : formatNumberVE(num, 0);
}

export function parseFormattedAmount(str: string): number {
  const trimmed = str.trim();
  if (!trimmed) return 0;
  // Support Venezuelan format (1.234,56) or raw digits
  const normalized = trimmed
    .replace(/[^\d,]/g, '')
    .replace(',', '.');
  const parsed = parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100) / 100;
}

export function formatCurrency(
  amount: number,
  _currency: CurrencyCode = 'VES',
  hideAmounts = false,
  peek = false
): string {
  if (hideAmounts && !peek) {
    return `${BS_PREFIX} •••••`;
  }
  const sign = amount < 0 ? '-' : '';
  const hasDecimals = Math.round(Math.abs(amount) * 100) % 100 !== 0;
  return `${sign}${BS_PREFIX} ${formatNumberVE(amount, hasDecimals ? 2 : 0)}`;
}

export function formatUSDAmount(
  usd: number,
  hideAmounts = false,
  peek = false
): string {
  if (hideAmounts && !peek) {
    return 'US$ •••••';
  }
  const sign = usd < 0 ? '-' : '';
  return `${sign}US$ ${formatNumberVE(usd, 2)}`;
}

export function formatUSD(
  amountBs: number,
  bcvRate: number,
  hideAmounts = false,
  peek = false
): string {
  if (hideAmounts && !peek) {
    return 'US$ •••••';
  }
  if (!bcvRate || bcvRate <= 0) return 'US$ 0,00';
  const usd = amountBs / bcvRate;
  return formatUSDAmount(usd, false, true);
}

export function formatWalletAmount(
  amount: number,
  currency: InputCurrency,
  hideAmounts = false,
  peek = false
): string {
  if (currency === 'USD') {
    return formatUSDAmount(amount, hideAmounts, peek);
  }
  return formatCurrency(amount, 'VES', hideAmounts, peek);
}

export function getTransactionUSD(
  tx: Pick<Transaction, 'amount' | 'usdAmount' | 'bcvRateAtTx'>,
  fallbackBcvRate: number
): number {
  if (typeof tx.usdAmount === 'number' && Number.isFinite(tx.usdAmount)) {
    return tx.usdAmount;
  }
  const rate =
    tx.bcvRateAtTx && tx.bcvRateAtTx > 0 ? tx.bcvRateAtTx : fallbackBcvRate;
  if (!rate || rate <= 0) return 0;
  return Math.round((tx.amount / rate) * 100) / 100;
}

export function formatTransactionUSD(
  tx: Pick<Transaction, 'amount' | 'usdAmount' | 'bcvRateAtTx'>,
  fallbackBcvRate: number,
  hideAmounts = false,
  peek = false
): string {
  if (hideAmounts && !peek) {
    return 'US$ •••••';
  }
  return formatUSDAmount(getTransactionUSD(tx, fallbackBcvRate), false, true);
}

export function formatBCVRate(rate: number): string {
  return `${BS_PREFIX} ${formatNumberVE(rate, 2)}`;
}

export function formatSignedMovement(
  amount: number,
  type: MovementType,
  _currency: CurrencyCode = 'VES',
  hideAmounts = false,
  peek = false
): string {
  if (hideAmounts && !peek) {
    if (type === 'ingreso') return `+ ${BS_PREFIX} •••••`;
    if (type === 'ahorro') return `→ ${BS_PREFIX} •••••`;
    return `- ${BS_PREFIX} •••••`;
  }
  const hasDecimals = Math.round(Math.abs(amount) * 100) % 100 !== 0;
  const numStr = formatNumberVE(amount, hasDecimals ? 2 : 0);
  if (type === 'ingreso') return `+ ${BS_PREFIX} ${numStr}`;
  if (type === 'ahorro') return `→ ${BS_PREFIX} ${numStr}`;
  return `- ${BS_PREFIX} ${numStr}`;
}

export const CATEGORY_ICONS: Record<string, string> = {
  Comida: 'restaurant',
  Transporte: 'directions_bus',
  Hogar: 'home',
  Café: 'local_cafe',
  Salud: 'favorite',
  Sueldo: 'payments',
  Freelance: 'laptop_mac',
  Venta: 'storefront',
  Reembolso: 'undo',
  'Fondo emergencia': 'shield',
  Emergencia: 'shield',
  Viaje: 'flight_takeoff',
  'Viaje verano': 'flight_takeoff',
  Casa: 'cottage',
  'Ahorro libre': 'savings',
};

export function getCategoryIcon(category: string, type: MovementType): string {
  if (CATEGORY_ICONS[category]) return CATEGORY_ICONS[category];
  if (type === 'ingreso') return 'payments';
  if (type === 'ahorro') return 'savings';
  return 'receipt_long';
}

export const MONTHS_SHORT = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

export function toLocalISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getOffsetISODate(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return toLocalISODate(d);
}

export function formatDateGroupLabel(iso: string): string {
  const [yStr, mStr, dStr] = iso.split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  const day = parseInt(dStr, 10);
  if (!y || !m || !day) return 'Hoy';
  const monthLabel = MONTHS_SHORT[m - 1] || '';
  const todayIso = getOffsetISODate(0);
  const yesterdayIso = getOffsetISODate(-1);
  if (iso === todayIso) return `Hoy · ${day} ${monthLabel}`;
  if (iso === yesterdayIso) return `Ayer · ${day} ${monthLabel}`;
  return `${day} ${monthLabel}`;
}

export function inferTransactionISODate(tx: Transaction): string {
  if (tx.isoDate && /^\d{4}-\d{2}-\d{2}$/.test(tx.isoDate)) {
    return tx.isoDate;
  }

  const periodYearMatch = tx.period.match(/(\d{4})/);
  const year = periodYearMatch
    ? parseInt(periodYearMatch[1], 10)
    : new Date().getFullYear();

  const dayMonthMatch = tx.dateGroup.match(
    /(\d{1,2})\s+(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)/i
  );
  if (dayMonthMatch) {
    const day = String(parseInt(dayMonthMatch[1], 10)).padStart(2, '0');
    const monthIdx = MONTHS_SHORT.indexOf(
      dayMonthMatch[2].toLowerCase() as (typeof MONTHS_SHORT)[number]
    );
    if (monthIdx !== -1) {
      const month = String(monthIdx + 1).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  }

  const lower = tx.dateGroup.toLowerCase();
  if (lower.startsWith('hoy')) return getOffsetISODate(0);
  if (lower.startsWith('ayer')) return getOffsetISODate(-1);
  return '0000-00-00';
}

export function compareTransactionsByDateDesc(
  a: Transaction,
  b: Transaction
): number {
  const dateA = inferTransactionISODate(a);
  const dateB = inferTransactionISODate(b);
  if (dateA !== dateB) {
    return dateB.localeCompare(dateA);
  }
  if (a.time !== b.time) {
    return b.time.localeCompare(a.time);
  }
  const tsA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
  const tsB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
  return tsB - tsA;
}

export function transactionsToCSV(
  transactions: Transaction[],
  bcvRate: number
): string {
  const headers = [
    'ID',
    'Período',
    'Fecha',
    'Hora',
    'Tipo',
    'Categoría',
    'Nota',
    'Monto (Bs.)',
    'Equivalente USD (BCV)',
    'Fijo',
  ];
  const escape = (val: string | number | boolean) =>
    `"${String(val).replace(/"/g, '""')}"`;
  const rows = [...transactions]
    .sort(compareTransactionsByDateDesc)
    .map((t) =>
      [
        t.id,
        t.period,
        t.isoDate || t.dateGroup,
        t.time,
        t.type,
        t.category,
        t.note,
        t.amount.toFixed(2),
        getTransactionUSD(t, bcvRate).toFixed(2),
        t.recurring ? 'Sí' : 'No',
      ]
        .map(escape)
        .join(',')
    );
  return [headers.join(','), ...rows].join('\n');
}

export function getDueBillUrgency(
  bill: { dueDay?: number; dueText: string },
  isPaid: boolean,
  todayDay = new Date().getDate()
): {
  status: 'paid' | 'overdue' | 'soon' | 'normal';
  daysLeft: number | null;
  label: string;
} {
  if (isPaid) {
    return { status: 'paid', daysLeft: null, label: 'Pagado este mes' };
  }

  let daysLeft: number | null = null;
  const text = bill.dueText.trim();

  if (typeof bill.dueDay === 'number' && bill.dueDay >= 1 && bill.dueDay <= 31) {
    daysLeft = bill.dueDay - todayDay;
  } else if (/\bhoy\b/i.test(text)) {
    daysLeft = 0;
  } else if (/mañana/i.test(text)) {
    daysLeft = 1;
  } else {
    const inDaysMatch = text.match(/(?:en|faltan)\s+(\d{1,2})\s+d[ií]a/i);
    if (inDaysMatch) {
      daysLeft = parseInt(inDaysMatch[1], 10);
    } else {
      const dayOfMonthMatch = text.match(/d[ií]a\s+(\d{1,2})/i);
      if (dayOfMonthMatch) {
        const parsedDay = parseInt(dayOfMonthMatch[1], 10);
        if (parsedDay >= 1 && parsedDay <= 31) {
          daysLeft = parsedDay - todayDay;
        }
      }
    }
  }

  if (daysLeft === null) {
    return { status: 'normal', daysLeft: null, label: text || 'Pendiente' };
  }

  if (daysLeft < 0) {
    const ago = Math.abs(daysLeft);
    return {
      status: 'overdue',
      daysLeft,
      label: `Venció hace ${ago} ${ago === 1 ? 'día' : 'días'}`,
    };
  }

  if (daysLeft === 0) {
    return { status: 'overdue', daysLeft: 0, label: 'Vence hoy' };
  }

  if (daysLeft <= 3) {
    return {
      status: 'soon',
      daysLeft,
      label:
        daysLeft === 1 ? 'Vence mañana' : `Faltan ${daysLeft} días`,
    };
  }

  return {
    status: 'normal',
    daysLeft,
    label: text || `Faltan ${daysLeft} días`,
  };
}

