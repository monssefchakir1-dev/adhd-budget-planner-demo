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

/** Demo seed: average US working woman with several months of lived-in history. */
export function seed(): State {
  const y = TODAY.year;
  const m = TODAY.month;
  const paycheck = 3850;
  const sideHustle = 220;

  // Recurring envelope plans (Needs / Wants / Savings).
  const rent = 1325;
  const electric = 98;
  const internet = 70;
  const phone = 78;
  const groceries = 420;
  const carInsurance = 128;
  const gas = 160;
  const dining = 150;
  const streaming = 38;
  const shopping = 100;
  const emergencyPlan = 200;
  const vacationPlan = 125;

  // Debt minimums (paid monthly).
  const creditMin = 85;
  const studentMin = 185;
  const autoMin = 295;

  const payments: Record<string, number> = {};
  const debtPaid: Record<string, number> = {};
  const paycheckByMonth: Record<string, number> = {};
  const spends: Spend[] = [];

  // Lock paycheck history for the past 5 months + current (small raise mid-window).
  for (let back = 5; back >= 0; back -= 1) {
    const when = shiftMonth(y, m, -back);
    const amount = back >= 3 ? 3725 : paycheck;
    paycheckByMonth[monthKey(when.year, when.month)] = amount;
  }

  // Full recurring payments for past months; current month nearly complete (end of month).
  for (let back = 5; back >= 0; back -= 1) {
    const when = shiftMonth(y, m, -back);
    const current = back === 0;
    const electricPaid = current ? electric : electric + (back % 2 === 0 ? 6 : -4);
    const groceryPaid = current ? 390 : groceries;
    const diningPaid = current ? 120 : dining;
    const shoppingPaid = current ? 65 : shopping;

    payments[payKey(when.year, when.month, "rent")] = rent;
    payments[payKey(when.year, when.month, "electric")] = Math.max(0, electricPaid);
    payments[payKey(when.year, when.month, "internet")] = internet;
    payments[payKey(when.year, when.month, "phone")] = phone;
    payments[payKey(when.year, when.month, "groceries")] = groceryPaid;
    payments[payKey(when.year, when.month, "car-insurance")] = carInsurance;
    payments[payKey(when.year, when.month, "gas")] = gas;
    payments[payKey(when.year, when.month, "dining")] = diningPaid;
    payments[payKey(when.year, when.month, "streaming")] = streaming;
    payments[payKey(when.year, when.month, "shopping")] = shoppingPaid;
    payments[payKey(when.year, when.month, "emergency")] = emergencyPlan;
    payments[payKey(when.year, when.month, "vacation")] = current ? 100 : vacationPlan;

    debtPaid[payKey(when.year, when.month, "chase-card")] = current ? creditMin + 40 : creditMin + (back === 2 ? 60 : 25);
    debtPaid[payKey(when.year, when.month, "student-loan")] = studentMin;
    debtPaid[payKey(when.year, when.month, "auto-loan")] = autoMin;
  }

  // Extra one-off spends across recent months (US stores / everyday life).
  const spendSeed: Omit<Spend, "id" | "year" | "month">[] = [
    { name: "Target run", amount: 47.82, group: "Needs", day: 6, notes: "Household + toiletries" },
    { name: "Trader Joe's", amount: 62.15, group: "Needs", day: 11, notes: "Weekly groceries top-up" },
    { name: "Shell gas station", amount: 48.4, group: "Needs", day: 9, notes: "" },
    { name: "CVS Pharmacy", amount: 24.67, group: "Needs", day: 16, notes: "Prescription copay" },
    { name: "Starbucks", amount: 6.45, group: "Wants", day: 3, notes: "" },
    { name: "Chipotle", amount: 14.85, group: "Wants", day: 7, notes: "" },
    { name: "Amazon", amount: 39.99, group: "Wants", day: 13, notes: "Kitchen organizer" },
    { name: "Uber", amount: 18.2, group: "Wants", day: 19, notes: "Night out downtown" },
    { name: "Hulu add-on", amount: 9.99, group: "Wants", day: 8, notes: "" },
  ];

  let spendSeq = 0;
  for (let back = 4; back >= 0; back -= 1) {
    const when = shiftMonth(y, m, -back);
    for (const row of spendSeed) {
      // Skip a couple of rows in older months so history isn't identical.
      if (back >= 3 && (row.day === 19 || row.day === 13)) continue;
      if (back === 0 && row.day > TODAY.day) continue;
      const wobble = ((back + row.day) % 5) * 0.35;
      spends.push({
        id: `spend-${spendSeq++}`,
        name: row.name,
        amount: Math.round((row.amount + wobble) * 100) / 100,
        group: row.group,
        year: when.year,
        month: when.month,
        day: Math.min(row.day, new Date(when.year, when.month, 0).getDate()),
        notes: row.notes,
      });
    }
  }

  // A few larger one-offs that make the log feel real.
  const twoBack = shiftMonth(y, m, -2);
  const oneBack = shiftMonth(y, m, -1);
  spends.push(
    {
      id: `spend-${spendSeq++}`,
      name: "Costco",
      amount: 126.4,
      group: "Needs",
      year: twoBack.year,
      month: twoBack.month,
      day: 18,
      notes: "Bulk household + snacks",
    },
    {
      id: `spend-${spendSeq++}`,
      name: "Delta Airlines",
      amount: 218,
      group: "Wants",
      year: oneBack.year,
      month: oneBack.month,
      day: 4,
      notes: "Holiday flight deposit",
    },
    {
      id: `spend-${spendSeq++}`,
      name: "Sephora",
      amount: 42.5,
      group: "Wants",
      year: oneBack.year,
      month: oneBack.month,
      day: 22,
      notes: "",
    },
  );

  const priorYear = y - 1;
  const creditBalance = 2840;
  const creditOriginal = 4500;
  const nextMonth = shiftMonth(y, m, 1);

  return {
    name: "Jessica Ramirez",
    photo: "",
    night: false,
    colorway: "clay",
    cash: 185,
    paycheck,
    paycheckByMonth,
    currency: "USD",
    language: "en",
    paycheckDay: 1,
    startingBalance: 0,
    rollover: false,
    debtFocus: "interest",
    incomeSources: [
      {
        id: "side-instacart",
        name: "Instacart side hustle",
        amount: sideHustle,
        date: isoDate(y, m, 15),
        monthly: true,
      },
      {
        id: "bonus-q3",
        name: "Work performance bonus",
        amount: 450,
        date: isoDate(oneBack.year, oneBack.month, 20),
        monthly: false,
      },
    ],
    bills: [
      { id: "rent", name: "Rent — Oakwood Apts", group: "Needs", dueDay: 1, plan: rent },
      { id: "electric", name: "Duke Energy", group: "Needs", dueDay: 14, plan: electric },
      { id: "internet", name: "Spectrum Internet", group: "Needs", dueDay: 10, plan: internet },
      { id: "phone", name: "T-Mobile", group: "Needs", dueDay: 22, plan: phone },
      { id: "groceries", name: "Groceries", group: "Needs", dueDay: 28, plan: groceries },
      { id: "car-insurance", name: "Geico car insurance", group: "Needs", dueDay: 5, plan: carInsurance },
      { id: "gas", name: "Gas & transit", group: "Needs", dueDay: 15, plan: gas },
      { id: "dining", name: "Dining out", group: "Wants", dueDay: 25, plan: dining },
      { id: "streaming", name: "Netflix + Spotify", group: "Wants", dueDay: 8, plan: streaming },
      { id: "shopping", name: "Shopping", group: "Wants", dueDay: 20, plan: shopping },
      {
        id: "vacation",
        name: "Vacation fund",
        group: "Savings",
        dueDay: 1,
        plan: vacationPlan,
        fundId: "vacation-fund",
        goalId: "vacation-goal",
      },
      {
        id: "emergency",
        name: "Emergency fund",
        group: "Savings",
        dueDay: 1,
        plan: emergencyPlan,
        fundId: "emergency-fund",
      },
    ],
    debts: [
      {
        id: "chase-card",
        name: "Chase Freedom credit card",
        balance: creditBalance,
        original: creditOriginal,
        minimum: creditMin,
        apr: 24.99,
        dueDate: isoDate(y, m, Math.min(27, new Date(y, m, 0).getDate())),
      },
      {
        id: "student-loan",
        name: "Nelnet student loan",
        balance: 16200,
        original: 24000,
        minimum: studentMin,
        apr: 5.5,
        dueDate: isoDate(nextMonth.year, nextMonth.month, 8),
      },
      {
        id: "auto-loan",
        name: "Toyota Financial auto loan",
        balance: 9450,
        original: 18500,
        minimum: autoMin,
        apr: 6.9,
        dueDate: isoDate(nextMonth.year, nextMonth.month, 5),
      },
    ],
    funds: [
      { id: "emergency-fund", name: "Emergency fund", balance: 4200 },
      { id: "vacation-fund", name: "Vacation fund", balance: 975 },
    ],
    goals: [
      {
        id: "vacation-goal",
        name: "Vacation fund",
        target: 2500,
        saved: 975,
        due: isoDate(y + 1, 6, 15),
        note: "Beach trip with friends next summer. Flights first.",
      },
      {
        id: "credit-goal",
        name: "Pay off the credit card",
        target: creditBalance,
        saved: creditOriginal - creditBalance,
        due: isoDate(y + 1, 3, 31),
        note: "Paying a little extra above the Chase minimum each month.",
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
        income: 3725 * 12 + 180 * 12,
        out: 41_280,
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
