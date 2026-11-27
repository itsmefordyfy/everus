/**
 * Money: budgets (a monthly one that repeats, or one for a trip), the spending logged against them, and savings accounts
 * with their deposits and withdrawals. Manual entry, shared with the partner by default and "Only me" when chosen. The
 * public API other features and the routes use.
 */
export { MoneyScreen } from './components/money-screen';
export { BudgetDetailScreen, type BudgetDetailScreenProps } from './components/budget-detail-screen';
export { BudgetFormScreen, type BudgetFormScreenProps } from './components/budget-form-screen';
export { ExpenseFormScreen, type ExpenseFormScreenProps } from './components/expense-form-screen';
export { ExpensesScreen } from './components/expenses-screen';
/** A plan's "What you spent" (plan detail). */
export { PlanSpending, type PlanSpendingProps } from './components/plan-spending';
export { SavingsDetailScreen, type SavingsDetailScreenProps } from './components/savings-detail-screen';
export { SavingsFormScreen, type SavingsFormScreenProps } from './components/savings-form-screen';
export { SavingsEntryFormScreen, type SavingsEntryFormScreenProps } from './components/savings-entry-form-screen';
/** The Plans tab's doorway into Money. */
export { MoneyEntryCard } from './components/money-entry-card';
/** Mount once (root layout, under the data providers): says once when a budget passes 80% and 100%. */
export { MoneyAlerts } from './components/money-alerts';
export { useMoney } from './hooks/use-money';
export { moneyRoutes } from './routes';
export { MONEY_STRINGS } from './strings';
