import { useState } from 'react';
import { AmbarLogo } from './components/AmbarLogo';
import { DebtsView } from './components/DebtsView';
import { HistoryView } from './components/HistoryView';
import { LoginScreen } from './components/LoginScreen';
import { MaterialIcon } from './components/MaterialIcon';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PeriodSelectorButton } from './components/PeriodSelectorButton';
import { PlanningView } from './components/PlanningView';
import { QuickEntryPanel } from './components/QuickEntryPanel';
import { SavingsView } from './components/SavingsView';
import { SettingsView } from './components/SettingsView';
import { SummaryView } from './components/SummaryView';
import { WalletsView } from './components/WalletsView';
import { useAmbarStore } from './hooks/useAmbarStore';
import { useBCVRate } from './hooks/useBCVRate';
import { AppView } from './types/ambar';

const DESKTOP_NAV: { id: AppView; label: string; icon: string }[] = [
  { id: 'resumen', label: 'Resumen', icon: 'bar_chart' },
  { id: 'movimientos', label: 'Movimientos', icon: 'receipt_long' },
  { id: 'billeteras', label: 'Billeteras', icon: 'account_balance_wallet' },
  { id: 'deudas', label: 'Deudas', icon: 'handshake' },
  { id: 'ahorros', label: 'Ahorros', icon: 'savings' },
  { id: 'planificacion', label: 'Planificación', icon: 'event_repeat' },
  { id: 'ajustes', label: 'Ajustes', icon: 'tune' },
];

const MOBILE_NAV: { id: AppView; label: string; icon: string }[] = [
  { id: 'resumen', label: 'Resumen', icon: 'bar_chart' },
  { id: 'movimientos', label: 'Movimientos', icon: 'receipt_long' },
  { id: 'registro', label: 'Registrar', icon: 'add_circle' },
  { id: 'ahorros', label: 'Ahorros', icon: 'savings' },
  { id: 'ajustes', label: 'Ajustes', icon: 'tune' },
];

export default function App() {
  const bcv = useBCVRate();
  const store = useAmbarStore(bcv.rate);
  const [activeView, setActiveView] = useState<AppView>('resumen');
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(
    null
  );
  const [signingOut, setSigningOut] = useState(false);

  const {
    state,
    summary,
    budgetUsage,
    savingsBuckets,
    periodTransactions,
    totalGoalsSaved,
    walletBalances,
    debtSummary,
    pendingFixedAlerts,
  } = store;

  if (!state.session.isAuthenticated) {
    return (
      <>
        <LoginScreen
          darkMode={state.settings.darkMode}
          onToggleDarkMode={store.toggleDarkMode}
          onLogin={(name) => {
            store.login(name);
            setActiveView('resumen');
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  const activeDesktopTab: AppView =
    activeView === 'registro' ? 'resumen' : activeView;

  const userInitial = (state.session.name.trim()[0] || 'U').toUpperCase();

  const handleLogout = () => {
    setSigningOut(true);
    window.setTimeout(() => {
      setSigningOut(false);
      store.logout();
    }, 550);
  };

  return (
    <div className="min-h-screen w-full flex bg-light-surface-container-low dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface transition-colors duration-state-change">
      {/* Persistent Left Sidebar (Desktop >= lg) */}
      <aside className="hidden lg:flex min-h-screen w-64 shrink-0 bg-light-surface-container dark:bg-dark-surface-container-low border-r border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex-col justify-between">
        <div className="flex flex-col gap-gutter-lg">
          {/* Brand & Period */}
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-xs">
              <div className="flex items-center gap-gutter-sm">
                <AmbarLogo className="w-8 h-8" />
                <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Ambar
                </span>
              </div>
              <button
                type="button"
                onClick={store.toggleDarkMode}
                aria-pressed={state.settings.darkMode}
                aria-label={
                  state.settings.darkMode
                    ? 'Cambiar a modo claro'
                    : 'Cambiar a modo oscuro cálido'
                }
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface transition-colors duration-state-change hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-high focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary cursor-pointer"
              >
                <MaterialIcon
                  name={state.settings.darkMode ? 'light_mode' : 'bedtime'}
                  size={17}
                />
              </button>
            </div>
            <PeriodSelectorButton
              period={state.period}
              onSelectPeriod={store.setPeriod}
              align="left"
              iconSize={15}
              className="self-start inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-high dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-high whitespace-nowrap cursor-pointer"
            />
          </div>

          {/* Sidebar Navigation */}
          <nav
            aria-label="Navegación principal"
            className="flex flex-col gap-gutter-xs"
          >
            {DESKTOP_NAV.map((item) => {
              const active = activeDesktopTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setActiveView(item.id)}
                  className={`w-full min-h-[44px] flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-full font-label text-label-lg transition-colors duration-state-change text-left whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container'
                  }`}
                >
                  <MaterialIcon name={item.icon} size={20} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Active Session & Sign Out */}
        <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <div className="w-9 h-9 shrink-0 rounded-full bg-saving-bg dark:bg-dark-saving-bg text-saving-fg dark:text-dark-saving-fg inline-flex items-center justify-center font-label text-label-lg">
              {userInitial}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                {state.session.name}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Sesión activa
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={signingOut}
            onClick={handleLogout}
            className="w-full min-h-[38px] inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm transition-colors duration-state-change hover:bg-expense-bg hover:text-expense-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary cursor-pointer"
          >
            <MaterialIcon name="logout" size={16} />
            <span>{signingOut ? 'Cerrando sesión...' : 'Cerrar sesión'}</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <main className="flex-1 min-w-0 px-4 sm:px-page-margin pt-gutter-md pb-24 lg:p-gutter-xl overflow-y-auto overflow-x-hidden flex flex-col">
        <div className="w-full max-w-6xl mx-auto flex flex-col flex-1 gap-gutter-lg">
          {activeView === 'resumen' && (
            <SummaryView
              period={state.period}
              currency={state.settings.currency}
              hideAmounts={state.settings.hideAmounts}
              darkMode={state.settings.darkMode}
              bcvRate={bcv.rate}
              bcvUpdatedAt={bcv.updatedAt}
              bcvLoading={bcv.loading}
              bcvError={bcv.error}
              onRefreshBCV={bcv.refreshRate}
              summary={summary}
              categories={state.categories}
              budgets={budgetUsage}
              goals={state.goals}
              savingsBuckets={savingsBuckets}
              totalGoalsSaved={totalGoalsSaved}
              wallets={walletBalances}
              debtSummary={debtSummary}
              dueBills={state.dueBills}
              pendingFixed={pendingFixedAlerts}
              recentTransactions={periodTransactions}
              allTransactions={state.transactions}
              onSelectPeriod={store.setPeriod}
              onToggleDarkMode={store.toggleDarkMode}
              onSaveMovement={store.addMovement}
              onAddDueBill={store.addDueBill}
              onUpdateDueBill={store.updateDueBill}
              onDeleteDueBill={store.deleteDueBill}
              onPayBill={store.payDueBill}
              onConfirmFixed={store.confirmFixedToday}
              onDismissFixed={store.dismissFixedPeriod}
              onNavigateMovimientos={(txId) => {
                if (txId) setSelectedHistoryId(txId);
                setActiveView('movimientos');
              }}
              onNavigateBilleteras={() => setActiveView('billeteras')}
              onNavigateDeudas={() => setActiveView('deudas')}
              onNavigateAhorros={() => setActiveView('ahorros')}
              onNavigatePlanificacion={() => setActiveView('planificacion')}
              onAddCategory={store.addCategory}
              onUpdateCategory={store.updateCategory}
              onDeleteCategory={store.deleteCategory}
            />
          )}

          {activeView === 'registro' && (
            <>
              <div className="lg:hidden flex flex-col flex-1">
                <QuickEntryPanel
                  variant="full"
                  currency={state.settings.currency}
                  hideAmounts={state.settings.hideAmounts}
                  darkMode={state.settings.darkMode}
                  bcvRate={bcv.rate}
                  categories={state.categories}
                  budgets={budgetUsage}
                  goals={state.goals}
                  wallets={walletBalances}
                  onToggleDarkMode={store.toggleDarkMode}
                  onNavigateResumen={() => setActiveView('resumen')}
                  onAddCategory={store.addCategory}
                  onUpdateCategory={store.updateCategory}
                  onDeleteCategory={store.deleteCategory}
                  onSaveMovement={store.addMovement}
                />
              </div>
              <div className="hidden lg:block">
                <SummaryView
                  period={state.period}
                  currency={state.settings.currency}
                  hideAmounts={state.settings.hideAmounts}
                  darkMode={state.settings.darkMode}
                  bcvRate={bcv.rate}
                  bcvUpdatedAt={bcv.updatedAt}
                  bcvLoading={bcv.loading}
                  bcvError={bcv.error}
                  onRefreshBCV={bcv.refreshRate}
                  summary={summary}
                  categories={state.categories}
                  budgets={budgetUsage}
                  goals={state.goals}
                  savingsBuckets={savingsBuckets}
                  totalGoalsSaved={totalGoalsSaved}
                  wallets={walletBalances}
                  debtSummary={debtSummary}
                  dueBills={state.dueBills}
                  pendingFixed={pendingFixedAlerts}
                  recentTransactions={periodTransactions}
                  allTransactions={state.transactions}
                  onSelectPeriod={store.setPeriod}
                  onToggleDarkMode={store.toggleDarkMode}
                  onSaveMovement={store.addMovement}
                  onAddDueBill={store.addDueBill}
                  onUpdateDueBill={store.updateDueBill}
                  onDeleteDueBill={store.deleteDueBill}
                  onPayBill={store.payDueBill}
                  onConfirmFixed={store.confirmFixedToday}
                  onDismissFixed={store.dismissFixedPeriod}
                  onNavigateMovimientos={(txId) => {
                    if (txId) setSelectedHistoryId(txId);
                    setActiveView('movimientos');
                  }}
                  onNavigateBilleteras={() => setActiveView('billeteras')}
                  onNavigateDeudas={() => setActiveView('deudas')}
                  onNavigateAhorros={() => setActiveView('ahorros')}
                  onNavigatePlanificacion={() => setActiveView('planificacion')}
                  onAddCategory={store.addCategory}
                  onUpdateCategory={store.updateCategory}
                  onDeleteCategory={store.deleteCategory}
                />
              </div>
            </>
          )}

          {activeView === 'movimientos' && (
            <HistoryView
              period={state.period}
              currency={state.settings.currency}
              hideAmounts={state.settings.hideAmounts}
              darkMode={state.settings.darkMode}
              bcvRate={bcv.rate}
              categories={state.categories}
              wallets={walletBalances}
              transactions={periodTransactions}
              summary={summary}
              initialSelectedId={selectedHistoryId}
              onSelectPeriod={store.setPeriod}
              onToggleDarkMode={store.toggleDarkMode}
              onNavigateRegistro={() => setActiveView('registro')}
              onUpdateMovement={store.updateMovement}
              onDeleteMovement={store.deleteMovement}
            />
          )}

          {activeView === 'billeteras' && (
            <WalletsView
              currency={state.settings.currency}
              hideAmounts={state.settings.hideAmounts}
              darkMode={state.settings.darkMode}
              bcvRate={bcv.rate}
              wallets={walletBalances}
              transfers={state.transfers}
              onToggleDarkMode={store.toggleDarkMode}
              onNavigateResumen={() => setActiveView('resumen')}
              onAddWallet={store.addWallet}
              onUpdateWallet={store.updateWallet}
              onDeleteWallet={store.deleteWallet}
              onAddTransfer={store.addTransfer}
              onDeleteTransfer={store.deleteTransfer}
            />
          )}

          {activeView === 'deudas' && (
            <DebtsView
              currency={state.settings.currency}
              hideAmounts={state.settings.hideAmounts}
              darkMode={state.settings.darkMode}
              bcvRate={bcv.rate}
              debts={state.debts}
              debtSummary={debtSummary}
              wallets={walletBalances}
              onToggleDarkMode={store.toggleDarkMode}
              onNavigateResumen={() => setActiveView('resumen')}
              onAddDebt={store.addDebt}
              onUpdateDebt={store.updateDebt}
              onAddDebtPayment={store.addDebtPayment}
              onReopenDebt={store.reopenDebt}
              onDeleteDebtPayment={store.deleteDebtPayment}
              onDeleteDebt={store.deleteDebt}
            />
          )}

          {activeView === 'ahorros' && (
            <SavingsView
              period={state.period}
              currency={state.settings.currency}
              hideAmounts={state.settings.hideAmounts}
              darkMode={state.settings.darkMode}
              bcvRate={bcv.rate}
              buckets={savingsBuckets}
              totalSaved={totalGoalsSaved}
              categories={state.categories}
              wallets={walletBalances}
              onSelectPeriod={store.setPeriod}
              onToggleDarkMode={store.toggleDarkMode}
              onNavigateResumen={() => setActiveView('resumen')}
              onNavigateMovimientos={(txId) => {
                if (txId) setSelectedHistoryId(txId);
                setActiveView('movimientos');
              }}
              onSaveMovement={store.addMovement}
              onSetGoalTarget={store.setGoalTargetForCategory}
              onRemoveGoalTarget={store.removeGoalTargetForCategory}
              onWithdrawSavings={store.withdrawFromSavings}
              onDeleteWithdrawal={store.deleteSavingsWithdrawal}
              onAddCategory={store.addCategory}
            />
          )}

          {activeView === 'planificacion' && (
            <PlanningView
              period={state.period}
              currency={state.settings.currency}
              hideAmounts={state.settings.hideAmounts}
              darkMode={state.settings.darkMode}
              bcvRate={bcv.rate}
              categories={state.categories}
              budgets={budgetUsage}
              fixedMovements={state.fixedMovements}
              onSelectPeriod={store.setPeriod}
              onToggleDarkMode={store.toggleDarkMode}
              onNavigateResumen={() => setActiveView('resumen')}
              onAddBudget={store.addBudget}
              onUpdateBudget={store.updateBudget}
              onDeleteBudget={store.deleteBudget}
              onAddFixed={store.addFixed}
              onToggleFixed={store.toggleFixed}
              onConfirmFixed={store.confirmFixedToday}
              onDismissFixed={store.dismissFixedPeriod}
              onUpdateFixed={store.updateFixed}
              onDeleteFixed={store.deleteFixed}
            />
          )}

          {activeView === 'ajustes' && (
            <SettingsView
              period={state.period}
              darkMode={state.settings.darkMode}
              hideAmounts={state.settings.hideAmounts}
              bcvRate={bcv.rate}
              bcvUpdatedAt={bcv.updatedAt}
              bcvLoading={bcv.loading}
              categories={state.categories}
              onRefreshBCV={bcv.refreshRate}
              onSelectPeriod={store.setPeriod}
              onToggleDarkMode={store.toggleDarkMode}
              onToggleHideAmounts={store.toggleHideAmounts}
              onAddCategory={store.addCategory}
              onUpdateCategory={store.updateCategory}
              onDeleteCategory={store.deleteCategory}
              onExportJSON={store.exportBackupJSON}
              onExportCSV={() => store.exportTransactionsCSV(bcv.rate)}
              onRestoreJSON={store.restoreBackupJSON}
              onClearData={store.clearAllData}
              onNavigateResumen={() => setActiveView('resumen')}
              onLogout={handleLogout}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation (< lg) — compact 64px height */}
      <nav
        aria-label="Navegación móvil"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md border-t border-light-outline-variant dark:border-dark-outline-variant"
      >
        <div className="max-w-md mx-auto h-full grid grid-cols-5 items-center">
          {MOBILE_NAV.map((tab) => {
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveView(tab.id)}
                className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active
                    ? 'text-light-primary dark:text-dark-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                <MaterialIcon name={tab.icon} size={22} />
                <span className="font-label text-[11px] leading-tight whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
