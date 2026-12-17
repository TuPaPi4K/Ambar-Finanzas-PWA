import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_CATEGORIES, INITIAL_AMBAR_STATE } from '../data/seedData';
import {
  AmbarState,
  BudgetLimit,
  CategoryItem,
  CurrencyCode,
  DueBill,
  FixedMovement,
  MovementType,
  PeriodId,
  SavingsBucket,
  SavingsGoal,
  Transaction,
} from '../types/ambar';
import {
  compareTransactionsByDateDesc,
  formatDateGroupLabel,
  getCategoryIcon,
  getOffsetISODate,
  PERIODS,
  transactionsToCSV,
} from '../utils/format';

function normalizeSavingsKey(name: string): string {
  const lower = name.trim().toLowerCase();
  if (lower === 'emergencia' || lower.includes('emergencia')) {
    return 'fondo emergencia';
  }
  if (lower === 'viaje verano') {
    return 'viaje';
  }
  return lower;
}

const STORAGE_KEY = 'ambar_finance_clean_v1';

function loadInitialState(): AmbarState {
  try {
    localStorage.removeItem('ambar_finance_ves_v1');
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
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : DEFAULT_CATEGORIES,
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
    () =>
      state.transactions
        .filter((t) => t.period === state.period)
        .sort(compareTransactionsByDateDesc),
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

  const savingsBuckets = useMemo<SavingsBucket[]>(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        icon: string;
        txTotal: number;
        periodSaved: number;
        goal: SavingsGoal | null;
        tone: 'saving' | 'butter';
        transactions: Transaction[];
      }
    >();

    let toneCounter = 0;

    for (const cat of state.categories) {
      if (cat.type !== 'ahorro') continue;
      const key = normalizeSavingsKey(cat.name);
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: cat.name,
          icon: cat.icon,
          txTotal: 0,
          periodSaved: 0,
          goal: null,
          tone: toneCounter % 2 === 0 ? 'saving' : 'butter',
          transactions: [],
        });
        toneCounter += 1;
      }
    }

    for (const g of state.goals) {
      const key = normalizeSavingsKey(g.name);
      const existing = map.get(key);
      if (existing) {
        existing.goal = g;
        existing.tone = g.tone;
      } else {
        map.set(key, {
          key,
          name: g.name,
          icon: g.icon,
          txTotal: 0,
          periodSaved: 0,
          goal: g,
          tone: g.tone,
          transactions: [],
        });
        toneCounter += 1;
      }
    }

    const sortedSavingTxs = state.transactions
      .filter((tx) => tx.type === 'ahorro')
      .sort(compareTransactionsByDateDesc);

    for (const tx of sortedSavingTxs) {
      const key = normalizeSavingsKey(tx.category);
      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          name: tx.category,
          icon: tx.icon || getCategoryIcon(tx.category, 'ahorro'),
          txTotal: 0,
          periodSaved: 0,
          goal: null,
          tone: toneCounter % 2 === 0 ? 'saving' : 'butter',
          transactions: [],
        };
        map.set(key, entry);
        toneCounter += 1;
      }
      entry.txTotal += tx.amount;
      if (tx.period === state.period) {
        entry.periodSaved += tx.amount;
      }
      entry.transactions.push(tx);
    }

    const rawBuckets = Array.from(map.values()).map((b) => {
      const totalSaved = b.goal
        ? Math.max(b.txTotal, b.goal.saved)
        : b.txTotal;
      const target = b.goal?.target || 0;
      const latest = b.transactions[0];
      const lastDateLabel = latest
        ? latest.isoDate
          ? formatDateGroupLabel(latest.isoDate)
          : latest.dateGroup
        : null;
      const targetPct =
        target > 0 ? Math.min(100, Math.round((totalSaved / target) * 100)) : 0;

      return {
        key: b.key,
        name: b.name,
        icon: b.icon,
        totalSaved,
        periodSaved: b.periodSaved,
        movementsCount: b.transactions.length,
        lastDateLabel,
        target,
        goalId: b.goal?.id || null,
        tone: b.tone,
        sharePct: 0,
        targetPct,
        transactions: b.transactions,
      };
    });

    const grandTotal = rawBuckets.reduce((acc, b) => acc + b.totalSaved, 0);

    return rawBuckets
      .map((b) => ({
        ...b,
        sharePct:
          grandTotal > 0 ? Math.round((b.totalSaved / grandTotal) * 100) : 0,
      }))
      .sort((a, b) => {
        if (b.totalSaved !== a.totalSaved) return b.totalSaved - a.totalSaved;
        if (b.target !== a.target) return b.target - a.target;
        return a.name.localeCompare(b.name);
      });
  }, [state.categories, state.goals, state.transactions, state.period]);

  const totalGoalsSaved = useMemo(
    () => savingsBuckets.reduce((acc, b) => acc + b.totalSaved, 0),
    [savingsBuckets]
  );

  const login = useCallback((username: string) => {
    const clean = username.trim();
    setState((prev) => ({
      ...prev,
      session: {
        isAuthenticated: true,
        name: clean || 'Usuario',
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
      isoDate?: string;
      recurring: boolean;
    }) => {
      if (input.amount <= 0) return;
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const matchedCat = state.categories.find(
        (c) =>
          c.type === input.type &&
          c.name.toLowerCase() === input.category.toLowerCase()
      );
      const icon =
        matchedCat?.icon || getCategoryIcon(input.category, input.type);
      const isoDate = input.isoDate || getOffsetISODate(0);

      const newTx: Transaction = {
        id: `tx-${Date.now()}`,
        period: state.period,
        isoDate,
        dateGroup: input.dateGroup || formatDateGroupLabel(isoDate),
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
          transactions: [newTx, ...prev.transactions].sort(
            compareTransactionsByDateDesc
          ),
          goals: nextGoals,
          fixedMovements: nextFixed,
        };
      });
    },
    [state.period, state.categories]
  );

  const updateMovement = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          Transaction,
          | 'amount'
          | 'category'
          | 'note'
          | 'type'
          | 'recurring'
          | 'isoDate'
          | 'dateGroup'
        >
      >
    ) => {
      setState((prev) => {
        const oldTx = prev.transactions.find((t) => t.id === id);
        if (!oldTx) return prev;
        const nextType = patch.type ?? oldTx.type;
        const nextCategory = patch.category ?? oldTx.category;
        const nextAmount = patch.amount ?? oldTx.amount;

        let nextGoals = prev.goals;
        if (oldTx.type === 'ahorro' || nextType === 'ahorro') {
          const oldKey = normalizeSavingsKey(oldTx.category);
          const newKey = normalizeSavingsKey(nextCategory);
          nextGoals = prev.goals.map((g) => {
            const gKey = normalizeSavingsKey(g.name);
            let saved = g.saved;
            if (oldTx.type === 'ahorro' && gKey === oldKey) {
              saved = Math.max(0, saved - oldTx.amount);
            }
            if (nextType === 'ahorro' && gKey === newKey) {
              saved = saved + nextAmount;
            }
            return saved !== g.saved ? { ...g, saved } : g;
          });
        }

        return {
          ...prev,
          goals: nextGoals,
          transactions: prev.transactions
            .map((tx) => {
              if (tx.id !== id) return tx;
              const matchedCat = prev.categories.find(
                (c) =>
                  c.type === nextType &&
                  c.name.toLowerCase() === nextCategory.toLowerCase()
              );
              return {
                ...tx,
                ...patch,
                icon:
                  matchedCat?.icon || getCategoryIcon(nextCategory, nextType),
              };
            })
            .sort(compareTransactionsByDateDesc),
        };
      });
    },
    []
  );

  const deleteMovement = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.transactions.find((tx) => tx.id === id);
      let nextGoals = prev.goals;
      if (target && target.type === 'ahorro') {
        const targetKey = normalizeSavingsKey(target.category);
        nextGoals = prev.goals.map((g) =>
          normalizeSavingsKey(g.name) === targetKey
            ? { ...g, saved: Math.max(0, g.saved - target.amount) }
            : g
        );
      }
      return {
        ...prev,
        goals: nextGoals,
        transactions: prev.transactions.filter((tx) => tx.id !== id),
      };
    });
  }, []);

  const contributeGoal = useCallback(
    (goalId: string, amount: number) => {
      if (amount <= 0) return;
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;

      const todayIso = getOffsetISODate(0);

      setState((prev) => {
        const goal = prev.goals.find((g) => g.id === goalId);
        if (!goal) return prev;
        const newTx: Transaction = {
          id: `tx-${Date.now()}`,
          period: prev.period,
          isoDate: todayIso,
          dateGroup: formatDateGroupLabel(todayIso),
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
          transactions: [newTx, ...prev.transactions].sort(
            compareTransactionsByDateDesc
          ),
        };
      });
    },
    []
  );

  const addGoal = useCallback(
    (input: Omit<SavingsGoal, 'id'>) => {
      setState((prev) => {
        const key = normalizeSavingsKey(input.name);
        const txSaved = prev.transactions
          .filter(
            (tx) =>
              tx.type === 'ahorro' &&
              normalizeSavingsKey(tx.category) === key
          )
          .reduce((acc, tx) => acc + tx.amount, 0);
        return {
          ...prev,
          goals: [
            ...prev.goals,
            {
              ...input,
              saved: Math.max(input.saved, txSaved),
              id: `goal-${Date.now()}`,
            },
          ],
        };
      });
    },
    []
  );

  const setGoalTargetForCategory = useCallback(
    (name: string, target: number, icon?: string) => {
      if (target <= 0 || !name.trim()) return;
      setState((prev) => {
        const key = normalizeSavingsKey(name);
        const existing = prev.goals.find(
          (g) => normalizeSavingsKey(g.name) === key
        );
        if (existing) {
          return {
            ...prev,
            goals: prev.goals.map((g) =>
              g.id === existing.id ? { ...g, target } : g
            ),
          };
        }
        const txSaved = prev.transactions
          .filter(
            (tx) =>
              tx.type === 'ahorro' &&
              normalizeSavingsKey(tx.category) === key
          )
          .reduce((acc, tx) => acc + tx.amount, 0);
        const newGoal: SavingsGoal = {
          id: `goal-${Date.now()}`,
          name: name.trim(),
          saved: txSaved,
          target,
          icon: icon || getCategoryIcon(name, 'ahorro'),
          tone: prev.goals.length % 2 === 0 ? 'saving' : 'butter',
        };
        return {
          ...prev,
          goals: [...prev.goals, newGoal],
        };
      });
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

  const addDueBill = useCallback(
    (input: {
      name: string;
      dueText: string;
      amount: number;
      category: string;
    }) => {
      if (input.amount <= 0 || !input.name.trim()) return;
      setState((prev) => {
        const matchedCat = prev.categories.find(
          (c) =>
            c.type === 'gasto' &&
            c.name.toLowerCase() === input.category.toLowerCase()
        );
        const newBill: DueBill = {
          id: `due-${Date.now()}`,
          name: input.name.trim(),
          dueText: input.dueText.trim() || 'Esta semana',
          amount: input.amount,
          category: input.category,
          icon: matchedCat?.icon || getCategoryIcon(input.category, 'gasto'),
          tone: prev.dueBills.length % 2 === 0 ? 'butter' : 'expense',
          paidPeriods: [],
        };
        return {
          ...prev,
          dueBills: [newBill, ...prev.dueBills],
        };
      });
    },
    []
  );

  const addCategory = useCallback(
    (input: { name: string; icon: string; type: MovementType }) => {
      const cleanName = input.name.trim();
      if (!cleanName) return;
      setState((prev) => {
        const duplicate = prev.categories.some(
          (c) =>
            c.type === input.type &&
            c.name.toLowerCase() === cleanName.toLowerCase()
        );
        if (duplicate) return prev;
        const newCat: CategoryItem = {
          id: `cat-${Date.now()}`,
          name: cleanName,
          icon: input.icon || getCategoryIcon(cleanName, input.type),
          type: input.type,
        };
        return {
          ...prev,
          categories: [...prev.categories, newCat],
        };
      });
    },
    []
  );

  const updateCategory = useCallback(
    (id: string, patch: { name: string; icon: string }) => {
      const cleanName = patch.name.trim();
      if (!cleanName) return;
      setState((prev) => {
        const target = prev.categories.find((c) => c.id === id);
        if (!target) return prev;
        const oldName = target.name;
        const nextIcon = patch.icon || target.icon;

        return {
          ...prev,
          categories: prev.categories.map((c) =>
            c.id === id ? { ...c, name: cleanName, icon: nextIcon } : c
          ),
          transactions: prev.transactions.map((tx) =>
            tx.type === target.type && tx.category === oldName
              ? { ...tx, category: cleanName, icon: nextIcon }
              : tx
          ),
          budgets:
            target.type === 'gasto'
              ? prev.budgets.map((b) =>
                  b.category === oldName
                    ? { ...b, category: cleanName, icon: nextIcon }
                    : b
                )
              : prev.budgets,
          fixedMovements: prev.fixedMovements.map((f) =>
            f.type === target.type && f.category === oldName
              ? { ...f, category: cleanName, icon: nextIcon }
              : f
          ),
          dueBills:
            target.type === 'gasto'
              ? prev.dueBills.map((d) =>
                  d.category === oldName
                    ? { ...d, category: cleanName, icon: nextIcon }
                    : d
                )
              : prev.dueBills,
        };
      });
    },
    []
  );

  const deleteCategory = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.categories.find((c) => c.id === id);
      if (!target) return prev;
      const sameTypeCount = prev.categories.filter(
        (c) => c.type === target.type
      ).length;
      if (sameTypeCount <= 1) return prev;
      return {
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id),
      };
    });
  }, []);

  const payDueBill = useCallback((billId: string) => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const todayIso = getOffsetISODate(0);

    setState((prev) => {
      const bill = prev.dueBills.find((b) => b.id === billId);
      if (!bill || bill.paidPeriods.includes(prev.period)) return prev;

      const newTx: Transaction = {
        id: `tx-${Date.now()}`,
        period: prev.period,
        isoDate: todayIso,
        dateGroup: formatDateGroupLabel(todayIso),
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
        transactions: [newTx, ...prev.transactions].sort(
          compareTransactionsByDateDesc
        ),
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
        categories:
          Array.isArray(parsed.categories) && parsed.categories.length > 0
            ? parsed.categories
            : DEFAULT_CATEGORIES,
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const clearAllData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      transactions: [],
      goals: [],
      budgets: [],
      fixedMovements: [],
      dueBills: [],
    }));
  }, []);

  return {
    state,
    periodTransactions,
    summary,
    budgetUsage,
    savingsBuckets,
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
    setGoalTargetForCategory,
    addBudget,
    addFixed,
    toggleFixed,
    addDueBill,
    payDueBill,
    addCategory,
    updateCategory,
    deleteCategory,
    clearAllData,
    exportBackupJSON,
    exportTransactionsCSV,
    restoreBackupJSON,
  };
}
