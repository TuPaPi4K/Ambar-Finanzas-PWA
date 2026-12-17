export type MovementType = 'gasto' | 'ingreso' | 'ahorro';

export type CurrencyCode = 'VES';

export type PeriodId = 'Dic 2026' | 'Nov 2026' | 'Oct 2026';

export type AppView =
  | 'resumen'
  | 'registro'
  | 'movimientos'
  | 'ahorros'
  | 'planificacion'
  | 'ajustes';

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

export interface SavingsBucket {
  key: string;
  name: string;
  icon: string;
  totalSaved: number;
  periodSaved: number;
  movementsCount: number;
  lastDateLabel: string | null;
  target: number;
  goalId: string | null;
  tone: 'saving' | 'butter';
  sharePct: number;
  targetPct: number;
  transactions: Transaction[];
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
}

export interface DueBill {
  id: string;
  name: string;
  dueText: string;
  amount: number;
  category: string;
  icon: string;
  tone: 'butter' | 'expense';
  paidPeriods: PeriodId[];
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
  goals: SavingsGoal[];
  budgets: BudgetLimit[];
  fixedMovements: FixedMovement[];
  dueBills: DueBill[];
  categories: CategoryItem[];
}
