export type Group = "Needs" | "Wants" | "Savings";
export type Colorway = "clay" | "blush" | "sage" | "lavender" | "sky" | "cacao";
export type DebtFocus = "interest" | "balance";
export type GoalStatus = "Not started" | "In progress" | "Done";

export type Bill = {
  id: string;
  name: string;
  group: Group;
  dueDay: number;
  plan: number;
  /** Linked cash fund for Savings bills. */
  fundId?: string;
  /** When set, this saving is also a Goal and stays in sync. */
  goalId?: string;
};

export type Debt = {
  id: string;
  name: string;
  balance: number;
  original: number;
  minimum: number;
  apr: number;
  /** Next payment due date as YYYY-MM-DD. */
  dueDate: string;
};

export type Fund = {
  id: string;
  name: string;
  balance: number;
};

export type Goal = {
  id: string;
  name: string;
  target: number;
  saved: number;
  due?: string;
  note: string;
};

export type Spend = {
  id: string;
  name: string;
  amount: number;
  group: Group;
  year: number;
  month: number;
  day: number;
  notes: string;
};

export type Archive = {
  id: string;
  label: string;
  year: number;
  savedAt: string;
  income: number;
  out: number;
};

/** Extra money beyond the main paycheck (2nd job, aid, bonus, alimony…). */
export type IncomeSource = {
  id: string;
  name: string;
  amount: number;
  /** YYYY-MM-DD when this money lands (or the usual day if monthly). */
  date: string;
  /** If true, amount is added every calendar month. */
  monthly: boolean;
};

export type State = {
  name: string;
  /** Profile photo as a data URL (optional). */
  photo: string;
  night: boolean;
  colorway: Colorway;
  cash: number;
  paycheck: number;
  /** Locked paycheck per calendar month (`year-month`). Past months keep their amount when Setup paycheck changes. */
  paycheckByMonth: Record<string, number>;
  currency: string;
  /** UI language: en | fr | es | ar */
  language: "en" | "fr" | "es" | "de" | "ar";
  /** Day of month the paycheck usually arrives (1–31). */
  paycheckDay: number;
  startingBalance: number;
  rollover: boolean;
  debtFocus: DebtFocus;
  /** Other money sources synced into the monthly pot. */
  incomeSources: IncomeSource[];
  bills: Bill[];
  debts: Debt[];
  funds: Fund[];
  goals: Goal[];
  payments: Record<string, number>;
  debtPaid: Record<string, number>;
  spends: Spend[];
  archives: Archive[];
  browseYear: number;
  browseMonth: number;
};

/** Client's local calendar date (device timezone). Updates each time it's read. */
function readLocalToday() {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

export const TODAY = {
  get year() {
    return readLocalToday().year;
  },
  get month() {
    return readLocalToday().month;
  },
  get day() {
    return readLocalToday().day;
  },
};

/** Legacy seed ids → fund/goal. Prefer bill.fundId / bill.goalId for new savings. */
export const SAVINGS_LINK: Record<string, { fundId: string; goalId?: string }> = {
  vacation: { fundId: "vacation-fund", goalId: "vacation-goal" },
  emergency: { fundId: "emergency-fund" },
};

export function linkForSaving(bill: Pick<Bill, "id" | "group" | "fundId" | "goalId">) {
  if (bill.group !== "Savings") return undefined;
  if (bill.fundId) return { fundId: bill.fundId, goalId: bill.goalId };
  return SAVINGS_LINK[bill.id];
}

export type AddSavingInput = {
  name: string;
  /** Overall target (goal total, or savings target). */
  total: number;
  /** Amount put aside now from this paycheck. */
  amountNow: number;
  kind: "saving" | "goal";
  /** Final date YYYY-MM-DD (kind === "goal"). */
  due?: string;
  /** When set, add to this existing saving instead of creating a new one. */
  existingId?: string;
};

export const COLORWAYS: { id: Colorway; label: string; accent: string }[] = [
  { id: "clay", label: "Blush", accent: "#a52a54" },
  { id: "blush", label: "Coral", accent: "#d4788a" },
  { id: "sage", label: "Sage", accent: "#5f7a5a" },
  { id: "lavender", label: "Lavender", accent: "#7b6b9e" },
  { id: "sky", label: "Sky", accent: "#4a7c9b" },
  { id: "cacao", label: "Cacao", accent: "#6b4e3d" },
];

export const CURRENCIES: { code: string; label: string }[] = [
  { code: "USD", label: "USA — US Dollar (USD)" },
  { code: "GBP", label: "UK — British Pound (GBP)" },
  { code: "CAD", label: "Canada — Canadian Dollar (CAD)" },
  { code: "AUD", label: "Australia — Australian Dollar (AUD)" },
  { code: "EUR", label: "Eurozone — Euro (EUR)" },
  { code: "CHF", label: "Switzerland — Franc (CHF)" },
  { code: "JPY", label: "Japan — Yen (JPY)" },
  { code: "CNY", label: "China — Yuan (CNY)" },
  { code: "MAD", label: "Morocco — Dirham (MAD)" },
  { code: "SAR", label: "Saudi Arabia — Riyal (SAR)" },
  { code: "AED", label: "UAE — Dirham (AED)" },
  { code: "QAR", label: "Qatar — Riyal (QAR)" },
];

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function payKey(year: number, month: number, id: string) {
  return `${year}-${month}-${id}`;
}

export type TrackBillInput = {
  name: string;
  destination: "envelopes" | "debt";
  envelopeGroup: "Needs" | "Wants";
  /** Amount paid now. */
  paid: number;
  /** Full bill total. When paid in full, same as paid. */
  plan: number;
  dueDay: number;
  dueDate: string;
};

/** Create or match a bill/debt from Track spending, then sync payment + remaining. */
export function applyTrackedBill(state: State, input: TrackBillInput): State {
  const label = input.name.trim() || "New bill";
  const paidNow = Math.max(0, input.paid);
  const plan = Math.max(paidNow, input.plan);
  if (plan <= 0 && paidNow <= 0) return state;

  if (input.destination === "debt") {
    const existing = state.debts.find((debt) => debt.name.trim().toLowerCase() === label.toLowerCase());
    const left = Math.max(0, plan - paidNow);
    if (existing) {
      const key = payKey(TODAY.year, TODAY.month, existing.id);
      const already = state.debtPaid[key] ?? 0;
      return {
        ...state,
        debts: state.debts.map((debt) =>
          debt.id === existing.id
            ? {
                ...debt,
                balance: Math.max(left, Math.max(0, debt.balance - paidNow)),
                minimum: Math.max(debt.minimum, plan),
                original: Math.max(debt.original, plan),
                dueDate: input.dueDate || debt.dueDate,
              }
            : debt,
        ),
        debtPaid: { ...state.debtPaid, [key]: already + paidNow },
      };
    }
    const id = crypto.randomUUID();
    const key = payKey(TODAY.year, TODAY.month, id);
    return {
      ...state,
      debts: [
        ...state.debts,
        {
          id,
          name: label,
          balance: left,
          original: plan,
          minimum: plan,
          apr: 0,
          dueDate: input.dueDate,
        },
      ],
      debtPaid: { ...state.debtPaid, [key]: paidNow },
    };
  }

  const group = input.envelopeGroup;
  const existing = state.bills.find(
    (bill) => bill.group === group && bill.name.trim().toLowerCase() === label.toLowerCase(),
  );
  if (existing) {
    const key = payKey(TODAY.year, TODAY.month, existing.id);
    const already = state.payments[key] ?? 0;
    const nextPaid = already + paidNow;
    const nextPlan = Math.max(existing.plan, plan, nextPaid);
    return {
      ...state,
      bills: state.bills.map((bill) =>
        bill.id === existing.id ? { ...bill, plan: nextPlan, dueDay: input.dueDay } : bill,
      ),
      payments: { ...state.payments, [key]: nextPaid },
    };
  }
  const id = crypto.randomUUID();
  const key = payKey(TODAY.year, TODAY.month, id);
  return {
    ...state,
    bills: [
      ...state.bills,
      { id, name: label, group, plan, dueDay: input.dueDay },
    ],
    payments: { ...state.payments, [key]: paidNow },
  };
}

export function monthKey(year: number, month: number) {
  return `${year}-${month}`;
}

/** Paycheck used for a given month. History wins; otherwise current Setup paycheck. */
export function paycheckFor(state: State, year: number, month: number) {
  const locked = state.paycheckByMonth[monthKey(year, month)];
  return locked == null ? state.paycheck : locked;
}

/** Recurring + dated income for a month (paycheck + other sources). */
export function monthlyIncomeFor(state: State, year: number, month: number) {
  return paycheckFor(state, year, month) + extraIncomeFor(state, year, month);
}

/** Extra income sources that land in this calendar month. */
export function incomeSourcesFor(state: State, year: number, month: number) {
  return (state.incomeSources ?? []).filter((source) => {
    if (source.amount <= 0) return false;
    if (source.monthly) return true;
    const when = readDate(source.date);
    return when != null && when.year === year && when.month === month;
  });
}

export function extraIncomeFor(state: State, year: number, month: number) {
  return incomeSourcesFor(state, year, month).reduce((sum, source) => sum + Math.max(0, source.amount), 0);
}

/** Full pot for a month: paycheck + extras (+ cash & starting balance this month). */
export function potFor(state: State, year: number, month: number) {
  let total = paycheckFor(state, year, month) + extraIncomeFor(state, year, month);
  if (year === TODAY.year && month === TODAY.month) {
    total += state.cash + state.startingBalance;
  }
  return total;
}

export function isoDate(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function readDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const last = new Date(year, month, 0).getDate();
  if (month < 1 || month > 12 || day < 1 || day > last) return null;
  return { year, month, day };
}

export function daysFromToday(year: number, month: number, day: number) {
  const start = new Date(TODAY.year, TODAY.month - 1, TODAY.day);
  const end = new Date(year, month - 1, day);
  return Math.round((end.getTime() - start.getTime()) / 86400000);
}

/** Resolve a debt's stored due date, with a safe fallback. */
export function debtDueWhen(debt: Pick<Debt, "dueDate"> | { dueDate?: string; dueDay?: number }) {
  const parsed = debt.dueDate ? readDate(debt.dueDate) : null;
  if (parsed) return parsed;
  const legacy = "dueDay" in debt && typeof debt.dueDay === "number" ? debt.dueDay : TODAY.day;
  const day = Math.min(31, Math.max(1, Math.round(legacy || 1)));
  return { year: TODAY.year, month: TODAY.month, day };
}

export function formatDueDate(value: string) {
  const when = readDate(value);
  if (!when) return value;
  return new Date(when.year, when.month - 1, when.day).toLocaleDateString("en-US", {
    month: "numeric",
    day: "numeric",
    year: "numeric",
  });
}

let displayCurrency = "USD";

export function setDisplayCurrency(currency: string) {
  displayCurrency = currency || "USD";
}

export function money(value: number, currency = displayCurrency) {
  const abs = Math.abs(value);
  let formatted: string;
  try {
    formatted = abs.toLocaleString("en-US", { style: "currency", currency });
  } catch {
    formatted = abs.toLocaleString("en-US", { style: "currency", currency: "USD" });
  }
  return value < 0 ? `(${formatted})` : formatted;
}

export function goalStatus(goal: Goal): GoalStatus {
  if (goal.saved <= 0) return "Not started";
  if (goal.saved >= goal.target) return "Done";
  return "In progress";
}

export function clearBy(debt: Debt) {
  if (debt.minimum <= 0 || debt.balance <= 0) return "Paid off";
  const months = Math.ceil(debt.balance / debt.minimum);
  const date = new Date(TODAY.year, TODAY.month - 1 + months, 1);
  return `Clear by ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

export function averageApr(debts: Debt[]) {
  if (debts.length === 0) return 0;
  const total = debts.reduce((sum, debt) => sum + debt.balance, 0);
  if (total <= 0) return debts.reduce((sum, debt) => sum + debt.apr, 0) / debts.length;
  return debts.reduce((sum, debt) => sum + debt.apr * debt.balance, 0) / total;
}

/** Shift a calendar month by `delta` (negative = past). */
function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(year, month - 1 + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

/** Demo seed: Jessica Ramirez (Raleigh, NC) — realistic American biweekly lifestyle scenario. */
export function seed(): State {
  const y = TODAY.year;
  const m = TODAY.month;
  const todayDay = TODAY.day;
  const earlyDay = (day: number) => Math.min(day, todayDay);

  // Biweekly take-home paychecks anchored to Friday, Jan 2, 2026 (26 paydays/year).
  const biweeklyPaycheck = 2450;
  const freelanceMonthly = 250;
  const paydaysByMonth: Record<number, number[]> = {};
  for (let month = 1; month <= 12; month += 1) paydaysByMonth[month] = [];
  const anchorUtc = Date.UTC(2026, 0, 2);
  const yearStartUtc = Date.UTC(y, 0, 1);
  const yearEndUtc = Date.UTC(y, 11, 31);
  const stepMs = 14 * 86_400_000;
  const stepsFromAnchor = Math.ceil((yearStartUtc - anchorUtc) / stepMs);
  for (let t = anchorUtc + stepsFromAnchor * stepMs; t <= yearEndUtc; t += stepMs) {
    const dt = new Date(t);
    paydaysByMonth[dt.getUTCMonth() + 1].push(dt.getUTCDate());
  }
  const currentMonthPaydays = paydaysByMonth[m];
  const lastDayOfMonth = new Date(y, m, 0).getDate();
  const paycheckDay = currentMonthPaydays[0] ?? 1;
  const secondPayday = currentMonthPaydays[1] ?? Math.min(18, lastDayOfMonth);
  // Keep open variable envelopes anchored near month-end so they never turn overdue on days 29–31
  // or overflow February, while preserving exact dueDay 28 early in the month.
  const variableDueDay = Math.min(lastDayOfMonth, Math.max(28, todayDay + 15));

  // Monthly living expense & savings allocations (US household — Raleigh, NC).
  const rent = 1450;
  const electric = 95;
  const water = 55;
  const internet = 65;
  const phone = 55;
  const carInsurance = 145;
  const groceries = 420;
  const gas = 140;
  const personalCare = 125;
  const household = 100;
  const netflix = 17.99;
  const spotify = 11.99;
  const amazonPrime = 14.99;
  const dining = 180;
  const entertainment = 100;
  const misc = 100;

  // Monthly savings contributions (total $625/mo, synced to funds & goals).
  const emergencyPlan = 400;
  const vacationPlan = 150;
  const carMaintenancePlan = 75;

  // Debt monthly payments (kept strictly in debts/debtPaid — never duplicated in bills).
  const chaseMinimum = 65;
  const chasePlannedPayment = 200;
  const autoPayment = 325;

  const payments: Record<string, number> = {};
  const debtPaid: Record<string, number> = {};
  const paycheckByMonth: Record<string, number> = {};
  const spends: Spend[] = [];
  const round2 = (n: number) => Math.round(n * 100) / 100;

  let spendSeq = 0;

  // Historical completed months (Jan through prior month): realistic US merchant spends + balanced envelope payments.
  for (let month = 1; month < m; month += 1) {
    paycheckByMonth[monthKey(y, month)] = biweeklyPaycheck;
    const wobble = ((month % 4) - 1.5) * 1.15;
    const isRecent = month >= m - 2;

    const tjAmount = round2(67.42 + wobble);
    const shellAmount = round2(42.18 + (month % 3) * 1.65);
    const targetAmount = round2(38.76 + (month % 3) * 1.9);
    const starbucksAmount = round2(6.45 + (month % 2) * 0.4);
    const costcoAmount = isRecent || month % 2 === 0 ? round2(112.84 + wobble * 2) : 0;
    const amazonAmount = isRecent || month % 2 === 1 ? round2(24.99 + (month % 4) * 3.5) : 0;

    spends.push(
      {
        id: `spend-${spendSeq++}`,
        name: "Trader Joe's",
        amount: tjAmount,
        group: "Needs",
        year: y,
        month,
        day: 5,
        notes: "Weekly groceries & produce",
      },
      {
        id: `spend-${spendSeq++}`,
        name: "Starbucks",
        amount: starbucksAmount,
        group: "Wants",
        year: y,
        month,
        day: 9,
        notes: "Coffee",
      },
    );
    if (isRecent) {
      spends.push(
        {
          id: `spend-${spendSeq++}`,
          name: "Shell",
          amount: shellAmount,
          group: "Needs",
          year: y,
          month,
          day: 12,
          notes: "Gas fill-up",
        },
        {
          id: `spend-${spendSeq++}`,
          name: "Target",
          amount: targetAmount,
          group: "Needs",
          year: y,
          month,
          day: 16,
          notes: "Household essentials",
        },
      );
    }
    if (costcoAmount > 0) {
      spends.push({
        id: `spend-${spendSeq++}`,
        name: "Costco",
        amount: costcoAmount,
        group: "Needs",
        year: y,
        month,
        day: 19,
        notes: "Bulk groceries & pantry staples",
      });
    }
    if (amazonAmount > 0) {
      spends.push({
        id: `spend-${spendSeq++}`,
        name: "Amazon",
        amount: amazonAmount,
        group: "Wants",
        year: y,
        month,
        day: 22,
        notes: "Household purchase",
      });
    }

    // Seasonal Raleigh electric variation (warm summer AC months slightly higher).
    const seasonalElectric = month >= 6 && month <= 9 ? electric + 14 : electric + (month % 2 === 0 ? 4 : -5);

    payments[payKey(y, month, "rent")] = rent;
    payments[payKey(y, month, "car-insurance")] = carInsurance;
    payments[payKey(y, month, "electric")] = round2(Math.min(electric, Math.max(0, seasonalElectric)));
    payments[payKey(y, month, "water")] = water;
    payments[payKey(y, month, "internet")] = internet;
    payments[payKey(y, month, "phone")] = phone;
    payments[payKey(y, month, "netflix")] = netflix;
    payments[payKey(y, month, "spotify")] = spotify;
    payments[payKey(y, month, "amazon-prime")] = amazonPrime;

    // Subtract month's individual merchant spends from matching variable envelopes to prevent double-counting.
    payments[payKey(y, month, "groceries")] = round2(Math.max(0, groceries - tjAmount - costcoAmount));
    payments[payKey(y, month, "gas")] = round2(Math.max(0, gas - (isRecent ? shellAmount : 0)));
    payments[payKey(y, month, "personal-care")] = personalCare;
    payments[payKey(y, month, "household")] = round2(Math.max(0, household - (isRecent ? targetAmount : 0)));
    payments[payKey(y, month, "dining")] = round2(Math.max(0, dining - starbucksAmount));
    payments[payKey(y, month, "entertainment")] = entertainment;
    payments[payKey(y, month, "misc")] = round2(Math.max(0, misc - amazonAmount));

    payments[payKey(y, month, "emergency")] = emergencyPlan;
    payments[payKey(y, month, "vacation")] = vacationPlan;
    payments[payKey(y, month, "car-maintenance")] = carMaintenancePlan;

    debtPaid[payKey(y, month, "chase-card")] = chasePlannedPayment;
    debtPaid[payKey(y, month, "auto-loan")] = autoPayment;
  }

  // Current month: start-of-month fixed bills, subscriptions, and debt payments settled;
  // savings funded from Paycheck #1; variable envelopes open for the rest of the month (dueDay 28).
  paycheckByMonth[monthKey(y, m)] = biweeklyPaycheck;
  payments[payKey(y, m, "rent")] = rent;
  payments[payKey(y, m, "car-insurance")] = carInsurance;
  payments[payKey(y, m, "electric")] = electric;
  payments[payKey(y, m, "water")] = water;
  payments[payKey(y, m, "internet")] = internet;
  payments[payKey(y, m, "phone")] = phone;
  payments[payKey(y, m, "netflix")] = netflix;
  payments[payKey(y, m, "spotify")] = spotify;
  payments[payKey(y, m, "amazon-prime")] = amazonPrime;

  // Savings contributions from first biweekly paycheck ($325 paid, $300 left to save from Paycheck #2).
  payments[payKey(y, m, "emergency")] = 200;
  payments[payKey(y, m, "vacation")] = 75;
  payments[payKey(y, m, "car-maintenance")] = 50;

  // Monthly debt payments completed for the current cycle (next due dates are next month).
  debtPaid[payKey(y, m, "chase-card")] = chasePlannedPayment;
  debtPaid[payKey(y, m, "auto-loan")] = autoPayment;

  // Current-month merchant transactions — strictly past dates (< todayDay) so none are future or in Coming Up.
  const currentSpends: Omit<Spend, "id" | "year" | "month">[] = [
    { name: "Costco", amount: 112.84, group: "Needs", day: 1, notes: "Groceries & pantry staples" },
    { name: "Trader Joe's", amount: 67.42, group: "Needs", day: 2, notes: "Weekly groceries & produce" },
    { name: "Shell", amount: 42.18, group: "Needs", day: 2, notes: "Gas fill-up" },
    { name: "Target", amount: 38.76, group: "Needs", day: 2, notes: "Household essentials" },
    { name: "Starbucks", amount: 6.45, group: "Wants", day: 3, notes: "Coffee" },
    { name: "Amazon", amount: 24.99, group: "Wants", day: 3, notes: "Household purchase" },
  ];
  for (const row of currentSpends) {
    if (row.day >= todayDay) continue;
    spends.push({
      id: `spend-${spendSeq++}`,
      name: row.name,
      amount: row.amount,
      group: row.group,
      year: y,
      month: m,
      day: row.day,
      notes: row.notes,
    });
  }

  // Biweekly income sources: recurring 2nd paycheck + recurring freelance + dated 3rd paychecks in 3-paycheck months.
  const incomeSources: IncomeSource[] = [
    {
      id: "second-paycheck",
      name: "Second biweekly paycheck",
      amount: biweeklyPaycheck,
      date: isoDate(y, m, secondPayday),
      monthly: true,
    },
    {
      id: "freelance-income",
      name: "Freelance income",
      amount: freelanceMonthly,
      date: isoDate(y, m, Math.min(10, new Date(y, m, 0).getDate())),
      monthly: true,
    },
  ];
  for (let month = 1; month <= m; month += 1) {
    const days = paydaysByMonth[month];
    if (days.length >= 3 && (month < m || days[2] <= todayDay)) {
      incomeSources.push({
        id: `third-paycheck-${y}-${month}`,
        name: "Third biweekly paycheck",
        amount: biweeklyPaycheck,
        date: isoDate(y, month, days[2]),
        monthly: false,
      });
    }
  }

  const priorYear = y - 1;
  const nextMonth = shiftMonth(y, m, 1);

  return {
    name: "Jessica Ramirez",
    /** Bundled demo avatar (public/demo-avatar.jpg) — same field users fill via Add photo. */
    photo: "/demo-avatar.jpg",
    night: false,
    colorway: "blush",
    cash: 0,
    paycheck: biweeklyPaycheck,
    paycheckByMonth,
    currency: "USD",
    language: "en",
    paycheckDay,
    startingBalance: 0,
    rollover: false,
    debtFocus: "interest",
    incomeSources,
    bills: [
      { id: "rent", name: "Apartment Rent", group: "Needs", dueDay: earlyDay(1), plan: rent },
      { id: "car-insurance", name: "GEICO — Car Insurance", group: "Needs", dueDay: earlyDay(2), plan: carInsurance },
      { id: "electric", name: "Duke Energy — Electricity", group: "Needs", dueDay: earlyDay(2), plan: electric },
      { id: "water", name: "Water & Utilities", group: "Needs", dueDay: earlyDay(2), plan: water },
      { id: "internet", name: "Spectrum — Internet", group: "Needs", dueDay: earlyDay(3), plan: internet },
      { id: "phone", name: "Verizon — Mobile Phone", group: "Needs", dueDay: earlyDay(3), plan: phone },
      { id: "groceries", name: "Groceries", group: "Needs", dueDay: variableDueDay, plan: groceries },
      { id: "gas", name: "Gas & Transportation", group: "Needs", dueDay: variableDueDay, plan: gas },
      { id: "personal-care", name: "Health & Personal Care", group: "Needs", dueDay: variableDueDay, plan: personalCare },
      { id: "household", name: "Household Essentials", group: "Needs", dueDay: variableDueDay, plan: household },
      { id: "netflix", name: "Netflix — Subscription", group: "Wants", dueDay: earlyDay(1), plan: netflix },
      { id: "spotify", name: "Spotify — Subscription", group: "Wants", dueDay: earlyDay(2), plan: spotify },
      { id: "amazon-prime", name: "Amazon Prime", group: "Wants", dueDay: earlyDay(3), plan: amazonPrime },
      { id: "dining", name: "Dining & Coffee", group: "Wants", dueDay: variableDueDay, plan: dining },
      { id: "entertainment", name: "Entertainment", group: "Wants", dueDay: variableDueDay, plan: entertainment },
      { id: "misc", name: "Miscellaneous", group: "Wants", dueDay: variableDueDay, plan: misc },
      {
        id: "emergency",
        name: "Emergency Fund",
        group: "Savings",
        dueDay: earlyDay(1),
        plan: emergencyPlan,
        fundId: "emergency-fund",
        goalId: "emergency-goal",
      },
      {
        id: "vacation",
        name: "Summer Vacation",
        group: "Savings",
        dueDay: earlyDay(2),
        plan: vacationPlan,
        fundId: "vacation-fund",
        goalId: "vacation-goal",
      },
      {
        id: "car-maintenance",
        name: "Car Maintenance Fund",
        group: "Savings",
        dueDay: earlyDay(3),
        plan: carMaintenancePlan,
        fundId: "car-maintenance-fund",
        goalId: "car-maintenance-goal",
      },
    ],
    debts: [
      {
        id: "chase-card",
        name: "Chase Freedom Credit Card",
        balance: 1850,
        original: 3200,
        minimum: chaseMinimum,
        apr: 24.99,
        dueDate: isoDate(nextMonth.year, nextMonth.month, 20),
      },
      {
        id: "auto-loan",
        name: "Auto Loan",
        balance: 8400,
        original: 16500,
        minimum: autoPayment,
        apr: 6.49,
        dueDate: isoDate(nextMonth.year, nextMonth.month, 15),
      },
    ],
    funds: [
      { id: "emergency-fund", name: "Emergency Fund", balance: 3250 },
      { id: "vacation-fund", name: "Summer Vacation", balance: 975 },
      { id: "car-maintenance-fund", name: "Car Maintenance Fund", balance: 450 },
    ],
    goals: [
      {
        id: "emergency-goal",
        name: "Emergency Fund",
        target: 10000,
        saved: 3250,
        due: isoDate(y + 2, 6, 30),
        note: "Building a three-month emergency cushion in high-yield savings.",
      },
      {
        id: "vacation-goal",
        name: "Summer Vacation",
        target: 2500,
        saved: 975,
        due: isoDate(y + 1, 7, 15),
        note: "Coastal summer trip — flights and lodging saved ahead of time.",
      },
      {
        id: "car-maintenance-goal",
        name: "Car Maintenance Fund",
        target: 1200,
        saved: 450,
        due: isoDate(y + 1, 10, 15),
        note: "Tires, brakes, and routine service buffer.",
      },
    ],
    payments,
    debtPaid,
    spends,
    archives: [
      {
        id: "archive-prior-year",
        label: `${priorYear} wrap-up`,
        year: priorYear,
        savedAt: isoDate(y, 1, 3) + "T15:00:00.000Z",
        income: 63_500,
        out: 48_940,
      },
    ],
    browseYear: y,
    browseMonth: m,
  };
}

export type Snapshot = {
  needsLeft: number;
  savingsPlan: number;
  savingsPaid: number;
  leftToSave: number;
  extra: number;
  safe: number;
  paidSoFar: number;
  dueThisMonth: number;
  assets: number;
  liabilities: number;
  score: "A" | "B" | "C";
};

function monthIncome(state: State, year: number, month: number, withRollover: boolean) {
  let income = paycheckFor(state, year, month) + extraIncomeFor(state, year, month);
  // Cash + starting balance (±) shape this month's pot: paycheck 3000 + cash 500 + (-1000) = 2500.
  if (year === TODAY.year && month === TODAY.month) {
    income += state.cash + state.startingBalance;
  }
  if (withRollover && state.rollover) {
    const prevYear = month === 1 ? year - 1 : year;
    const prevMonth = month === 1 ? 12 : month - 1;
    const previous = snapshotCore(state, prevYear, prevMonth, false);
    income += Math.max(0, previous.safe);
  }
  return income;
}

function snapshotCore(state: State, year: number, month: number, withRollover: boolean): Snapshot {
  const paid = (id: string) => state.payments[payKey(year, month, id)] ?? 0;
  const needsLeft = state.bills
    .filter((bill) => bill.group === "Needs")
    .reduce((sum, bill) => sum + Math.max(0, bill.plan - paid(bill.id)), 0);
  const savings = state.bills.filter((bill) => bill.group === "Savings");
  const savingsPlan = savings.reduce((sum, bill) => sum + bill.plan, 0);
  const savingsPaid = savings.reduce((sum, bill) => sum + Math.min(bill.plan, paid(bill.id)), 0);
  const leftToSave = Math.max(0, savingsPlan - savingsPaid);
  const billsPaid = state.bills.reduce((sum, bill) => sum + Math.min(bill.plan, paid(bill.id)), 0);
  const billsLeft = state.bills.reduce((sum, bill) => sum + Math.max(0, bill.plan - paid(bill.id)), 0);
  const debtPaidTotal = state.debts.reduce(
    (sum, debt) => sum + (state.debtPaid[payKey(year, month, debt.id)] ?? 0),
    0,
  );
  const debtLeft = state.debts.reduce(
    (sum, debt) => sum + Math.max(0, debt.minimum - (state.debtPaid[payKey(year, month, debt.id)] ?? 0)),
    0,
  );
  const extra = state.spends
    .filter((spend) => spend.year === year && spend.month === month)
    .reduce((sum, spend) => sum + spend.amount, 0);
  const income = monthIncome(state, year, month, withRollover);
  // Paycheck pot: already paid out + still obligated + extras → what's left is safe.
  const paidOut = billsPaid + debtPaidTotal + extra;
  const dueThisMonth = billsLeft + debtLeft;
  const safe = income - paidOut - dueThisMonth;
  const paidSoFar = paidOut;
  const assets = state.funds.reduce((sum, fund) => sum + fund.balance, 0);
  const liabilities = state.debts.reduce((sum, debt) => sum + debt.balance, 0);
  let score: Snapshot["score"] = "B";
  if (safe <= 0 || paidSoFar > income) score = "C";
  else if (savingsPaid > 0 && paidSoFar <= income * 0.8) score = "A";
  return { needsLeft, savingsPlan, savingsPaid, leftToSave, extra, safe, paidSoFar, dueThisMonth, assets, liabilities, score };
}

export function snapshot(state: State, year: number, month: number): Snapshot {
  return snapshotCore(state, year, month, true);
}

export type Urgency = "overdue" | "soon" | "later";

export type Upcoming = {
  id: string;
  name: string;
  year: number;
  month: number;
  dueDay: number;
  plan: number;
  paid: number;
  left: number;
  urgency: Urgency;
  kind: "bill" | "spend" | "debt";
};

/** Hours left until end of the due day on the person's device clock. */
function hoursUntilDue(year: number, month: number, day: number) {
  const now = new Date();
  const dueEnd = new Date(year, month - 1, day, 23, 59, 59, 999);
  return (dueEnd.getTime() - now.getTime()) / 3_600_000;
}

/** Overdue · Due soon if under 36h · Later from 36h up to ~2 weeks. */
function urgencyFromHours(hoursLeft: number): Urgency | null {
  if (hoursLeft < 0) return "overdue";
  if (hoursLeft < 36) return "soon";
  if (hoursLeft <= 14 * 24) return "later";
  return null;
}

/** Cap the list: overdue 2 · due soon 3 · later 2 (most imminent first). */
function takeByUrgency(rows: Upcoming[]): Upcoming[] {
  const bySoonest = (a: Upcoming, b: Upcoming) =>
    hoursUntilDue(a.year, a.month, a.dueDay) - hoursUntilDue(b.year, b.month, b.dueDay) || a.name.localeCompare(b.name);
  const overdue = rows.filter((row) => row.urgency === "overdue").sort(bySoonest).slice(0, 2);
  const soon = rows.filter((row) => row.urgency === "soon").sort(bySoonest).slice(0, 3);
  const later = rows.filter((row) => row.urgency === "later").sort(bySoonest).slice(0, 2);
  return [...overdue, ...soon, ...later].sort(bySoonest);
}

export function comingUp(state: State): Upcoming[] {
  const { year, month } = TODAY;
  const bills: Upcoming[] = [];
  for (const bill of state.bills) {
    if (bill.group !== "Needs" && bill.group !== "Wants") continue;
    const paid = state.payments[payKey(year, month, bill.id)] ?? 0;
    const left = Math.max(0, bill.plan - paid);
    const urgency = urgencyFromHours(hoursUntilDue(year, month, bill.dueDay));
    if (!urgency || bill.plan <= 0 || left <= 0) continue;
    bills.push({
      id: bill.id,
      name: bill.name,
      year,
      month,
      dueDay: bill.dueDay,
      plan: bill.plan,
      paid,
      left,
      urgency,
      kind: "bill",
    });
  }
  const debts: Upcoming[] = [];
  for (const debt of state.debts) {
    const paid = state.debtPaid[payKey(year, month, debt.id)] ?? 0;
    const plan = Math.max(debt.minimum, paid);
    const left = Math.max(0, plan - paid);
    if (left <= 0 || plan <= 0) continue;
    const when = debtDueWhen(debt);
    const urgency = urgencyFromHours(hoursUntilDue(when.year, when.month, when.day));
    if (!urgency) continue;
    debts.push({
      id: debt.id,
      name: debt.name,
      year: when.year,
      month: when.month,
      dueDay: when.day,
      plan,
      paid,
      left,
      urgency,
      kind: "debt",
    });
  }
  // Past spends belong in the log — only surface upcoming ones here.
  const spends: Upcoming[] = [];
  for (const spend of state.spends) {
    if (spend.group !== "Needs" && spend.group !== "Wants") continue;
    const hoursLeft = hoursUntilDue(spend.year, spend.month, spend.day);
    const urgency = urgencyFromHours(hoursLeft);
    if (!urgency || hoursLeft < 0) continue;
    spends.push({
      id: spend.id,
      name: spend.name,
      year: spend.year,
      month: spend.month,
      dueDay: spend.day,
      plan: spend.amount,
      paid: 0,
      left: spend.amount,
      urgency,
      kind: "spend",
    });
  }
  return takeByUrgency([...bills, ...debts, ...spends]);
}

export type LogRow = {
  id: string;
  year: number;
  month: number;
  day: number;
  name: string;
  group: Group | string;
  amount: number;
  notes: string;
};

export function chartTransactionRows(state: State, year: number, month: number): LogRow[] {
  return transactionLog(state, year, month).filter(
    (row) => row.group === "Needs" || row.group === "Wants" || row.group === "Debt",
  );
}

export function transactionLog(state: State, year: number, month: number): LogRow[] {
  const spends: LogRow[] = state.spends
    .filter((spend) => spend.year === year && spend.month === month)
    .map((spend) => ({
      id: spend.id,
      year: spend.year,
      month: spend.month,
      day: spend.day,
      name: spend.name,
      group: spend.group,
      amount: spend.amount,
      notes: spend.notes,
    }));
  const bills: LogRow[] = [];
  for (const bill of state.bills) {
    const paid = state.payments[payKey(year, month, bill.id)] ?? 0;
    if (paid <= 0) continue;
    bills.push({
      id: `pay-${bill.id}`,
      year,
      month,
      day: bill.dueDay,
      name: bill.name,
      group: bill.group,
      amount: paid,
      notes: "",
    });
  }
  const debts: LogRow[] = [];
  for (const debt of state.debts) {
    const paid = state.debtPaid[payKey(year, month, debt.id)] ?? 0;
    if (paid <= 0) continue;
    const when = debtDueWhen(debt);
    debts.push({
      id: `debt-pay-${debt.id}`,
      year,
      month,
      day: when.year === year && when.month === month ? when.day : 1,
      name: debt.name,
      group: "Debt",
      amount: paid,
      notes: "",
    });
  }
  return [...spends, ...bills, ...debts].sort((a, b) => a.day - b.day || a.name.localeCompare(b.name));
}

export function yearReview(state: State, year: number) {
  return MONTHS.map((_, index) => {
    const month = index + 1;
    const figures = snapshot(state, year, month);
    const income = monthIncome(state, year, month, true);
    const spent = figures.paidSoFar;
    return { month, income, out: spent, net: income - spent };
  });
}
