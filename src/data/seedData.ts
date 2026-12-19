import { AmbarState, CategoryItem, WalletAccount } from '../types/ambar';
import { getCurrentPeriodId } from '../utils/format';

export const AMBAR_LOGO_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrBcY_ZB-c-4HH5GzYBdV2Tfk_VG4GJYTtlxiYA3keXwNqOm5Ov5D4ALA-HQJClO01BrqDiE2QM5OTGGhuz1TzM5Srbm760b-odc2EivQm68_7yqvW7nv1bFWwJzeRbuWPHI0rU-utgvuU-j30b2R09l9MGQ2im_ttC_DHwD8kfDOWKEi4iAxKDTFWUj2m-QS93vRPoyCfThI2FfHsv2MJAQl1nCnVcsOeJ3ZxjRrj0vgR8EuSs';

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  { id: 'cat-comida', name: 'Comida', icon: 'restaurant', type: 'gasto' },
  { id: 'cat-transporte', name: 'Transporte', icon: 'directions_bus', type: 'gasto' },
  { id: 'cat-hogar', name: 'Hogar', icon: 'home', type: 'gasto' },
  { id: 'cat-cafe', name: 'Café', icon: 'local_cafe', type: 'gasto' },
  { id: 'cat-salud', name: 'Salud', icon: 'favorite', type: 'gasto' },
  { id: 'cat-sueldo', name: 'Sueldo', icon: 'payments', type: 'ingreso' },
  { id: 'cat-freelance', name: 'Freelance', icon: 'laptop_mac', type: 'ingreso' },
  { id: 'cat-venta', name: 'Venta', icon: 'storefront', type: 'ingreso' },
  { id: 'cat-reembolso', name: 'Reembolso', icon: 'undo', type: 'ingreso' },
  { id: 'cat-emergencia', name: 'Fondo emergencia', icon: 'shield', type: 'ahorro' },
  { id: 'cat-viaje', name: 'Viaje', icon: 'flight_takeoff', type: 'ahorro' },
  { id: 'cat-casa', name: 'Casa', icon: 'cottage', type: 'ahorro' },
  { id: 'cat-ahorro-libre', name: 'Ahorro libre', icon: 'savings', type: 'ahorro' },
];

export const DEFAULT_WALLETS: WalletAccount[] = [
  {
    id: 'wal-banco-bs',
    name: 'Pago Móvil / Banco',
    currency: 'VES',
    icon: 'account_balance',
    initialBalance: 0,
    tone: 'income',
  },
  {
    id: 'wal-efectivo-usd',
    name: 'Efectivo $',
    currency: 'USD',
    icon: 'payments',
    initialBalance: 0,
    tone: 'saving',
  },
  {
    id: 'wal-digital-usd',
    name: 'Zelle / Digital',
    currency: 'USD',
    icon: 'currency_exchange',
    initialBalance: 0,
    tone: 'butter',
  },
];

export const INITIAL_AMBAR_STATE: AmbarState = {
  session: {
    isAuthenticated: true,
    name: 'Usuario',
  },
  period: getCurrentPeriodId(),
  settings: {
    darkMode: false,
    hideAmounts: false,
    currency: 'VES',
  },
  transactions: [],
  wallets: DEFAULT_WALLETS,
  transfers: [],
  goals: [],
  budgets: [],
  fixedMovements: [],
  dueBills: [],
  debts: [],
  savingsWithdrawals: [],
  categories: DEFAULT_CATEGORIES,
};
