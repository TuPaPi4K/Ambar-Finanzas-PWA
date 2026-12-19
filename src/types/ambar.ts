export type MovementType = 'gasto' | 'ingreso' | 'ahorro';

export type CurrencyCode = 'VES';

export type InputCurrency = 'VES' | 'USD';

export type PeriodId = string;

export type AppView =
  | 'resumen'
  | 'registro'
  | 'movimientos'
  | 'analisis'
  | 'billeteras'
  | 'deudas'
  | 'ahorros'
  | 'planificacion'
  | 'ajustes';

export interface WalletAccount {
  id: string;
  name: string;
  currency: InputCurrency;
  icon: string;
  initialBalance: number;
  tone: 'income' | 'saving' | 'butter' | 'expense';
}

export interface WalletBalanceItem extends WalletAccount {
  balance: number;
  equivalentBs: number;
  equivalentUsd: number;
  movementsCount: number;
}

export interface WalletTransfer {
  id: string;
  isoDate: string;
  dateGroup: string;
  time: string;
  fromWalletId: string;
  toWalletId: string;
  fromAmount: number;
  toAmount: number;
  exchangeRate?: number;
  note: string;
}

export interface Transaction {
  id: string;
  period: PeriodId;
  isoDate?: string;
  dateGroup: string;
  time: string;
  type: MovementType;
  category: string;
  note: string;
  amount: number;
  originalCurrency?: InputCurrency;
  originalAmount?: number;
  usdAmount?: number;
  bcvRateAtTx?: number;
  walletId?: string;
  icon: string;
  recurring: boolean;
}

export interface CategoryItem {
  id: string;
  name: string;
  icon: string;
  type: MovementType;
}

export interface SavingsGoal {
  id: string;
  name: string;
  saved: number;
  target: number;
  icon: string;
  tone: 'saving' | 'butter';
}

export type SavingsWithdrawalMode = 'usar' | 'liberar';

export interface SavingsWithdrawal {
  id: string;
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
  isoDate: string;
  dateGroup: string;
  time: string;
  period: PeriodId;
}

export interface SavingsBucket {
  key: string;
  name: string;
  icon: string;
  totalSaved: number;
  grossSaved: number;
  totalWithdrawn: number;
  periodSaved: number;
  movementsCount: number;
  withdrawalsCount: number;
  lastDateLabel: string | null;
  target: number;
  goalId: string | null;
  tone: 'saving' | 'butter';
  sharePct: number;
  targetPct: number;
  transactions: Transaction[];
  withdrawals: SavingsWithdrawal[];
}

export interface BudgetLimit {
  id: string;
  category: string;
  limit: number;
  icon: string;
  tone: 'expense' | 'butter' | 'income';
}

export interface FixedMovement {
  id: string;
  name: string;
  day: number;
  amount: number;
  type: MovementType;
  category: string;
  icon: string;
  active: boolean;
  defaultWalletId?: string;
  confirmedPeriods?: PeriodId[];
  dismissedPeriods?: PeriodId[];
}

export interface DueBill {
  id: string;
  name: string;
  dueText: string;
  dueDay?: number;
  amount: number;
  category: string;
  defaultWalletId?: string;
  icon: string;
  tone: 'butter' | 'expense';
  paidPeriods: PeriodId[];
}

export type DebtDirection = 'me_deben' | 'debo';

export interface DebtPayment {
  id: string;
  isoDate: string;
  dateGroup: string;
  time: string;
  amount: number;
  amountBs: number;
  amountUsd: number;
  walletId?: string;
  note: string;
}

export interface DebtItem {
  id: string;
  direction: DebtDirection;
  person: string;
  concept: string;
  currency: InputCurrency;
  totalAmount: number;
  paidAmount: number;
  bcvRateAtCreation?: number;
  isoDate: string;
  dueDateText?: string;
  settled: boolean;
  settledAt?: string;
  payments: DebtPayment[];
}

export interface AmbarSettings {
  darkMode: boolean;
  hideAmounts: boolean;
  currency: CurrencyCode;
}

export interface UserSession {
  isAuthenticated: boolean;
  name: string;
}

export interface AmbarState {
  session: UserSession;
  period: PeriodId;
  settings: AmbarSettings;
  transactions: Transaction[];
  wallets: WalletAccount[];
  transfers: WalletTransfer[];
  goals: SavingsGoal[];
  budgets: BudgetLimit[];
  fixedMovements: FixedMovement[];
  dueBills: DueBill[];
  debts: DebtItem[];
  savingsWithdrawals: SavingsWithdrawal[];
  categories: CategoryItem[];
}
