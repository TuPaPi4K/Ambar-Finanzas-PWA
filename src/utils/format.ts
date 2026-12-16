import { CurrencyCode, MovementType, Transaction } from '../types/ambar';

export const BS_PREFIX = 'Bs.';

export const PERIODS: ('Dic 2026' | 'Nov 2026' | 'Oct 2026')[] = [
  'Dic 2026',
  'Nov 2026',
  'Oct 2026',
];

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
  const sign = usd < 0 ? '-' : '';
  return `${sign}US$ ${formatNumberVE(usd, 2)}`;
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
  const rows = transactions.map((t) =>
    [
      t.id,
      t.period,
      t.dateGroup,
      t.time,
      t.type,
      t.category,
      t.note,
      t.amount.toFixed(2),
      bcvRate > 0 ? (t.amount / bcvRate).toFixed(2) : '0.00',
      t.recurring ? 'Sí' : 'No',
    ]
      .map(escape)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}
