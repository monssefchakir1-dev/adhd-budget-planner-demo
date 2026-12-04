import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  DEMO_ETSY_URL,
  DEMO_MAX_CHANGES,
  DEMO_SEED_MARKER_KEY,
  DEMO_SEED_VERSION,
  DEMO_STORAGE_KEY,
  loadDemoUsed,
  saveDemoUsed,
} from "./demo";
import {
  isoDate,
  linkForSaving,
  monthKey,
  payKey,
  paycheckFor,
  readDate,
  applyTrackedBill,
  seed,
  snapshot,
  TODAY,
  type AddSavingInput,
  type Colorway,
  type Debt,
  type DebtFocus,
  type Goal,
  type Group,
  type IncomeSource,
  type State,
  type TrackBillInput,
} from "./model";
import { writeAutoBackup } from "./backup";
import { sanitizePhoto } from "./photo";

const KEY = DEMO_STORAGE_KEY;

type Store = {
  state: State;
  /** Free demo changes used (0 → 15). Locks at 15/15. */
  used: number;
  maxTx: number;
  locked: boolean;
  etsyUrl: string;
  setName: (name: string) => void;
  setPhoto: (photo: string) => void;
  setPaycheck: (amount: number) => void;
  setCash: (amount: number) => void;
  setNight: (night: boolean) => void;
  setColorway: (colorway: Colorway) => void;
  setCurrency: (currency: string) => void;
  setLanguage: (language: State["language"]) => void;
  setPaycheckDay: (day: number) => void;
  setStartingBalance: (amount: number) => void;
  setRollover: (rollover: boolean) => void;
  setDebtFocus: (focus: DebtFocus) => void;
  setBrowse: (year: number, month: number) => void;
  addIncomeSource: (source: Omit<IncomeSource, "id">) => void;
  updateIncomeSource: (id: string, patch: Partial<Omit<IncomeSource, "id">>) => void;
  removeIncomeSource: (id: string) => void;
  payBill: (id: string, amount: number) => void;
  trackBill: (input: TrackBillInput) => void;
  addBill: (bill: { name: string; group: Group; plan: number; dueDay: number }) => void;
  addSpend: (name: string, amount: number, group: Group, when: { year: number; month: number; day: number }, notes?: string) => void;
  updateBill: (id: string, patch: { name?: string; plan?: number; group?: Group; dueDay?: number }) => void;
  removeBill: (id: string) => void;
  updateSpend: (id: string, patch: { name?: string; amount?: number; group?: Group; year?: number; month?: number; day?: number; notes?: string }) => void;
  removeSpend: (id: string) => void;
  updateSaving: (id: string, patch: { name?: string; amount?: number; plan?: number }) => void;
  addSaving: (input: AddSavingInput) => void;
  payDebt: (id: string, amount: number) => void;
  addDebt: (debt: Omit<Debt, "id">) => void;
  updateDebt: (id: string, patch: Partial<Omit<Debt, "id">>) => void;
  removeDebt: (id: string) => void;
  addGoal: (goal: Omit<Goal, "id">) => void;
  updateGoal: (id: string, patch: Partial<Omit<Goal, "id">>) => void;
  removeGoal: (id: string) => void;
  clearTab: (tab: string) => void;
  restore: (next: State) => void;
  archiveYear: (label: string) => void;
  reset: () => void;
};

const BudgetContext = createContext<Store | null>(null);

function readSeedMarker(): string | null {
  try {
    return localStorage.getItem(DEMO_SEED_MARKER_KEY);
  } catch {
    return null;
  }
}

function writeSeedMarker() {
  try {
    localStorage.setItem(DEMO_SEED_MARKER_KEY, DEMO_SEED_VERSION);
  } catch {
    /* ignore storage quota failures */
  }
}

function shouldRefreshUnmodifiedDemo(saved: Partial<State>): boolean {
  // Never overwrite any visitor who has made even a single edit in the demo.
  if (loadDemoUsed() > 0) return false;
  // Upgrade unmodified legacy default seeds (pre-reset 97eefac, Raleigh v5, or older seed versions).
  const hasLegacyDebt = (saved.debts ?? []).some(
    (debt) =>
      debt.id === "student-loan" ||
      debt.id === "visa" ||
      debt.id === "car" ||
      debt.id === "student" ||
      debt.id === "auto-loan" ||
      debt.id === "chase-card",
  );
  const hasLegacyIncome = (saved.incomeSources ?? []).some((source) => source.id === "side-instacart");
  const hasLegacyBill = (saved.bills ?? []).some(
    (bill) =>
      (bill.id === "rent" && bill.name === "Rent — Oakwood Apts") ||
      bill.id === "car-insurance" ||
      bill.id === "car-maintenance" ||
      bill.name === "Duke Energy — Electricity",
  );
  if (hasLegacyDebt || hasLegacyIncome || hasLegacyBill) return true;
  if (readSeedMarker() !== DEMO_SEED_VERSION) return true;
  // Keep unmodified default demo aligned with the current calendar month on later visits.
  if (
    typeof saved.browseYear === "number" &&
    typeof saved.browseMonth === "number" &&
    (saved.browseYear !== TODAY.year || saved.browseMonth !== TODAY.month)
  ) {
    return true;
  }
  return false;
}

function freshSeed(): State {
  writeSeedMarker();
  return seed();
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshSeed();
    const saved = JSON.parse(raw) as Partial<State>;
    if (shouldRefreshUnmodifiedDemo(saved)) return freshSeed();
    const base = seed();
    const next: State = { ...base, ...saved };
    next.spends = (saved.spends ?? []).map((spend) => ({
      ...spend,
      day: spend.day || TODAY.day,
      group: spend.group ?? "Wants",
      notes: spend.notes ?? "",
    }));
    const oldDebtIds = new Set(["visa", "car", "student"]);
    const savedDebts = saved.debts ?? base.debts;
    next.debts = savedDebts.some((debt) => oldDebtIds.has(debt.id))
      ? base.debts
      : savedDebts.map((debt, index) => {
          const fallback = base.debts[index] ?? base.debts[0];
          const raw = debt as Debt & { dueDay?: number };
          const fromDate = raw.dueDate && readDate(raw.dueDate) ? raw.dueDate : null;
          const legacyDay = Math.min(31, Math.max(1, Math.round(raw.dueDay ?? 1)));
          return {
            ...fallback,
            ...debt,
            original: debt.original || debt.balance || fallback.original,
            apr: debt.apr ?? fallback.apr,
            dueDate: fromDate ?? fallback.dueDate ?? isoDate(TODAY.year, TODAY.month, legacyDay),
          };
        });
    next.goals = (saved.goals ?? base.goals)
      .map((goal) => ({
        ...goal,
        note: goal.note ?? "",
        name: goal.id === "visa-goal" || goal.name.includes("Visa") ? "Pay off the credit card" : goal.name,
        id: goal.id === "visa-goal" ? "credit-goal" : goal.id,
      }))
      .map((goal) => (goal.id === "credit-goal" ? { ...goal, target: goal.target === 12000 ? 6200 : goal.target } : goal));
    next.archives = saved.archives ?? [];
    next.photo = sanitizePhoto(typeof saved.photo === "string" ? saved.photo : "");
    next.colorway = saved.colorway === "blush" || saved.colorway === "sage" || saved.colorway === "lavender" || saved.colorway === "sky" || saved.colorway === "cacao"
      ? saved.colorway
      : "clay";
    next.currency = saved.currency ?? "USD";
    next.language = saved.language === "fr" || saved.language === "es" || saved.language === "de" || saved.language === "ar" ? saved.language : "en";
    next.paycheckDay = Math.min(31, Math.max(1, Math.round(saved.paycheckDay ?? 1)));
    next.startingBalance = saved.startingBalance ?? 0;
    next.rollover = saved.rollover ?? false;
    next.debtFocus = saved.debtFocus ?? "interest";
    next.paycheckByMonth = saved.paycheckByMonth ?? {};
    next.incomeSources = (saved.incomeSources ?? []).map((source) => ({
      id: source.id || crypto.randomUUID(),
      name: source.name?.trim() || "Income",
      amount: Math.max(0, Number(source.amount) || 0),
      date: source.date && readDate(source.date) ? source.date : isoDate(TODAY.year, TODAY.month, TODAY.day),
      monthly: Boolean(source.monthly),
    }));
    return next;
  } catch {
    return freshSeed();
  }
}

export function BudgetProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(load);
  const [used, setUsed] = useState(loadDemoUsed);
  const usedRef = useRef(used);
  usedRef.current = used;
  const fieldTimers = useRef<Record<string, number>>({});
  const backupTimer = useRef<number | null>(null);
  const locked = used >= DEMO_MAX_CHANGES;

  const bumpUsed = useCallback(() => {
    setUsed((current) => {
      if (current >= DEMO_MAX_CHANGES) return DEMO_MAX_CHANGES;
      const next = current + 1;
      saveDemoUsed(next);
      return next;
    });
  }, []);

  const bumpField = useCallback((field: string) => {
    if (usedRef.current >= DEMO_MAX_CHANGES) return false;
    window.clearTimeout(fieldTimers.current[field]);
    fieldTimers.current[field] = window.setTimeout(() => {
      setUsed((current) => {
        if (current >= DEMO_MAX_CHANGES) return DEMO_MAX_CHANGES;
        const next = current + 1;
        saveDemoUsed(next);
        return next;
      });
    }, 500);
    return true;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Phone photos can blow past the quota — keep the planner, drop the photo.
      try {
        const slim = { ...state, photo: "" };
        localStorage.setItem(KEY, JSON.stringify(slim));
      } catch {
        /* ignore hard quota failures */
      }
    }
    if (backupTimer.current) window.clearTimeout(backupTimer.current);
    backupTimer.current = window.setTimeout(() => {
      void writeAutoBackup(state);
    }, 2500);
    return () => {
      if (backupTimer.current) window.clearTimeout(backupTimer.current);
    };
  }, [state]);

  useEffect(() => {
    const flush = () => {
      void writeAutoBackup(state);
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [state]);

  const store: Store = {
    state,
    used,
    maxTx: DEMO_MAX_CHANGES,
    locked,
    etsyUrl: DEMO_ETSY_URL,
    setName: (name) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpField("setName");
      setState((current) => ({ ...current, name }));
    },
    setPhoto: (photo) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => ({ ...current, photo }));
    },
    setPaycheck: (paycheck) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpField("setPaycheck");
      setState((current) => {
        if (paycheck === current.paycheck) return current;
        const history = { ...current.paycheckByMonth };
        for (let year = TODAY.year - 2; year <= TODAY.year; year += 1) {
          const lastMonth = year === TODAY.year ? TODAY.month - 1 : 12;
          for (let month = 1; month <= lastMonth; month += 1) {
            const key = monthKey(year, month);
            if (history[key] == null) history[key] = current.paycheck;
          }
        }
        history[monthKey(TODAY.year, TODAY.month)] = paycheck;
        for (let month = TODAY.month + 1; month <= 12; month += 1) {
          delete history[monthKey(TODAY.year, month)];
        }
        for (let year = TODAY.year + 1; year <= TODAY.year + 2; year += 1) {
          for (let month = 1; month <= 12; month += 1) {
            delete history[monthKey(year, month)];
          }
        }
        return { ...current, paycheck, paycheckByMonth: history };
      });
    },
    setCash: (cash) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpField("setCash");
      setState((current) => ({ ...current, cash }));
    },
    setNight: (night) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => ({ ...current, night }));
    },
    setColorway: (colorway) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => ({ ...current, colorway }));
    },
    setCurrency: (currency) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => ({ ...current, currency }));
    },
    setLanguage: (language) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => ({ ...current, language }));
    },
    setPaycheckDay: (paycheckDay) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpField("setPaycheckDay");
      setState((current) => ({
        ...current,
        paycheckDay: Math.min(31, Math.max(1, Math.round(paycheckDay) || 1)),
      }));
    },
    setStartingBalance: (startingBalance) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpField("setStartingBalance");
      setState((current) => ({ ...current, startingBalance }));
    },
    setRollover: (rollover) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => ({ ...current, rollover }));
    },
    setDebtFocus: (debtFocus) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => ({ ...current, debtFocus }));
    },
    setBrowse: (browseYear, browseMonth) => setState((current) => ({ ...current, browseYear, browseMonth })),
    addIncomeSource: (source) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => ({
        ...current,
        incomeSources: [
          ...current.incomeSources,
          {
            id: crypto.randomUUID(),
            name: source.name.trim() || "Income",
            amount: Math.max(0, source.amount),
            date: readDate(source.date) ? source.date : isoDate(TODAY.year, TODAY.month, TODAY.day),
            monthly: Boolean(source.monthly),
          },
        ],
      }));
    },
    updateIncomeSource: (id, patch) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      setState((current) => ({
        ...current,
        incomeSources: current.incomeSources.map((source) => {
          if (source.id !== id) return source;
          const next = { ...source, ...patch };
          if (patch.name != null) next.name = patch.name.trim() || source.name;
          if (patch.amount != null && !Number.isNaN(patch.amount)) next.amount = Math.max(0, patch.amount);
          if (patch.date != null) next.date = readDate(patch.date) ? patch.date : source.date;
          if (patch.monthly != null) next.monthly = Boolean(patch.monthly);
          return next;
        }),
      }));
    },
    removeIncomeSource: (id) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      setState((current) => ({
        ...current,
        incomeSources: current.incomeSources.filter((source) => source.id !== id),
      }));
    },
    payBill: (id, amount) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      let did = false;
      setState((current) => {
        const bill = current.bills.find((item) => item.id === id);
        if (!bill) return current;
        const key = payKey(TODAY.year, TODAY.month, id);
        const paid = current.payments[key] ?? 0;
        const next = Math.min(bill.plan, paid + amount);
        const added = next - paid;
        if (added <= 0) return current;
        const link = linkForSaving(bill);
        did = true;
        return {
          ...current,
          payments: { ...current.payments, [key]: next },
          funds: link
            ? current.funds.map((fund) =>
                fund.id === link.fundId ? { ...fund, balance: fund.balance + added } : fund,
              )
            : current.funds,
          goals: link?.goalId
            ? current.goals.map((goal) =>
                goal.id === link.goalId ? { ...goal, saved: goal.saved + added } : goal,
              )
            : current.goals,
        };
      });
      if (did) bumpUsed();
    },
    trackBill: (input) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      let did = false;
      setState((current) => {
        const next = applyTrackedBill(current, input);
        if (next === current) return current;
        did = true;
        return next;
      });
      if (did) bumpUsed();
    },
    addBill: (bill) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => ({
        ...current,
        bills: [
          ...current.bills,
          {
            id: crypto.randomUUID(),
            name: bill.name.trim() || "New bill",
            group: bill.group,
            plan: Math.max(0, bill.plan),
            dueDay: Math.min(31, Math.max(1, Math.round(bill.dueDay))),
          },
        ],
      }));
    },
    addSaving: (input) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => {
        const amountNow = Math.max(0, input.amountNow);
        const total = Math.max(0, input.total);
        if (input.existingId) {
          const bill = current.bills.find((item) => item.id === input.existingId && item.group === "Savings");
          if (!bill || amountNow <= 0) return current;
          const link = linkForSaving(bill);
          const key = payKey(TODAY.year, TODAY.month, bill.id);
          const already = current.payments[key] ?? 0;
          const nextPaid = already + amountNow;
          const nextPlan = Math.max(bill.plan, nextPaid);
          return {
            ...current,
            bills: current.bills.map((item) => (item.id === bill.id ? { ...item, plan: nextPlan } : item)),
            payments: { ...current.payments, [key]: nextPaid },
            funds: link
              ? current.funds.map((fund) =>
                  fund.id === link.fundId ? { ...fund, balance: fund.balance + amountNow } : fund,
                )
              : current.funds,
            goals: link?.goalId
              ? current.goals.map((goal) =>
                  goal.id === link.goalId
                    ? {
                        ...goal,
                        saved: goal.saved + amountNow,
                        target: total > 0 ? Math.max(total, goal.saved + amountNow) : goal.target,
                      }
                    : goal,
                )
              : current.goals,
          };
        }
        const label = input.name.trim() || "New saving";
        const billPlan = Math.max(amountNow, amountNow > 0 ? amountNow : total);
        const billId = crypto.randomUUID();
        const fundId = crypto.randomUUID();
        const asGoal = input.kind === "goal";
        const goalId = asGoal ? crypto.randomUUID() : undefined;
        const target = Math.max(total, amountNow, asGoal ? 1 : 0);
        const key = payKey(TODAY.year, TODAY.month, billId);
        const paid = Math.min(billPlan, amountNow);
        return {
          ...current,
          bills: [
            ...current.bills,
            {
              id: billId,
              name: label,
              group: "Savings" as const,
              plan: billPlan,
              dueDay: Math.min(31, Math.max(1, current.paycheckDay || TODAY.day)),
              fundId,
              goalId,
            },
          ],
          funds: [...current.funds, { id: fundId, name: label, balance: amountNow }],
          payments: paid > 0 ? { ...current.payments, [key]: paid } : current.payments,
          goals: asGoal && goalId
            ? [
                ...current.goals,
                {
                  id: goalId,
                  name: label,
                  target: target || 1,
                  saved: amountNow,
                  due: input.due || undefined,
                  note: "",
                },
              ]
            : current.goals,
        };
      });
    },
    addSpend: (name, amount, group, when, notes = "") => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      let did = false;
      setState((current) => {
        did = true;
        return {
          ...current,
          spends: [
            ...current.spends,
            { id: crypto.randomUUID(), name, amount, group, year: when.year, month: when.month, day: when.day, notes },
          ],
        };
      });
      if (did) bumpUsed();
    },
    updateBill: (id, patch) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpField("updateBill");
      setState((current) => {
        const previous = current.bills.find((bill) => bill.id === id);
        const bills = current.bills.map((bill) => {
          if (bill.id !== id) return bill;
          const dueDay = patch.dueDay == null ? bill.dueDay : Math.min(31, Math.max(1, Math.round(patch.dueDay)));
          const plan = patch.plan == null || Number.isNaN(patch.plan) ? bill.plan : Math.max(0, patch.plan);
          const name = patch.name == null ? bill.name : patch.name;
          return { ...bill, ...patch, name, plan, dueDay };
        });
        const next = bills.find((bill) => bill.id === id);
        const link = previous ? linkForSaving(previous) : undefined;
        const staysSavings = next?.group === "Savings" || previous?.group === "Savings";
        if (!link || !next || !staysSavings || patch.name == null) return { ...current, bills };
        return {
          ...current,
          bills,
          funds: current.funds.map((fund) => (fund.id === link.fundId ? { ...fund, name: next.name } : fund)),
          goals: link.goalId
            ? current.goals.map((goal) => (goal.id === link.goalId ? { ...goal, name: next.name } : goal))
            : current.goals,
        };
      });
    },
    removeBill: (id) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => {
        const bill = current.bills.find((item) => item.id === id);
        const payments = { ...current.payments };
        for (const key of Object.keys(payments)) {
          if (key.endsWith(`-${id}`)) delete payments[key];
        }
        const link = bill ? linkForSaving(bill) : undefined;
        return {
          ...current,
          bills: current.bills.filter((item) => item.id !== id),
          payments,
          funds: link ? current.funds.filter((fund) => fund.id !== link.fundId) : current.funds,
          goals: link?.goalId ? current.goals.filter((goal) => goal.id !== link.goalId) : current.goals,
        };
      });
    },
    updateSpend: (id, patch) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpField("updateSpend");
      setState((current) => ({
        ...current,
        spends: current.spends.map((spend) => {
          if (spend.id !== id) return spend;
          const next = { ...spend, ...patch };
          if (patch.amount != null && !Number.isNaN(patch.amount)) next.amount = Math.max(0, patch.amount);
          const last = new Date(next.year, next.month, 0).getDate();
          next.day = Math.min(last, Math.max(1, Math.round(next.day)));
          return next;
        }),
      }));
    },
    removeSpend: (id) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      setState((current) => ({ ...current, spends: current.spends.filter((spend) => spend.id !== id) }));
    },
    updateSaving: (id, patch) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      setState((current) => {
        const bill = current.bills.find((item) => item.id === id);
        const link = bill ? linkForSaving(bill) : undefined;
        const name = patch.name;
        const amount = patch.amount == null || Number.isNaN(patch.amount) ? undefined : Math.max(0, patch.amount);
        const plan = patch.plan == null || Number.isNaN(patch.plan) ? undefined : Math.max(0, patch.plan);
        return {
          ...current,
          bills: current.bills.map((item) =>
            item.id === id
              ? { ...item, name: name ?? item.name, plan: plan ?? item.plan }
              : item,
          ),
          funds: link
            ? current.funds.map((fund) =>
                fund.id === link.fundId
                  ? { ...fund, name: name ?? fund.name, balance: amount ?? fund.balance }
                  : fund,
              )
            : current.funds,
          goals: link?.goalId
            ? current.goals.map((goal) =>
                goal.id === link.goalId
                  ? { ...goal, name: name ?? goal.name, saved: amount ?? goal.saved }
                  : goal,
              )
            : current.goals,
        };
      });
    },
    payDebt: (id, amount) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      let did = false;
      setState((current) => {
        did = true;
        return {
          ...current,
          debts: current.debts.map((debt) =>
            debt.id === id ? { ...debt, balance: Math.max(0, debt.balance - amount) } : debt,
          ),
          debtPaid: {
            ...current.debtPaid,
            [payKey(TODAY.year, TODAY.month, id)]: (current.debtPaid[payKey(TODAY.year, TODAY.month, id)] ?? 0) + amount,
          },
        };
      });
      if (did) bumpUsed();
    },
    addDebt: (debt) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => ({
        ...current,
        debts: [...current.debts, { ...debt, id: crypto.randomUUID(), original: debt.original || debt.balance }],
      }));
    },
    updateDebt: (id, patch) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpField("updateDebt");
      setState((current) => ({
        ...current,
        debts: current.debts.map((debt) => {
          if (debt.id !== id) return debt;
          const next = { ...debt, ...patch };
          if (patch.dueDate != null) {
            const when = readDate(patch.dueDate);
            next.dueDate = when ? isoDate(when.year, when.month, when.day) : debt.dueDate;
          }
          if (patch.balance != null && !Number.isNaN(patch.balance)) next.balance = Math.max(0, patch.balance);
          if (patch.minimum != null && !Number.isNaN(patch.minimum)) next.minimum = Math.max(0, patch.minimum);
          if (patch.apr != null && !Number.isNaN(patch.apr)) next.apr = Math.max(0, patch.apr);
          return next;
        }),
      }));
    },
    removeDebt: (id) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => ({ ...current, debts: current.debts.filter((debt) => debt.id !== id) }));
    },
    addGoal: (goal) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => ({
        ...current,
        goals: [...current.goals, { ...goal, id: crypto.randomUUID(), note: goal.note ?? "" }],
      }));
    },
    updateGoal: (id, patch) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpField("updateGoal");
      setState((current) => {
        const goals = current.goals.map((goal) => (goal.id === id ? { ...goal, ...patch } : goal));
        const linked = current.bills.find((bill) => bill.goalId === id || linkForSaving(bill)?.goalId === id);
        const link = linked ? linkForSaving(linked) : undefined;
        if (!link) return { ...current, goals };
        const nextGoal = goals.find((goal) => goal.id === id);
        return {
          ...current,
          goals,
          bills: patch.name
            ? current.bills.map((bill) => (bill.id === linked?.id ? { ...bill, name: patch.name! } : bill))
            : current.bills,
          funds: current.funds.map((fund) =>
            fund.id === link.fundId
              ? {
                  ...fund,
                  name: nextGoal?.name ?? patch.name ?? fund.name,
                  balance: patch.saved == null || Number.isNaN(patch.saved) ? fund.balance : Math.max(0, patch.saved),
                }
              : fund,
          ),
        };
      });
    },
    removeGoal: (id) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => ({
        ...current,
        goals: current.goals.filter((goal) => goal.id !== id),
        bills: current.bills.map((bill) => (bill.goalId === id ? { ...bill, goalId: undefined } : bill)),
      }));
    },
    clearTab: (tab) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => {
        if (tab === "Goals") {
          const linkedGoalIds = new Set(
            current.bills
              .map((bill) => linkForSaving(bill)?.goalId)
              .filter((id): id is string => Boolean(id)),
          );
          return {
            ...current,
            goals: current.goals.filter((goal) => linkedGoalIds.has(goal.id)),
          };
        }
        if (tab === "Savings") {
          const savings = current.bills.filter((bill) => bill.group === "Savings");
          const fundIds = new Set(
            savings.map((bill) => linkForSaving(bill)?.fundId).filter((id): id is string => Boolean(id)),
          );
          const goalIds = new Set(
            savings.map((bill) => linkForSaving(bill)?.goalId).filter((id): id is string => Boolean(id)),
          );
          const payments = { ...current.payments };
          for (const bill of savings) {
            for (const key of Object.keys(payments)) {
              if (key.endsWith(`-${bill.id}`)) delete payments[key];
            }
          }
          return {
            ...current,
            bills: current.bills.filter((bill) => bill.group !== "Savings"),
            funds: current.funds.filter((fund) => !fundIds.has(fund.id)),
            goals: current.goals.filter((goal) => !goalIds.has(goal.id)),
            payments,
          };
        }
        if (tab === "Debt") {
          return { ...current, debts: [], debtPaid: {} };
        }
        if (tab === "Envelopes") {
          const envelopeIds = new Set(
            current.bills.filter((bill) => bill.group === "Needs" || bill.group === "Wants").map((bill) => bill.id),
          );
          const payments = { ...current.payments };
          for (const id of envelopeIds) {
            for (const key of Object.keys(payments)) {
              if (key.endsWith(`-${id}`)) delete payments[key];
            }
          }
          return {
            ...current,
            bills: current.bills.filter((bill) => bill.group === "Savings"),
            spends: current.spends.filter((spend) => spend.group === "Savings"),
            payments,
          };
        }
        if (tab === "Setup") {
          return {
            ...current,
            name: "",
            photo: "",
            cash: 0,
            paycheck: 0,
            paycheckByMonth: {},
            paycheckDay: 1,
            startingBalance: 0,
            incomeSources: [],
          };
        }
        if (tab === "Transaction log" || tab === "Today" || tab === "Home" || tab === "Calendar") {
          return {
            ...current,
            spends: [],
            payments: {},
            debtPaid: {},
          };
        }
        if (tab === "Yearly review") {
          return { ...current, archives: [] };
        }
        if (tab === "Settings") {
          return {
            ...current,
            night: false,
            colorway: "blush",
            language: "en",
            currency: "USD",
            rollover: false,
            debtFocus: "interest",
          };
        }
        return current;
      });
    },
    restore: (next) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState({ ...seed(), ...next });
    },
    archiveYear: (label) => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState((current) => {
        const year = current.browseYear;
        const months = Array.from({ length: 12 }, (_, index) => snapshot(current, year, index + 1));
        const income =
          Array.from({ length: 12 }, (_, index) => paycheckFor(current, year, index + 1)).reduce((sum, value) => sum + value, 0) +
          current.startingBalance;
        const out = months.reduce((sum, month) => sum + month.paidSoFar, 0);
        return {
          ...current,
          archives: [
            ...current.archives,
            { id: crypto.randomUUID(), label: label.trim() || String(year), year, savedAt: new Date().toISOString(), income, out },
          ],
          payments: {},
          debtPaid: {},
          spends: [],
          browseYear: year + 1,
          browseMonth: 1,
        };
      });
    },
    reset: () => {
      if (usedRef.current >= DEMO_MAX_CHANGES) return;
      bumpUsed();
      setState(freshSeed());
    },
  };

  return <BudgetContext.Provider value={store}>{children}</BudgetContext.Provider>;
}

export function useBudget() {
  const store = useContext(BudgetContext);
  if (!store) throw new Error("Budget store missing");
  return store;
}
