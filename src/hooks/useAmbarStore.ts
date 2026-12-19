import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_WALLETS,
  INITIAL_AMBAR_STATE,
} from '../data/seedData';
import {
  AmbarState,
  BudgetLimit,
  CategoryItem,
  CurrencyCode,
  DebtDirection,
  DebtItem,
  DebtPayment,
  DueBill,
  FixedMovement,
  InputCurrency,
  MovementType,
  PeriodId,
  SavingsBucket,
  SavingsGoal,
  SavingsWithdrawal,
  SavingsWithdrawalMode,
  Transaction,
  WalletAccount,
  WalletBalanceItem,
  WalletTransfer,
} from '../types/ambar';
import {
  compareTransactionsByDateDesc,
  formatDateGroupLabel,
  getCategoryIcon,
  getCurrentPeriodId,
  getOffsetISODate,
  getTransactionUSD,
  isYearPeriod,
  shiftPeriod,
  transactionMatchesPeriod,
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
      wallets:
        Array.isArray(parsed.wallets) && parsed.wallets.length > 0
          ? parsed.wallets
          : DEFAULT_WALLETS,
      transfers: Array.isArray(parsed.transfers) ? parsed.transfers : [],
      debts: Array.isArray(parsed.debts) ? parsed.debts : [],
      savingsWithdrawals: Array.isArray(parsed.savingsWithdrawals)
        ? parsed.savingsWithdrawals
        : [],
    };
  } catch {
    return INITIAL_AMBAR_STATE;
  }
}

export function useAmbarStore(currentBcvRate = 0) {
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
        .filter((t) => transactionMatchesPeriod(t.period, state.period))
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
        const key = tx.category.trim().toLowerCase();
        spentByCategory[key] = (spentByCategory[key] || 0) + tx.amount;
      }
    }
    return state.budgets.map((b) => {
      const key = b.category.trim().toLowerCase();
      const spent = spentByCategory[key] || 0;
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
        withdrawnTotal: number;
        periodSaved: number;
        goal: SavingsGoal | null;
        tone: 'saving' | 'butter';
        transactions: Transaction[];
        withdrawals: SavingsWithdrawal[];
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
          withdrawnTotal: 0,
          periodSaved: 0,
          goal: null,
          tone: toneCounter % 2 === 0 ? 'saving' : 'butter',
          transactions: [],
          withdrawals: [],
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
          withdrawnTotal: 0,
          periodSaved: 0,
          goal: g,
          tone: g.tone,
          transactions: [],
          withdrawals: [],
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
          withdrawnTotal: 0,
          periodSaved: 0,
          goal: null,
          tone: toneCounter % 2 === 0 ? 'saving' : 'butter',
          transactions: [],
          withdrawals: [],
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

    const sortedWithdrawals = [...state.savingsWithdrawals].sort((a, b) =>
      b.isoDate !== a.isoDate
        ? b.isoDate.localeCompare(a.isoDate)
        : b.time.localeCompare(a.time)
    );

    for (const wd of sortedWithdrawals) {
      const key = normalizeSavingsKey(wd.bucketName || wd.bucketKey);
      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          name: wd.bucketName,
          icon: wd.icon || getCategoryIcon(wd.bucketName, 'ahorro'),
          txTotal: 0,
          withdrawnTotal: 0,
          periodSaved: 0,
          goal: null,
          tone: toneCounter % 2 === 0 ? 'saving' : 'butter',
          transactions: [],
          withdrawals: [],
        };
        map.set(key, entry);
        toneCounter += 1;
      }
      entry.withdrawnTotal += wd.amount;
      entry.withdrawals.push(wd);
    }

    const rawBuckets = Array.from(map.values()).map((b) => {
      const grossSaved = b.goal
        ? Math.max(b.txTotal, b.goal.saved)
        : b.txTotal;
      const totalWithdrawn = Math.round(b.withdrawnTotal * 100) / 100;
      const totalSaved = Math.max(
        0,
        Math.round((grossSaved - totalWithdrawn) * 100) / 100
      );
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
        grossSaved,
        totalWithdrawn,
        periodSaved: b.periodSaved,
        movementsCount: b.transactions.length,
        withdrawalsCount: b.withdrawals.length,
        lastDateLabel,
        target,
        goalId: b.goal?.id || null,
        tone: b.tone,
        sharePct: 0,
        targetPct,
        transactions: b.transactions,
        withdrawals: b.withdrawals,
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
  }, [
    state.categories,
    state.goals,
    state.transactions,
    state.savingsWithdrawals,
    state.period,
  ]);

  const totalGoalsSaved = useMemo(
    () => savingsBuckets.reduce((acc, b) => acc + b.totalSaved, 0),
    [savingsBuckets]
  );

  const walletBalances = useMemo<WalletBalanceItem[]>(() => {
    const balanceMap = new Map<string, number>();
    const countMap = new Map<string, number>();

    for (const w of state.wallets) {
      balanceMap.set(w.id, w.initialBalance || 0);
      countMap.set(w.id, 0);
    }

    const walletById = new Map(state.wallets.map((w) => [w.id, w]));

    for (const tx of state.transactions) {
      if (!tx.walletId) continue;
      const w = walletById.get(tx.walletId);
      if (!w) continue;
      const delta =
        w.currency === 'USD'
          ? getTransactionUSD(tx, currentBcvRate)
          : tx.amount;
      const prev = balanceMap.get(w.id) || 0;
      const next = tx.type === 'ingreso' ? prev + delta : prev - delta;
      balanceMap.set(w.id, next);
      countMap.set(w.id, (countMap.get(w.id) || 0) + 1);
    }

    for (const tr of state.transfers) {
      if (walletById.has(tr.fromWalletId)) {
        balanceMap.set(
          tr.fromWalletId,
          (balanceMap.get(tr.fromWalletId) || 0) - tr.fromAmount
        );
        countMap.set(
          tr.fromWalletId,
          (countMap.get(tr.fromWalletId) || 0) + 1
        );
      }
      if (walletById.has(tr.toWalletId)) {
        balanceMap.set(
          tr.toWalletId,
          (balanceMap.get(tr.toWalletId) || 0) + tr.toAmount
        );
        countMap.set(tr.toWalletId, (countMap.get(tr.toWalletId) || 0) + 1);
      }
    }

    for (const debt of state.debts) {
      for (const p of debt.payments) {
        if (!p.walletId) continue;
        const w = walletById.get(p.walletId);
        if (!w) continue;
        let delta = 0;
        if (debt.currency === w.currency) {
          delta = p.amount;
        } else if (w.currency === 'USD') {
          delta =
            p.amountUsd > 0
              ? p.amountUsd
              : currentBcvRate > 0
                ? p.amount / currentBcvRate
                : 0;
        } else {
          delta = p.amountBs > 0 ? p.amountBs : p.amount * currentBcvRate;
        }
        const prev = balanceMap.get(w.id) || 0;
        const next =
          debt.direction === 'me_deben' ? prev + delta : prev - delta;
        balanceMap.set(w.id, next);
        countMap.set(w.id, (countMap.get(w.id) || 0) + 1);
      }
    }

    for (const wd of state.savingsWithdrawals) {
      if (!wd.walletId) continue;
      const w = walletById.get(wd.walletId);
      if (!w) continue;
      const delta =
        w.currency === 'USD'
          ? getTransactionUSD(wd, currentBcvRate)
          : wd.amount;
      const prev = balanceMap.get(w.id) || 0;
      const next = wd.mode === 'liberar' ? prev + delta : prev - delta;
      balanceMap.set(w.id, next);
      countMap.set(w.id, (countMap.get(w.id) || 0) + 1);
    }

    return state.wallets.map((w) => {
      const raw = balanceMap.get(w.id) || 0;
      const balance = Math.round(raw * 100) / 100;
      const equivalentBs =
        w.currency === 'VES'
          ? balance
          : Math.round(balance * currentBcvRate * 100) / 100;
      const equivalentUsd =
        w.currency === 'USD'
          ? balance
          : currentBcvRate > 0
            ? Math.round((balance / currentBcvRate) * 100) / 100
            : 0;
      return {
        ...w,
        balance,
        equivalentBs,
        equivalentUsd,
        movementsCount: countMap.get(w.id) || 0,
      };
    });
  }, [
    state.wallets,
    state.transactions,
    state.transfers,
    state.debts,
    state.savingsWithdrawals,
    currentBcvRate,
  ]);

  const debtSummary = useMemo(() => {
    let toCollectUsd = 0;
    let toCollectBs = 0;
    let toPayUsd = 0;
    let toPayBs = 0;
    let activeCollectCount = 0;
    let activePayCount = 0;
    let settledCount = 0;

    for (const d of state.debts) {
      const remaining = Math.max(0, d.totalAmount - d.paidAmount);
      if (d.settled || remaining <= 0.005) {
        settledCount += 1;
        continue;
      }
      const remUsd =
        d.currency === 'USD'
          ? remaining
          : currentBcvRate > 0
            ? remaining / currentBcvRate
            : 0;
      const remBs =
        d.currency === 'VES' ? remaining : remaining * currentBcvRate;

      if (d.direction === 'me_deben') {
        toCollectUsd += remUsd;
        toCollectBs += remBs;
        activeCollectCount += 1;
      } else {
        toPayUsd += remUsd;
        toPayBs += remBs;
        activePayCount += 1;
      }
    }

    return {
      toCollectUsd: Math.round(toCollectUsd * 100) / 100,
      toCollectBs: Math.round(toCollectBs * 100) / 100,
      toPayUsd: Math.round(toPayUsd * 100) / 100,
      toPayBs: Math.round(toPayBs * 100) / 100,
      netUsd: Math.round((toCollectUsd - toPayUsd) * 100) / 100,
      netBs: Math.round((toCollectBs - toPayBs) * 100) / 100,
      activeCollectCount,
      activePayCount,
      settledCount,
    };
  }, [state.debts, currentBcvRate]);

  const pendingFixedAlerts = useMemo(() => {
    const todayDay = new Date().getDate();
    const realPeriod = getCurrentPeriodId();
    if (!isYearPeriod(state.period) && state.period !== realPeriod) {
      return [];
    }
    return state.fixedMovements.filter(
      (f) =>
        f.active &&
        todayDay >= f.day &&
        !f.confirmedPeriods?.includes(realPeriod) &&
        !f.dismissedPeriods?.includes(realPeriod)
    );
  }, [state.fixedMovements, state.period]);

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
    setState((prev) => ({
      ...prev,
      period: shiftPeriod(prev.period, -1),
    }));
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
      originalCurrency?: InputCurrency;
      originalAmount?: number;
      usdAmount?: number;
      bcvRateAtTx?: number;
      walletId?: string;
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
      const frozenRate =
        input.bcvRateAtTx && input.bcvRateAtTx > 0
          ? input.bcvRateAtTx
          : currentBcvRate > 0
            ? currentBcvRate
            : undefined;
      const origCurrency: InputCurrency = input.originalCurrency || 'VES';
      const origAmount =
        typeof input.originalAmount === 'number' && input.originalAmount > 0
          ? input.originalAmount
          : input.amount;
      const frozenUsd =
        typeof input.usdAmount === 'number' && Number.isFinite(input.usdAmount)
          ? Math.round(input.usdAmount * 100) / 100
          : origCurrency === 'USD'
            ? Math.round(origAmount * 100) / 100
            : frozenRate && frozenRate > 0
              ? Math.round((input.amount / frozenRate) * 100) / 100
              : undefined;

      const newTx: Transaction = {
        id: `tx-${Date.now()}`,
        period: state.period,
        isoDate,
        dateGroup: input.dateGroup || formatDateGroupLabel(isoDate),
        time,
        type: input.type,
        category: input.category,
        note: input.note.trim() || input.category,
        amount: Math.round(input.amount * 100) / 100,
        originalCurrency: origCurrency,
        originalAmount: Math.round(origAmount * 100) / 100,
        usdAmount: frozenUsd,
        bcvRateAtTx: frozenRate,
        walletId: input.walletId || undefined,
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
            confirmedPeriods: [state.period],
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
    [state.period, state.categories, currentBcvRate]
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
          | 'originalCurrency'
          | 'originalAmount'
          | 'usdAmount'
          | 'bcvRateAtTx'
          | 'walletId'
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

  const removeGoalTargetForCategory = useCallback((name: string) => {
    const key = normalizeSavingsKey(name);
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => normalizeSavingsKey(g.name) !== key),
    }));
  }, []);

  const addBudget = useCallback(
    (input: Omit<BudgetLimit, 'id'>) => {
      if (input.limit <= 0 || !input.category.trim()) return;
      setState((prev) => {
        const targetKey = input.category.trim().toLowerCase();
        const existing = prev.budgets.find(
          (b) => b.category.trim().toLowerCase() === targetKey
        );
        if (existing) {
          return {
            ...prev,
            budgets: prev.budgets.map((b) =>
              b.id === existing.id
                ? {
                    ...b,
                    limit: input.limit,
                    icon: input.icon || b.icon,
                  }
                : b
            ),
          };
        }
        return {
          ...prev,
          budgets: [
            ...prev.budgets,
            { ...input, category: input.category.trim(), id: `bud-${Date.now()}` },
          ],
        };
      });
    },
    []
  );

  const updateBudget = useCallback(
    (
      id: string,
      patch: Partial<Pick<BudgetLimit, 'category' | 'limit' | 'icon'>>
    ) => {
      setState((prev) => ({
        ...prev,
        budgets: prev.budgets.map((b) =>
          b.id === id
            ? {
                ...b,
                ...patch,
                limit:
                  patch.limit !== undefined && patch.limit > 0
                    ? patch.limit
                    : b.limit,
              }
            : b
        ),
      }));
    },
    []
  );

  const deleteBudget = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      budgets: prev.budgets.filter((b) => b.id !== id),
    }));
  }, []);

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

  const updateFixed = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          FixedMovement,
          | 'name'
          | 'day'
          | 'amount'
          | 'type'
          | 'category'
          | 'icon'
          | 'defaultWalletId'
        >
      >
    ) => {
      setState((prev) => ({
        ...prev,
        fixedMovements: prev.fixedMovements.map((f) => {
          if (f.id !== id) return f;
          const nextType = patch.type ?? f.type;
          const nextName =
            patch.name !== undefined ? patch.name.trim() || f.name : f.name;
          const nextCategory =
            patch.category !== undefined
              ? patch.category.trim() || nextName
              : patch.name !== undefined
                ? nextName
                : f.category;
          const nextDefaultWalletId =
            'defaultWalletId' in patch
              ? patch.defaultWalletId || undefined
              : f.defaultWalletId;
          return {
            ...f,
            ...patch,
            name: nextName,
            category: nextCategory,
            type: nextType,
            defaultWalletId: nextDefaultWalletId,
            icon: patch.icon || getCategoryIcon(nextCategory, nextType),
          };
        }),
      }));
    },
    []
  );

  const deleteFixed = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      fixedMovements: prev.fixedMovements.filter((f) => f.id !== id),
    }));
  }, []);

  const confirmFixedToday = useCallback(
    (fixedId: string, walletId?: string, saveAsDefault = false) => {
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const todayIso = getOffsetISODate(0);

      setState((prev) => {
        const targetPeriod = isYearPeriod(prev.period)
          ? getCurrentPeriodId()
          : prev.period;
        const fixed = prev.fixedMovements.find((f) => f.id === fixedId);
        if (!fixed || fixed.confirmedPeriods?.includes(targetPeriod)) {
          return prev;
        }
        const resolvedWalletId =
          walletId !== undefined
            ? walletId || undefined
            : fixed.defaultWalletId || undefined;
        const frozenRate = currentBcvRate > 0 ? currentBcvRate : undefined;
        const frozenUsd =
          frozenRate && frozenRate > 0
            ? Math.round((fixed.amount / frozenRate) * 100) / 100
            : undefined;

        const newTx: Transaction = {
          id: `tx-${Date.now()}`,
          period: targetPeriod,
          isoDate: todayIso,
          dateGroup: formatDateGroupLabel(todayIso),
          time,
          type: fixed.type,
          category: fixed.category || fixed.name,
          note: `${fixed.name} (Fijo)`,
          amount: Math.round(fixed.amount * 100) / 100,
          originalCurrency: 'VES',
          originalAmount: Math.round(fixed.amount * 100) / 100,
          usdAmount: frozenUsd,
          bcvRateAtTx: frozenRate,
          walletId: resolvedWalletId,
          icon: fixed.icon,
          recurring: true,
        };

        let nextGoals = prev.goals;
        if (fixed.type === 'ahorro') {
          const catTarget = (fixed.category || fixed.name).toLowerCase();
          nextGoals = prev.goals.map((g) => {
            const matches =
              g.name.toLowerCase() === catTarget ||
              (catTarget === 'viaje' &&
                g.name.toLowerCase().includes('viaje')) ||
              (catTarget.includes('emergencia') &&
                g.name.toLowerCase().includes('emergencia'));
            return matches ? { ...g, saved: g.saved + fixed.amount } : g;
          });
        }

        return {
          ...prev,
          transactions: [newTx, ...prev.transactions].sort(
            compareTransactionsByDateDesc
          ),
          goals: nextGoals,
          fixedMovements: prev.fixedMovements.map((f) =>
            f.id === fixedId
              ? {
                  ...f,
                  defaultWalletId: saveAsDefault
                    ? resolvedWalletId
                    : f.defaultWalletId,
                  confirmedPeriods: [
                    ...(f.confirmedPeriods || []),
                    targetPeriod,
                  ],
                  dismissedPeriods: (f.dismissedPeriods || []).filter(
                    (p) => p !== targetPeriod
                  ),
                }
              : f
          ),
        };
      });
    },
    [currentBcvRate]
  );

  const dismissFixedPeriod = useCallback((fixedId: string) => {
    setState((prev) => {
      const targetPeriod = isYearPeriod(prev.period)
        ? getCurrentPeriodId()
        : prev.period;
      return {
        ...prev,
        fixedMovements: prev.fixedMovements.map((f) =>
          f.id === fixedId && !f.dismissedPeriods?.includes(targetPeriod)
            ? {
                ...f,
                dismissedPeriods: [...(f.dismissedPeriods || []), targetPeriod],
              }
            : f
        ),
      };
    });
  }, []);

  const addDueBill = useCallback(
    (input: {
      name: string;
      dueText: string;
      dueDay?: number;
      amount: number;
      category: string;
      defaultWalletId?: string;
    }) => {
      if (input.amount <= 0 || !input.name.trim()) return;
      setState((prev) => {
        const matchedCat = prev.categories.find(
          (c) =>
            c.type === 'gasto' &&
            c.name.toLowerCase() === input.category.toLowerCase()
        );
        const validDueDay =
          typeof input.dueDay === 'number' &&
          input.dueDay >= 1 &&
          input.dueDay <= 31
            ? Math.round(input.dueDay)
            : undefined;
        const newBill: DueBill = {
          id: `due-${Date.now()}`,
          name: input.name.trim(),
          dueText:
            input.dueText.trim() ||
            (validDueDay ? `Día ${validDueDay}` : 'Esta semana'),
          dueDay: validDueDay,
          amount: Math.round(input.amount * 100) / 100,
          category: input.category,
          defaultWalletId: input.defaultWalletId || undefined,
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

  const updateDueBill = useCallback(
    (
      id: string,
      patch: {
        name?: string;
        dueText?: string;
        dueDay?: number | null;
        amount?: number;
        category?: string;
        defaultWalletId?: string | null;
      }
    ) => {
      setState((prev) => ({
        ...prev,
        dueBills: prev.dueBills.map((b) => {
          if (b.id !== id) return b;
          const nextCategory = patch.category ?? b.category;
          const matchedCat = prev.categories.find(
            (c) =>
              c.type === 'gasto' &&
              c.name.toLowerCase() === nextCategory.toLowerCase()
          );
          const nextDueDay =
            patch.dueDay === null
              ? undefined
              : typeof patch.dueDay === 'number' &&
                  patch.dueDay >= 1 &&
                  patch.dueDay <= 31
                ? Math.round(patch.dueDay)
                : b.dueDay;
          const nextDueText =
            patch.dueText !== undefined
              ? patch.dueText.trim() ||
                (nextDueDay ? `Día ${nextDueDay}` : 'Pendiente')
              : b.dueText;
          const nextDefaultWalletId =
            patch.defaultWalletId === null
              ? undefined
              : patch.defaultWalletId !== undefined
                ? patch.defaultWalletId || undefined
                : b.defaultWalletId;
          return {
            ...b,
            name: patch.name !== undefined ? patch.name.trim() || b.name : b.name,
            dueText: nextDueText,
            dueDay: nextDueDay,
            amount:
              patch.amount !== undefined && patch.amount > 0
                ? Math.round(patch.amount * 100) / 100
                : b.amount,
            category: nextCategory,
            defaultWalletId: nextDefaultWalletId,
            icon:
              patch.category !== undefined
                ? matchedCat?.icon || getCategoryIcon(nextCategory, 'gasto')
                : b.icon,
          };
        }),
      }));
    },
    []
  );

  const deleteDueBill = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      dueBills: prev.dueBills.filter((b) => b.id !== id),
    }));
  }, []);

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

  const payDueBill = useCallback(
    (billId: string, walletId?: string, saveAsDefault = false) => {
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;

      const todayIso = getOffsetISODate(0);

      setState((prev) => {
        const targetPeriod = isYearPeriod(prev.period)
          ? getCurrentPeriodId()
          : prev.period;
        const bill = prev.dueBills.find((b) => b.id === billId);
        if (!bill || bill.paidPeriods.includes(targetPeriod)) return prev;
        const resolvedWalletId =
          walletId !== undefined
            ? walletId || undefined
            : bill.defaultWalletId || undefined;
        const frozenRate = currentBcvRate > 0 ? currentBcvRate : undefined;
        const frozenUsd =
          frozenRate && frozenRate > 0
            ? Math.round((bill.amount / frozenRate) * 100) / 100
            : undefined;

        const newTx: Transaction = {
          id: `tx-${Date.now()}`,
          period: targetPeriod,
          isoDate: todayIso,
          dateGroup: formatDateGroupLabel(todayIso),
          time,
          type: 'gasto',
          category: bill.category,
          note: `Pago ${bill.name}`,
          amount: bill.amount,
          originalCurrency: 'VES',
          originalAmount: bill.amount,
          usdAmount: frozenUsd,
          bcvRateAtTx: frozenRate,
          walletId: resolvedWalletId,
          icon: bill.icon,
          recurring: true,
        };

        return {
          ...prev,
          dueBills: prev.dueBills.map((b) =>
            b.id === billId
              ? {
                  ...b,
                  defaultWalletId: saveAsDefault
                    ? resolvedWalletId
                    : b.defaultWalletId,
                  paidPeriods: [...b.paidPeriods, targetPeriod],
                }
              : b
          ),
          transactions: [newTx, ...prev.transactions].sort(
            compareTransactionsByDateDesc
          ),
        };
      });
    },
    [currentBcvRate]
  );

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

  const addWallet = useCallback(
    (input: {
      name: string;
      currency: InputCurrency;
      initialBalance: number;
      icon: string;
    }) => {
      const cleanName = input.name.trim();
      if (!cleanName) return;
      const tones: WalletAccount['tone'][] = [
        'income',
        'saving',
        'butter',
        'expense',
      ];
      setState((prev) => ({
        ...prev,
        wallets: [
          ...prev.wallets,
          {
            id: `wal-${Date.now()}`,
            name: cleanName,
            currency: input.currency,
            icon: input.icon || 'account_balance_wallet',
            initialBalance: Math.round((input.initialBalance || 0) * 100) / 100,
            tone: tones[prev.wallets.length % tones.length],
          },
        ],
      }));
    },
    []
  );

  const updateWallet = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          WalletAccount,
          'name' | 'currency' | 'initialBalance' | 'icon' | 'tone'
        >
      >
    ) => {
      setState((prev) => ({
        ...prev,
        wallets: prev.wallets.map((w) =>
          w.id === id
            ? {
                ...w,
                ...patch,
                name:
                  patch.name !== undefined && patch.name.trim()
                    ? patch.name.trim()
                    : w.name,
                initialBalance:
                  patch.initialBalance !== undefined
                    ? Math.round(patch.initialBalance * 100) / 100
                    : w.initialBalance,
              }
            : w
        ),
      }));
    },
    []
  );

  const deleteWallet = useCallback((id: string) => {
    setState((prev) => {
      if (prev.wallets.length <= 1) return prev;
      return {
        ...prev,
        wallets: prev.wallets.filter((w) => w.id !== id),
      };
    });
  }, []);

  const addTransfer = useCallback(
    (input: {
      fromWalletId: string;
      toWalletId: string;
      fromAmount: number;
      toAmount: number;
      exchangeRate?: number;
      note: string;
      isoDate?: string;
    }) => {
      if (
        !input.fromWalletId ||
        !input.toWalletId ||
        input.fromWalletId === input.toWalletId ||
        input.fromAmount <= 0 ||
        input.toAmount <= 0
      ) {
        return;
      }
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const isoDate = input.isoDate || getOffsetISODate(0);
      const newTransfer: WalletTransfer = {
        id: `tr-${Date.now()}`,
        isoDate,
        dateGroup: formatDateGroupLabel(isoDate),
        time,
        fromWalletId: input.fromWalletId,
        toWalletId: input.toWalletId,
        fromAmount: Math.round(input.fromAmount * 100) / 100,
        toAmount: Math.round(input.toAmount * 100) / 100,
        exchangeRate:
          input.exchangeRate && input.exchangeRate > 0
            ? Math.round(input.exchangeRate * 100) / 100
            : undefined,
        note: input.note.trim() || 'Transferencia entre cuentas',
      };
      setState((prev) => ({
        ...prev,
        transfers: [newTransfer, ...prev.transfers],
      }));
    },
    []
  );

  const deleteTransfer = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      transfers: prev.transfers.filter((tr) => tr.id !== id),
    }));
  }, []);

  const addDebt = useCallback(
    (input: {
      direction: DebtDirection;
      person: string;
      concept: string;
      currency: InputCurrency;
      totalAmount: number;
      dueDateText?: string;
      isoDate?: string;
      initialPaidAmount?: number;
      initialWalletId?: string;
    }) => {
      const cleanPerson = input.person.trim();
      if (!cleanPerson || input.totalAmount <= 0) return;
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const isoDate = input.isoDate || getOffsetISODate(0);
      const total = Math.round(input.totalAmount * 100) / 100;
      const initPaid =
        input.initialPaidAmount && input.initialPaidAmount > 0
          ? Math.min(total, Math.round(input.initialPaidAmount * 100) / 100)
          : 0;

      const payments: DebtPayment[] = [];
      if (initPaid > 0) {
        const amountBs =
          input.currency === 'VES'
            ? initPaid
            : Math.round(initPaid * currentBcvRate * 100) / 100;
        const amountUsd =
          input.currency === 'USD'
            ? initPaid
            : currentBcvRate > 0
              ? Math.round((initPaid / currentBcvRate) * 100) / 100
              : 0;
        payments.push({
          id: `dp-${Date.now()}`,
          isoDate,
          dateGroup: formatDateGroupLabel(isoDate),
          time,
          amount: initPaid,
          amountBs,
          amountUsd,
          walletId: input.initialWalletId || undefined,
          note: 'Abono inicial',
        });
      }

      const settled = initPaid >= total - 0.005;
      const newDebt: DebtItem = {
        id: `debt-${Date.now()}`,
        direction: input.direction,
        person: cleanPerson,
        concept: input.concept.trim() || 'Préstamo / cuenta compartida',
        currency: input.currency,
        totalAmount: total,
        paidAmount: initPaid,
        bcvRateAtCreation: currentBcvRate > 0 ? currentBcvRate : undefined,
        isoDate,
        dueDateText: input.dueDateText?.trim() || undefined,
        settled,
        settledAt: settled ? isoDate : undefined,
        payments,
      };

      setState((prev) => ({
        ...prev,
        debts: [newDebt, ...prev.debts],
      }));
    },
    [currentBcvRate]
  );

  const updateDebt = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          DebtItem,
          'direction' | 'person' | 'concept' | 'currency' | 'totalAmount' | 'dueDateText'
        >
      >
    ) => {
      setState((prev) => ({
        ...prev,
        debts: prev.debts.map((d) => {
          if (d.id !== id) return d;
          const nextTotal =
            patch.totalAmount !== undefined && patch.totalAmount > 0
              ? Math.round(patch.totalAmount * 100) / 100
              : d.totalAmount;
          const nextPaid = Math.min(nextTotal, d.paidAmount);
          const settled = nextPaid >= nextTotal - 0.005;
          return {
            ...d,
            ...patch,
            person:
              patch.person !== undefined && patch.person.trim()
                ? patch.person.trim()
                : d.person,
            concept:
              patch.concept !== undefined
                ? patch.concept.trim() || 'Préstamo / cuenta compartida'
                : d.concept,
            totalAmount: nextTotal,
            paidAmount: nextPaid,
            settled,
            settledAt: settled ? d.settledAt || getOffsetISODate(0) : undefined,
          };
        }),
      }));
    },
    []
  );

  const addDebtPayment = useCallback(
    (
      debtId: string,
      input: {
        amount: number;
        note?: string;
        isoDate?: string;
        walletId?: string;
      }
    ) => {
      if (input.amount <= 0) return;
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const isoDate = input.isoDate || getOffsetISODate(0);

      setState((prev) => ({
        ...prev,
        debts: prev.debts.map((d) => {
          if (d.id !== debtId) return d;
          const remaining = Math.max(0, d.totalAmount - d.paidAmount);
          const payAmt = Math.min(
            remaining > 0 ? remaining : input.amount,
            Math.round(input.amount * 100) / 100
          );
          if (payAmt <= 0) return d;

          const amountBs =
            d.currency === 'VES'
              ? payAmt
              : Math.round(payAmt * currentBcvRate * 100) / 100;
          const amountUsd =
            d.currency === 'USD'
              ? payAmt
              : currentBcvRate > 0
                ? Math.round((payAmt / currentBcvRate) * 100) / 100
                : 0;

          const payment: DebtPayment = {
            id: `dp-${Date.now()}`,
            isoDate,
            dateGroup: formatDateGroupLabel(isoDate),
            time,
            amount: payAmt,
            amountBs,
            amountUsd,
            walletId: input.walletId || undefined,
            note:
              input.note?.trim() ||
              (payAmt >= remaining - 0.005 ? 'Pago completo' : 'Abono parcial'),
          };
          const nextPaid = Math.round((d.paidAmount + payAmt) * 100) / 100;
          const settled = nextPaid >= d.totalAmount - 0.005;
          return {
            ...d,
            paidAmount: settled ? d.totalAmount : nextPaid,
            settled,
            settledAt: settled ? isoDate : undefined,
            payments: [payment, ...d.payments],
          };
        }),
      }));
    },
    [currentBcvRate]
  );

  const settleDebt = useCallback(
    (debtId: string, walletId?: string) => {
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const isoDate = getOffsetISODate(0);

      setState((prev) => ({
        ...prev,
        debts: prev.debts.map((d) => {
          if (d.id !== debtId) return d;
          const remaining =
            Math.round(Math.max(0, d.totalAmount - d.paidAmount) * 100) / 100;
          if (remaining <= 0.005) {
            return { ...d, settled: true, settledAt: d.settledAt || isoDate };
          }
          const amountBs =
            d.currency === 'VES'
              ? remaining
              : Math.round(remaining * currentBcvRate * 100) / 100;
          const amountUsd =
            d.currency === 'USD'
              ? remaining
              : currentBcvRate > 0
                ? Math.round((remaining / currentBcvRate) * 100) / 100
                : 0;
          const finalPayment: DebtPayment = {
            id: `dp-${Date.now()}`,
            isoDate,
            dateGroup: formatDateGroupLabel(isoDate),
            time,
            amount: remaining,
            amountBs,
            amountUsd,
            walletId: walletId || undefined,
            note: 'Pago completo',
          };
          return {
            ...d,
            paidAmount: d.totalAmount,
            settled: true,
            settledAt: isoDate,
            payments: [finalPayment, ...d.payments],
          };
        }),
      }));
    },
    [currentBcvRate]
  );

  const reopenDebt = useCallback((debtId: string) => {
    setState((prev) => ({
      ...prev,
      debts: prev.debts.map((d) => {
        if (d.id !== debtId) return d;
        // Remove automatic "Pago completo" only if user wants to reopen or allow recalculating
        const nextPayments = d.payments.filter(
          (p) => p.note !== 'Pago completo'
        );
        const nextPaid =
          Math.round(
            nextPayments.reduce((acc, p) => acc + p.amount, 0) * 100
          ) / 100;
        return {
          ...d,
          paidAmount: Math.min(d.totalAmount, nextPaid),
          settled: false,
          settledAt: undefined,
          payments: nextPayments,
        };
      }),
    }));
  }, []);

  const deleteDebtPayment = useCallback((debtId: string, paymentId: string) => {
    setState((prev) => ({
      ...prev,
      debts: prev.debts.map((d) => {
        if (d.id !== debtId) return d;
        const nextPayments = d.payments.filter((p) => p.id !== paymentId);
        const nextPaid =
          Math.round(
            nextPayments.reduce((acc, p) => acc + p.amount, 0) * 100
          ) / 100;
        const settled = nextPaid >= d.totalAmount - 0.005;
        return {
          ...d,
          paidAmount: Math.min(d.totalAmount, nextPaid),
          settled,
          settledAt: settled ? d.settledAt : undefined,
          payments: nextPayments,
        };
      }),
    }));
  }, []);

  const deleteDebt = useCallback((debtId: string) => {
    setState((prev) => ({
      ...prev,
      debts: prev.debts.filter((d) => d.id !== debtId),
    }));
  }, []);

  const withdrawFromSavings = useCallback(
    (input: {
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
      isoDate?: string;
    }) => {
      if (input.amount <= 0) return;
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const isoDate = input.isoDate || getOffsetISODate(0);
      const frozenRate =
        input.bcvRateAtTx && input.bcvRateAtTx > 0
          ? input.bcvRateAtTx
          : currentBcvRate > 0
            ? currentBcvRate
            : undefined;
      const origCurr: InputCurrency = input.originalCurrency || 'VES';
      const origAmt =
        typeof input.originalAmount === 'number' && input.originalAmount > 0
          ? input.originalAmount
          : input.amount;
      const frozenUsd =
        typeof input.usdAmount === 'number' && Number.isFinite(input.usdAmount)
          ? Math.round(input.usdAmount * 100) / 100
          : origCurr === 'USD'
            ? Math.round(origAmt * 100) / 100
            : frozenRate && frozenRate > 0
              ? Math.round((input.amount / frozenRate) * 100) / 100
              : undefined;

      const newWithdrawal: SavingsWithdrawal = {
        id: `sw-${Date.now()}`,
        bucketKey: input.bucketKey,
        bucketName: input.bucketName,
        icon: input.icon || getCategoryIcon(input.bucketName, 'ahorro'),
        mode: input.mode,
        amount: Math.round(input.amount * 100) / 100,
        originalCurrency: origCurr,
        originalAmount: Math.round(origAmt * 100) / 100,
        usdAmount: frozenUsd,
        bcvRateAtTx: frozenRate,
        walletId: input.walletId || undefined,
        note:
          input.note.trim() ||
          (input.mode === 'liberar'
            ? `Retiro de ${input.bucketName} a billetera`
            : `Uso de ${input.bucketName}`),
        isoDate,
        dateGroup: formatDateGroupLabel(isoDate),
        time,
        period: state.period,
      };

      setState((prev) => ({
        ...prev,
        savingsWithdrawals: [newWithdrawal, ...prev.savingsWithdrawals],
      }));
    },
    [state.period, currentBcvRate]
  );

  const deleteSavingsWithdrawal = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      savingsWithdrawals: prev.savingsWithdrawals.filter((w) => w.id !== id),
    }));
  }, []);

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
        wallets:
          Array.isArray(parsed.wallets) && parsed.wallets.length > 0
            ? parsed.wallets
            : DEFAULT_WALLETS,
        transfers: Array.isArray(parsed.transfers) ? parsed.transfers : [],
        debts: Array.isArray(parsed.debts) ? parsed.debts : [],
        savingsWithdrawals: Array.isArray(parsed.savingsWithdrawals)
          ? parsed.savingsWithdrawals
          : [],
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
      transfers: [],
      debts: [],
      savingsWithdrawals: [],
      wallets: prev.wallets.map((w) => ({ ...w, initialBalance: 0 })),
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
    walletBalances,
    debtSummary,
    pendingFixedAlerts,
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
    addWallet,
    updateWallet,
    deleteWallet,
    addTransfer,
    deleteTransfer,
    addDebt,
    updateDebt,
    addDebtPayment,
    settleDebt,
    reopenDebt,
    deleteDebtPayment,
    deleteDebt,
    withdrawFromSavings,
    deleteSavingsWithdrawal,
    contributeGoal,
    addGoal,
    setGoalTargetForCategory,
    removeGoalTargetForCategory,
    addBudget,
    updateBudget,
    deleteBudget,
    addFixed,
    toggleFixed,
    updateFixed,
    deleteFixed,
    confirmFixedToday,
    dismissFixedPeriod,
    addDueBill,
    updateDueBill,
    deleteDueBill,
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
