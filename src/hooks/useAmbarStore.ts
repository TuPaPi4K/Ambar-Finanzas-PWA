import { useCallback, useEffect, useMemo, useState } from 'react';
import { INITIAL_AMBAR_STATE } from '../data/seedData';
import {
  AmbarState,
  BudgetLimit,
  CurrencyCode,
  FixedMovement,
  MovementType,
  PeriodId,
  SavingsGoal,
  Transaction,
} from '../types/ambar';
import { getCategoryIcon, PERIODS, transactionsToCSV } from '../utils/format';

const STORAGE_KEY = 'ambar_finance_ves_v1';

function loadInitialState(): AmbarState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_AMBAR_STATE;
    const parsed = JSON.parse(raw) as Partial<AmbarState>;
    if (!parsed || !Array.isArray(parsed.transactions)) {
      return INITIAL_AMBAR_STATE;
    }
    return {
      ...INITIAL_AMBAR_STATE,
      ...parsed,
      session: {
        ...INITIAL_AMBAR_STATE.session,
        ...(parsed.session || {}),
      },
      settings: {
        ...INITIAL_AMBAR_STATE.settings,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return INITIAL_AMBAR_STATE;
  }
}

export function useAmbarStore() {
  const [state, setState] = useState<AmbarState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const isDark = state.settings.darkMode;
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#26221E' : '#F7F3ED');
    }
  }, [state.settings.darkMode]);

  const periodTransactions = useMemo(
    () => state.transactions.filter((t) => t.period === state.period),
    [state.transactions, state.period]
  );

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let saving = 0;
    for (const tx of periodTransactions) {
      if (tx.type === 'ingreso') income += tx.amount;
      else if (tx.type === 'gasto') expense += tx.amount;
      else saving += tx.amount;
    }
    const available = income - expense - saving;
    const base = income > 0 ? income : 1;
    const expensePct = Math.min(100, Math.round((expense / base) * 100));
    const savingPct = Math.min(100, Math.round((saving / base) * 100));
    const freePct = income > 0 ? Math.max(0, Math.round((available / income) * 100)) : 0;

    return {
      income,
      expense,
      saving,
      available,
      expensePct,
      savingPct,
      freePct,
    };
  }, [periodTransactions]);

  const budgetUsage = useMemo(() => {
    const spentByCategory: Record<string, number> = {};
    for (const tx of periodTransactions) {
      if (tx.type === 'gasto') {
        spentByCategory[tx.category] =
          (spentByCategory[tx.category] || 0) + tx.amount;
      }
    }
    return state.budgets.map((b) => {
      const spent = spentByCategory[b.category] || 0;
      const pct = b.limit > 0 ? Math.min(100, Math.round((spent / b.limit) * 100)) : 0;
      return { ...b, spent, pct };
    });
  }, [periodTransactions, state.budgets]);

  const totalGoalsSaved = useMemo(
    () => state.goals.reduce((acc, g) => acc + g.saved, 0),
    [state.goals]
  );

  const login = useCallback((username: string) => {
    const clean = username.trim();
    setState((prev) => ({
      ...prev,
      session: {
        isAuthenticated: true,
        name: clean || 'Camila Vega',
      },
    }));
  }, []);

  const logout = useCallback(() => {
    setState((prev) => ({
      ...prev,
      session: {
        ...prev.session,
        isAuthenticated: false,
      },
    }));
  }, []);

  const setPeriod = useCallback((period: PeriodId) => {
    setState((prev) => ({ ...prev, period }));
  }, []);

  const cyclePeriod = useCallback(() => {
    setState((prev) => {
      const idx = PERIODS.indexOf(prev.period);
      const next = PERIODS[(idx + 1) % PERIODS.length];
      return { ...prev, period: next };
    });
  }, []);

  const toggleDarkMode = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, darkMode: !prev.settings.darkMode },
    }));
  }, []);

  const toggleHideAmounts = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, hideAmounts: !prev.settings.hideAmounts },
    }));
  }, []);

  const setCurrency = useCallback((currency: CurrencyCode) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, currency },
    }));
  }, []);

  const addMovement = useCallback(
    (input: {
      type: MovementType;
      amount: number;
      category: string;
      note: string;
      dateGroup: string;
      recurring: boolean;
    }) => {
      if (input.amount <= 0) return;
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const icon = getCategoryIcon(input.category, input.type);

      const newTx: Transaction = {
        id: `tx-${Date.now()}`,
        period: state.period,
        dateGroup: input.dateGroup,
        time,
        type: input.type,
        category: input.category,
        note: input.note.trim() || input.category,
        amount: input.amount,
        icon,
        recurring: input.recurring,
      };

      setState((prev) => {
        let nextGoals = prev.goals;
        if (input.type === 'ahorro') {
          nextGoals = prev.goals.map((g) => {
            const matches =
              g.name.toLowerCase() === input.category.toLowerCase() ||
              (input.category === 'Viaje' &&
                g.name.toLowerCase().includes('viaje')) ||
              (input.category === 'Fondo emergencia' &&
                g.name.toLowerCase().includes('emergencia'));
            return matches ? { ...g, saved: g.saved + input.amount } : g;
          });
        }

        let nextFixed = prev.fixedMovements;
        if (input.recurring) {
          const newFix: FixedMovement = {
            id: `fix-${Date.now()}`,
            name: input.note.trim() || input.category,
            day: now.getDate(),
            amount: input.amount,
            type: input.type,
            category: input.category,
            icon,
            active: true,
          };
          nextFixed = [newFix, ...prev.fixedMovements];
        }

        return {
          ...prev,
          transactions: [newTx, ...prev.transactions],
          goals: nextGoals,
          fixedMovements: nextFixed,
        };
      });
    },
    [state.period]
  );

  const updateMovement = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<Transaction, 'amount' | 'category' | 'note' | 'type' | 'recurring'>
      >
    ) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) => {
          if (tx.id !== id) return tx;
          const nextType = patch.type ?? tx.type;
          const nextCategory = patch.category ?? tx.category;
          return {
            ...tx,
            ...patch,
            icon: getCategoryIcon(nextCategory, nextType),
          };
        }),
      }));
    },
    []
  );

  const deleteMovement = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((tx) => tx.id !== id),
    }));
  }, []);

  const contributeGoal = useCallback(
    (goalId: string, amount: number) => {
      if (amount <= 0) return;
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;

      setState((prev) => {
        const goal = prev.goals.find((g) => g.id === goalId);
        if (!goal) return prev;
        const newTx: Transaction = {
          id: `tx-${Date.now()}`,
          period: prev.period,
          dateGroup: 'Hoy · 15 dic',
          time,
          type: 'ahorro',
          category: goal.name,
          note: `Aporte a ${goal.name}`,
          amount,
          icon: goal.icon,
          recurring: false,
        };
        return {
          ...prev,
          goals: prev.goals.map((g) =>
            g.id === goalId ? { ...g, saved: g.saved + amount } : g
          ),
          transactions: [newTx, ...prev.transactions],
        };
      });
    },
    []
  );

  const addGoal = useCallback(
    (input: Omit<SavingsGoal, 'id'>) => {
      setState((prev) => ({
        ...prev,
        goals: [...prev.goals, { ...input, id: `goal-${Date.now()}` }],
      }));
    },
    []
  );

  const addBudget = useCallback(
    (input: Omit<BudgetLimit, 'id'>) => {
      setState((prev) => ({
        ...prev,
        budgets: [...prev.budgets, { ...input, id: `bud-${Date.now()}` }],
      }));
    },
    []
  );

  const addFixed = useCallback(
    (input: Omit<FixedMovement, 'id' | 'active'>) => {
      setState((prev) => ({
        ...prev,
        fixedMovements: [
          ...prev.fixedMovements,
          { ...input, id: `fix-${Date.now()}`, active: true },
        ],
      }));
    },
    []
  );

  const toggleFixed = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      fixedMovements: prev.fixedMovements.map((f) =>
        f.id === id ? { ...f, active: !f.active } : f
      ),
    }));
  }, []);

  const payDueBill = useCallback((billId: string) => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    setState((prev) => {
      const bill = prev.dueBills.find((b) => b.id === billId);
      if (!bill || bill.paidPeriods.includes(prev.period)) return prev;

      const newTx: Transaction = {
        id: `tx-${Date.now()}`,
        period: prev.period,
        dateGroup: 'Hoy · 15 dic',
        time,
        type: 'gasto',
        category: bill.category,
        note: `Pago ${bill.name}`,
        amount: bill.amount,
        icon: bill.icon,
        recurring: true,
      };

      return {
        ...prev,
        dueBills: prev.dueBills.map((b) =>
          b.id === billId
            ? { ...b, paidPeriods: [...b.paidPeriods, prev.period] }
            : b
        ),
        transactions: [newTx, ...prev.transactions],
      };
    });
  }, []);

  const exportBackupJSON = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ambar-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  const exportTransactionsCSV = useCallback(
    (bcvRate: number) => {
      const csv = transactionsToCSV(state.transactions, bcvRate);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ambar-movimientos-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    },
    [state.transactions]
  );

  const restoreBackupJSON = useCallback((rawText: string): boolean => {
    try {
      const parsed = JSON.parse(rawText) as Partial<AmbarState>;
      if (!parsed || !Array.isArray(parsed.transactions)) {
        return false;
      }
      setState({
        ...INITIAL_AMBAR_STATE,
        ...parsed,
        session: {
          ...INITIAL_AMBAR_STATE.session,
          ...(parsed.session || {}),
          isAuthenticated: true,
        },
        settings: {
          ...INITIAL_AMBAR_STATE.settings,
          ...(parsed.settings || {}),
        },
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    state,
    periodTransactions,
    summary,
    budgetUsage,
    totalGoalsSaved,
    login,
    logout,
    setPeriod,
    cyclePeriod,
    toggleDarkMode,
    toggleHideAmounts,
    setCurrency,
    addMovement,
    updateMovement,
    deleteMovement,
    contributeGoal,
    addGoal,
    addBudget,
    addFixed,
    toggleFixed,
    payDueBill,
    exportBackupJSON,
    exportTransactionsCSV,
    restoreBackupJSON,
  };
}
