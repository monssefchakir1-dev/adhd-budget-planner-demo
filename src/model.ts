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

/** Add `offset` calendar days safely across month, leap-year, and year boundaries. */
function addCalendarDays(year: number, month: number, day: number, offset: number) {
  const dt = new Date(year, month - 1, day + offset);
  return { year: dt.getFullYear(), month: dt.getMonth() + 1, day: dt.getDate() };
}

/** Biweekly Friday paydays grouped by month (1–12) for any calendar year. */
function biweeklyPaydaysByMonth(year: number) {
  const byMonth: Record<number, number[]> = {};
  for (let month = 1; month <= 12; month += 1) byMonth[month] = [];
  const anchorUtc = Date.UTC(2026, 0, 2);
  const yearStartUtc = Date.UTC(year, 0, 1);
  const yearEndUtc = Date.UTC(year, 11, 31);
  const stepMs = 14 * 86_400_000;
  const stepsFromAnchor = Math.ceil((yearStartUtc - anchorUtc) / stepMs);
  for (let t = anchorUtc + stepsFromAnchor * stepMs; t <= yearEndUtc; t += stepMs) {
    const dt = new Date(t);
    byMonth[dt.getUTCMonth() + 1].push(dt.getUTCDate());
  }
  return byMonth;
}

/** Demo seed: Jessica Ramirez (New York City) — realistic NYC working professional scenario. */
export function seed(): State {
  const y = TODAY.year;
  const m = TODAY.month;
  const todayDay = TODAY.day;
  const lastDayOfMonth = new Date(y, m, 0).getDate();
  const earlyDay = (day: number) => Math.min(day, todayDay);
  const upcomingDay = (offset: number) => Math.min(lastDayOfMonth, todayDay + offset);
  const round2 = (n: number) => Math.round(n * 100) / 100;

  // Biweekly take-home paychecks (NYC salaried professional, ~$118k gross, 26 paydays/year) + monthly consulting.
  const biweeklyPaycheck = 2940;
  const consultingMonthly = 385;
  const paydaysCurrentYear = biweeklyPaydaysByMonth(y);
  const paydaysPriorYear = biweeklyPaydaysByMonth(y - 1);
  const currentMonthPaydays = paydaysCurrentYear[m];
  const paycheckDay = currentMonthPaydays[0] ?? 1;
  const secondPayday = currentMonthPaydays[1] ?? Math.min(18, lastDayOfMonth);

  // Variable envelopes stay anchored to month-end so they never turn overdue on any day (including Feb 28/29 & day 31).
  const variableDueDay = lastDayOfMonth;

  // Monthly NYC Needs bills & envelopes.
  const rent = 2285;
  const rentersInsurance = 18.75;
  const internet = 79.99;
  const conEdison = 118.45;
  const verizon = 68.5;
  const groceries = 420;
  const transit = 148;
  const healthPharmacy = 115;
  const household = 95;

  // Monthly NYC Wants subscriptions & lifestyle envelopes.
  const netflix = 17.99;
  const amazonPrime = 14.99;
  const spotify = 11.99;
  const nycGym = 44.99;
  const dining = 245;
  const entertainment = 145;
  const shopping = 135;

  // Monthly Savings contributions ($950/mo total, synced 1:1 with funds & linked goals).
  const emergencyPlan = 450;
  const movingPlan = 175;
  const vacationPlan = 185;
  const profDevPlan = 75;
  const holidayGiftsPlan = 65;

  // Monthly NYC Debt portfolio (strictly in debts/debtPaid — never duplicated in bills; no auto loan).
  const chaseMin = 95;
  const chasePastPayment = 185;
  const amexMin = 65;
  const amexPastPayment = 115;
  const studentLoanMin = 238.4;

  const payments: Record<string, number> = {};
  const debtPaid: Record<string, number> = {};
  const paycheckByMonth: Record<string, number> = {};
  const spends: Spend[] = [];
  const incomeSources: IncomeSource[] = [
    {
      id: "second-paycheck",
      name: "Second biweekly paycheck",
      amount: biweeklyPaycheck,
      date: isoDate(y, m, secondPayday),
      monthly: true,
    },
    {
      id: "consulting-income",
      name: "Freelance brand consulting",
      amount: consultingMonthly,
      date: isoDate(y, m, Math.min(10, lastDayOfMonth)),
      monthly: true,
    },
  ];

  let spendSeq = 0;

  // Build coherent historical completed months:
  // all prior months in the current year, plus trailing prior-year months when early in the year (min 6 months history).
  const historicalMonths: { year: number; month: number }[] = [];
  const trailingPriorCount = Math.max(0, 6 - (m - 1));
  for (let month = 12 - trailingPriorCount + 1; month <= 12; month += 1) {
    historicalMonths.push({ year: y - 1, month });
  }
  for (let month = 1; month < m; month += 1) {
    historicalMonths.push({ year: y, month });
  }

  for (let idx = 0; idx < historicalMonths.length; idx += 1) {
    const { year: hy, month: hm } = historicalMonths[idx];
    const hLast = new Date(hy, hm, 0).getDate();
    const hDay = (d: number) => Math.min(d, hLast);
    paycheckByMonth[monthKey(hy, hm)] = biweeklyPaycheck;

    const hPaydays = (hy === y ? paydaysCurrentYear : paydaysPriorYear)[hm] ?? [];
    if (hPaydays.length >= 3) {
      incomeSources.push({
        id: `third-paycheck-${hy}-${hm}`,
        name: "Third biweekly paycheck",
        amount: biweeklyPaycheck,
        date: isoDate(hy, hm, hPaydays[2]),
        monthly: false,
      });
    }

    const wobble = ((hm % 4) - 1.5) * 2.15;
    const isRecent = idx >= historicalMonths.length - 3;

    const tjAmount = round2(71.34 + wobble);
    const omnyAmount = 34;
    const wfAmount = isRecent || hm % 2 === 0 ? round2(56.42 + (hm % 3) * 3.15) : 0;
    const cvsAmount = isRecent ? round2(21.65 + (hm % 3) * 2.4) : 0;
    const targetAmount = isRecent || hm % 2 === 1 ? round2(34.8 + (hm % 4) * 2.25) : 0;
    const uberAmount = isRecent ? round2(19.45 + (hm % 3) * 2.75) : 0;
    const coffeeAmount = round2(7.15 + (hm % 3) * 0.65);
    const diningSpotAmount = hm % 2 === 0 ? round2(28.4 + (hm % 3) * 4.2) : 0;
    const amazonAmount = hm % 2 === 1 || isRecent ? round2(26.95 + (hm % 4) * 4.1) : 0;

    spends.push(
      {
        id: `spend-${spendSeq++}`,
        name: "Trader Joe's",
        amount: tjAmount,
        group: "Needs",
        year: hy,
        month: hm,
        day: hDay(4),
        notes: "Weekly groceries & produce — Union Square",
      },
      {
        id: `spend-${spendSeq++}`,
        name: "OMNY / MTA",
        amount: omnyAmount,
        group: "Needs",
        year: hy,
        month: hm,
        day: hDay(8),
        notes: "Weekly subway & bus fare cap",
      },
      {
        id: `spend-${spendSeq++}`,
        name: hm % 2 === 0 ? "Starbucks" : "Joe Coffee NYC",
        amount: coffeeAmount,
        group: "Wants",
        year: hy,
        month: hm,
        day: hDay(11),
        notes: "Morning oat latte",
      },
    );

    if (wfAmount > 0) {
      spends.push({
        id: `spend-${spendSeq++}`,
        name: "Whole Foods Market",
        amount: wfAmount,
        group: "Needs",
        year: hy,
        month: hm,
        day: hDay(14),
        notes: "Fresh produce & meal prep",
      });
    }
    if (cvsAmount > 0) {
      spends.push({
        id: `spend-${spendSeq++}`,
        name: "CVS Pharmacy",
        amount: cvsAmount,
        group: "Needs",
        year: hy,
        month: hm,
        day: hDay(16),
        notes: "Pharmacy & personal care",
      });
    }
    if (targetAmount > 0) {
      spends.push({
        id: `spend-${spendSeq++}`,
        name: "Target",
        amount: targetAmount,
        group: "Needs",
        year: hy,
        month: hm,
        day: hDay(19),
        notes: "Apartment & cleaning supplies",
      });
    }
    if (uberAmount > 0) {
      spends.push({
        id: `spend-${spendSeq++}`,
        name: "Uber",
        amount: uberAmount,
        group: "Needs",
        year: hy,
        month: hm,
        day: hDay(21),
        notes: "Late-evening rideshare home",
      });
    }
    if (diningSpotAmount > 0) {
      spends.push({
        id: `spend-${spendSeq++}`,
        name: "Sweetgreen",
        amount: diningSpotAmount,
        group: "Wants",
        year: hy,
        month: hm,
        day: hDay(23),
        notes: "Workday lunches — Midtown",
      });
    }
    if (amazonAmount > 0) {
      spends.push({
        id: `spend-${spendSeq++}`,
        name: "Amazon",
        amount: amazonAmount,
        group: "Wants",
        year: hy,
        month: hm,
        day: hDay(25),
        notes: "Home & desk essentials",
      });
    }

    // Seasonal NYC Con Edison variation (summer AC peak, milder spring/fall; capped at plan).
    const seasonalConEd =
      hm >= 7 && hm <= 8 ? conEdison : hm >= 4 && hm <= 5 ? round2(conEdison - 16.2) : round2(conEdison - 6.8 + (hm % 3) * 2.1);

    payments[payKey(hy, hm, "rent")] = rent;
    payments[payKey(hy, hm, "renters-insurance")] = rentersInsurance;
    payments[payKey(hy, hm, "internet")] = internet;
    payments[payKey(hy, hm, "con-edison")] = round2(Math.min(conEdison, Math.max(0, seasonalConEd)));
    payments[payKey(hy, hm, "verizon")] = verizon;
    payments[payKey(hy, hm, "netflix")] = netflix;
    payments[payKey(hy, hm, "amazon-prime")] = amazonPrime;
    payments[payKey(hy, hm, "spotify")] = spotify;
    payments[payKey(hy, hm, "nyc-gym")] = nycGym;

    // Subtract itemized spends from matching variable envelopes so historical totals have zero double-counting.
    payments[payKey(hy, hm, "groceries")] = round2(Math.max(0, groceries - tjAmount - wfAmount));
    payments[payKey(hy, hm, "transit")] = round2(Math.max(0, transit - omnyAmount - uberAmount));
    payments[payKey(hy, hm, "health-pharmacy")] = round2(Math.max(0, healthPharmacy - cvsAmount));
    payments[payKey(hy, hm, "household")] = round2(Math.max(0, household - targetAmount));
    payments[payKey(hy, hm, "dining")] = round2(Math.max(0, dining - coffeeAmount - diningSpotAmount));
    payments[payKey(hy, hm, "entertainment")] = round2(entertainment - (hm % 3) * 8.5);
    payments[payKey(hy, hm, "shopping")] = round2(Math.max(0, shopping - amazonAmount));

    payments[payKey(hy, hm, "emergency")] = emergencyPlan;
    payments[payKey(hy, hm, "moving")] = movingPlan;
    payments[payKey(hy, hm, "vacation")] = vacationPlan;
    payments[payKey(hy, hm, "prof-dev")] = profDevPlan;
    payments[payKey(hy, hm, "holiday-gifts")] = holidayGiftsPlan;

    debtPaid[payKey(hy, hm, "chase-sapphire")] = chasePastPayment;
    debtPaid[payKey(hy, hm, "amex-blue")] = amexPastPayment;
    debtPaid[payKey(hy, hm, "aidvantage-loan")] = studentLoanMin;
  }

  // Include current-month 3rd paycheck only if it has already landed (<= todayDay).
  if (currentMonthPaydays.length >= 3 && currentMonthPaydays[2] <= todayDay) {
    incomeSources.push({
      id: `third-paycheck-${y}-${m}`,
      name: "Third biweekly paycheck",
      amount: biweeklyPaycheck,
      date: isoDate(y, m, currentMonthPaydays[2]),
      monthly: false,
    });
  }

  // Current month: early fixed obligations settled; upcoming bills left open to populate Coming Up naturally.
  paycheckByMonth[monthKey(y, m)] = biweeklyPaycheck;
  payments[payKey(y, m, "rent")] = rent;
  payments[payKey(y, m, "renters-insurance")] = rentersInsurance;
  payments[payKey(y, m, "netflix")] = netflix;
  payments[payKey(y, m, "amazon-prime")] = amazonPrime;

  // Variable envelopes with realistic varied progress (nearly spent, partially used, plenty remaining).
  payments[payKey(y, m, "groceries")] = 164.3;
  payments[payKey(y, m, "transit")] = 118.4;
  payments[payKey(y, m, "health-pharmacy")] = 24.5;
  payments[payKey(y, m, "household")] = 41.25;
  payments[payKey(y, m, "dining")] = 148.65;
  payments[payKey(y, m, "entertainment")] = 32;
  payments[payKey(y, m, "shopping")] = 112.4;

  // Savings contributions from Paycheck #1 ($525 paid, $425 left to save from Paycheck #2).
  payments[payKey(y, m, "emergency")] = 250;
  payments[payKey(y, m, "moving")] = 100;
  payments[payKey(y, m, "vacation")] = 100;
  payments[payKey(y, m, "prof-dev")] = 40;
  payments[payKey(y, m, "holiday-gifts")] = 35;

  // Federal student loan already settled this cycle; Chase & Amex cards open with upcoming due dates.
  debtPaid[payKey(y, m, "aidvantage-loan")] = studentLoanMin;

  // Current-month NYC merchant transactions — strictly past dates (< todayDay) so zero future completed transactions exist.
  const currentSpends: Omit<Spend, "id" | "year" | "month">[] = [
    { name: "Trader Joe's", amount: 68.42, group: "Needs", day: 1, notes: "Weekly groceries & produce — Union Square" },
    { name: "OMNY / MTA", amount: 34, group: "Needs", day: 1, notes: "Weekly subway & bus fare cap" },
    { name: "Whole Foods Market", amount: 52.18, group: "Needs", day: 2, notes: "Fresh produce & proteins — Williamsburg" },
    { name: "CVS Pharmacy", amount: 19.45, group: "Needs", day: 2, notes: "Prescription copay & toiletries" },
    { name: "Target", amount: 31.76, group: "Needs", day: 2, notes: "Paper goods & apartment essentials" },
    { name: "Starbucks", amount: 6.85, group: "Wants", day: 3, notes: "Iced oat latte before commute" },
    { name: "Uber", amount: 17.4, group: "Needs", day: 3, notes: "Late-evening rideshare home from SoHo" },
    { name: "Amazon", amount: 18.28, group: "Wants", day: 3, notes: "Kitchen organizer & desk lamp bulb" },
    { name: "Sweetgreen", amount: 17.85, group: "Wants", day: 7, notes: "Weekday work lunch — Midtown" },
    { name: "Joe Coffee NYC", amount: 6.75, group: "Wants", day: 11, notes: "Cortado & almond croissant" },
    { name: "Trader Joe's", amount: 64.3, group: "Needs", day: 16, notes: "Mid-month pantry & produce restock" },
    { name: "Uber", amount: 21.6, group: "Needs", day: 21, notes: "Rainy-evening ride from Penn Station" },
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

  const priorYear = y - 1;
  const nextMonth = shiftMonth(y, m, 1);
  const chaseDue = addCalendarDays(y, m, todayDay, 3);
  const amexDue = addCalendarDays(y, m, todayDay, 8);
  const completedGoalMonth = shiftMonth(y, m, -2);

  return {
    name: "Jessica Ramirez",
    /** Bundled demo avatar (public/demo-avatar.jpg) — same field users fill via Add photo. */
    photo: "/demo-avatar.jpg",
    night: false,
    colorway: "blush",
    cash: 145,
    paycheck: biweeklyPaycheck,
    paycheckByMonth,
    currency: "USD",
    language: "en",
    paycheckDay,
    startingBalance: 320,
    rollover: false,
    debtFocus: "interest",
    incomeSources,
    bills: [
      { id: "rent", name: "NYC Apartment Rent", group: "Needs", dueDay: 1, plan: rent },
      { id: "renters-insurance", name: "Lemonade — Renters Insurance", group: "Needs", dueDay: earlyDay(2), plan: rentersInsurance },
      { id: "internet", name: "Spectrum — Home Internet", group: "Needs", dueDay: upcomingDay(0), plan: internet },
      { id: "con-edison", name: "Con Edison — Electric & Gas", group: "Needs", dueDay: upcomingDay(1), plan: conEdison },
      { id: "verizon", name: "Verizon — Mobile Phone", group: "Needs", dueDay: upcomingDay(4), plan: verizon },
      { id: "groceries", name: "Groceries", group: "Needs", dueDay: variableDueDay, plan: groceries },
      { id: "transit", name: "MTA / OMNY & Transit", group: "Needs", dueDay: variableDueDay, plan: transit },
      { id: "health-pharmacy", name: "Health & Pharmacy", group: "Needs", dueDay: variableDueDay, plan: healthPharmacy },
      { id: "household", name: "Household & Laundry", group: "Needs", dueDay: variableDueDay, plan: household },
      { id: "netflix", name: "Netflix", group: "Wants", dueDay: earlyDay(3), plan: netflix },
      { id: "amazon-prime", name: "Amazon Prime", group: "Wants", dueDay: earlyDay(3), plan: amazonPrime },
      { id: "spotify", name: "Spotify", group: "Wants", dueDay: upcomingDay(7), plan: spotify },
      { id: "nyc-gym", name: "NYC Gym Membership", group: "Wants", dueDay: upcomingDay(10), plan: nycGym },
      { id: "dining", name: "Dining & Coffee", group: "Wants", dueDay: variableDueDay, plan: dining },
      { id: "entertainment", name: "City Outings & Entertainment", group: "Wants", dueDay: variableDueDay, plan: entertainment },
      { id: "shopping", name: "Shopping & Personal", group: "Wants", dueDay: variableDueDay, plan: shopping },
      {
        id: "emergency",
        name: "Emergency Fund (HYSA)",
        group: "Savings",
        dueDay: 1,
        plan: emergencyPlan,
        fundId: "emergency-fund",
        goalId: "emergency-goal",
      },
      {
        id: "moving",
        name: "Moving & Apartment Fund",
        group: "Savings",
        dueDay: earlyDay(2),
        plan: movingPlan,
        fundId: "moving-fund",
        goalId: "moving-goal",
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
        id: "prof-dev",
        name: "Professional Development",
        group: "Savings",
        dueDay: earlyDay(3),
        plan: profDevPlan,
        fundId: "prof-dev-fund",
        goalId: "prof-dev-goal",
      },
      {
        id: "holiday-gifts",
        name: "Holiday & Gifts Fund",
        group: "Savings",
        dueDay: secondPayday,
        plan: holidayGiftsPlan,
        fundId: "holiday-gifts-fund",
      },
    ],
    debts: [
      {
        id: "chase-sapphire",
        name: "Chase Sapphire Preferred",
        balance: 2140.5,
        original: 4200,
        minimum: chaseMin,
        apr: 23.99,
        dueDate: isoDate(chaseDue.year, chaseDue.month, chaseDue.day),
      },
      {
        id: "amex-blue",
        name: "Amex Blue Cash Everyday",
        balance: 1185.25,
        original: 2600,
        minimum: amexMin,
        apr: 21.49,
        dueDate: isoDate(amexDue.year, amexDue.month, amexDue.day),
      },
      {
        id: "aidvantage-loan",
        name: "Aidvantage — Federal Student Loan",
        balance: 14620,
        original: 24500,
        minimum: studentLoanMin,
        apr: 5.28,
        dueDate: isoDate(nextMonth.year, nextMonth.month, 2),
      },
    ],
    funds: [
      { id: "emergency-fund", name: "Emergency Fund (HYSA)", balance: 6840 },
      { id: "moving-fund", name: "Moving & Apartment Fund", balance: 2150 },
      { id: "vacation-fund", name: "Summer Vacation", balance: 1640 },
      { id: "prof-dev-fund", name: "Professional Development", balance: 460 },
      { id: "holiday-gifts-fund", name: "Holiday & Gifts Fund", balance: 520 },
    ],
    goals: [
      {
        id: "emergency-goal",
        name: "Emergency Fund (HYSA)",
        target: 15000,
        saved: 6840,
        due: isoDate(y + 2, 6, 30),
        note: "3–4 months of NYC rent and living costs in high-yield savings.",
      },
      {
        id: "moving-goal",
        name: "Moving & Apartment Fund",
        target: 4500,
        saved: 2150,
        due: isoDate(y + 1, 9, 1),
        note: "Security deposit, movers, and lease renewal cushion.",
      },
      {
        id: "vacation-goal",
        name: "Summer Vacation",
        target: 2800,
        saved: 1640,
        due: isoDate(y + 1, 7, 15),
        note: "Summer flights and hotel paid upfront without card debt.",
      },
      {
        id: "prof-dev-goal",
        name: "Professional Development",
        target: 1200,
        saved: 460,
        due: isoDate(y + 1, 11, 15),
        note: "Product & analytics workshops and annual conference pass.",
      },
      {
        id: "home-office-goal",
        name: "Home Office Setup",
        target: 950,
        saved: 950,
        due: isoDate(completedGoalMonth.year, completedGoalMonth.month, 15),
        note: "Ergonomic desk chair and 4K monitor — funded and completed.",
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
        income: 81_060,
        out: 65_420,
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
