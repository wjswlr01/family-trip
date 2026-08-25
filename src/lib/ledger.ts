import { BUDGET_CATEGORIES } from '@/lib/budget';
import type { BudgetItem, BudgetCategory } from '@/lib/hooks/use-budget-items';
import type { Contribution } from '@/lib/hooks/use-contributions';
import type { Expense } from '@/lib/hooks/use-expenses';
import { toAud } from '@/lib/money';

export type LedgerSummary = {
  /** 각출 합계 (모인 돈, AUD). */
  incomeAud: number;
  /** 공동 자금에서 나간 지출 합계 (AUD). */
  poolExpenseAud: number;
  /** 잔고 = 각출 − 공동 자금 지출 (AUD). */
  balanceAud: number;
  /** 정산 필요 (개인 카드 결제 등) 합계 (AUD). */
  personalExpenseAud: number;
  /** 정산 필요 건수. 배지 표시용. */
  personalExpenseCount: number;
};

export type PersonContributionSummary = {
  profile_id: string;
  totalAud: number;
  count: number;
};

export type PersonExpenseSummary = {
  /** null = 공동 자금 결제. */
  profile_id: string | null;
  totalAud: number;
  count: number;
};

export type CategoryComparison = {
  category: BudgetCategory;
  plannedAud: number;
  actualAud: number;
  diffAud: number;
};

export type MonthlyBucket = {
  /** YYYY-MM */
  month: string;
  totalAud: number;
  count: number;
};

export type DailyBucket = {
  dayNo: number;
  dateLabel: string;
  totalAud: number;
  count: number;
};

export type LedgerStats = {
  categories: CategoryComparison[];
  monthly: MonthlyBucket[];
  daily: DailyBucket[];
  byPayer: PersonExpenseSummary[];
};

export function summarizeLedger(
  contributions: Contribution[],
  expenses: Expense[],
  krwPerAud: number,
): LedgerSummary {
  const incomeAud = contributions.reduce(
    (sum, c) => sum + toAud(c.amount, c.currency, krwPerAud),
    0,
  );
  const poolExpenseAud = expenses
    .filter((e) => e.from_pool)
    .reduce((sum, e) => sum + toAud(e.amount, e.currency, krwPerAud), 0);
  const personal = expenses.filter((e) => !e.from_pool);
  const personalExpenseAud = personal.reduce(
    (sum, e) => sum + toAud(e.amount, e.currency, krwPerAud),
    0,
  );
  return {
    incomeAud,
    poolExpenseAud,
    balanceAud: incomeAud - poolExpenseAud,
    personalExpenseAud,
    personalExpenseCount: personal.length,
  };
}

export function contributionsByPerson(
  contributions: Contribution[],
  krwPerAud: number,
): PersonContributionSummary[] {
  const map = new Map<string, PersonContributionSummary>();
  for (const c of contributions) {
    const cur = map.get(c.profile_id) ?? { profile_id: c.profile_id, totalAud: 0, count: 0 };
    cur.totalAud += toAud(c.amount, c.currency, krwPerAud);
    cur.count += 1;
    map.set(c.profile_id, cur);
  }
  return [...map.values()].sort((a, b) => b.totalAud - a.totalAud);
}

export function expensesByPayer(
  expenses: Expense[],
  krwPerAud: number,
): PersonExpenseSummary[] {
  const map = new Map<string, PersonExpenseSummary>();
  for (const e of expenses) {
    const key = e.paid_by ?? '__pool__';
    const cur = map.get(key) ?? {
      profile_id: e.paid_by,
      totalAud: 0,
      count: 0,
    };
    cur.totalAud += toAud(e.amount, e.currency, krwPerAud);
    cur.count += 1;
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => b.totalAud - a.totalAud);
}

export function categoryComparison(
  budgetItems: BudgetItem[],
  expenses: Expense[],
  krwPerAud: number,
): CategoryComparison[] {
  return BUDGET_CATEGORIES.map((category) => {
    const plannedAud = budgetItems
      .filter((b) => b.category === category)
      .reduce((sum, b) => sum + toAud(b.amount, b.currency, krwPerAud), 0);
    const actualAud = expenses
      .filter((e) => e.category === category)
      .reduce((sum, e) => sum + toAud(e.amount, e.currency, krwPerAud), 0);
    return {
      category,
      plannedAud,
      actualAud,
      diffAud: actualAud - plannedAud,
    };
  }).filter((c) => c.plannedAud > 0 || c.actualAud > 0);
}

export function monthlyExpenses(expenses: Expense[], krwPerAud: number): MonthlyBucket[] {
  const map = new Map<string, MonthlyBucket>();
  for (const e of expenses) {
    const month = e.spent_at.slice(0, 7); // YYYY-MM
    const cur = map.get(month) ?? { month, totalAud: 0, count: 0 };
    cur.totalAud += toAud(e.amount, e.currency, krwPerAud);
    cur.count += 1;
    map.set(month, cur);
  }
  return [...map.values()].sort((a, b) => a.month.localeCompare(b.month));
}

export function dailyExpenses(
  expenses: Expense[],
  days: { day: number; label: string }[],
  krwPerAud: number,
): DailyBucket[] {
  return days.map((d) => {
    const rows = expenses.filter((e) => e.day_no === d.day);
    return {
      dayNo: d.day,
      dateLabel: d.label,
      totalAud: rows.reduce((sum, e) => sum + toAud(e.amount, e.currency, krwPerAud), 0),
      count: rows.length,
    };
  });
}
