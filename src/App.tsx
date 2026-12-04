import { createContext, useContext, useEffect, useMemo, useState, type ChangeEvent } from "react";
import { DEMO_BUILD_ID } from "./demo";
import {
  COLORWAYS,
  CURRENCIES,
  TODAY,
  averageApr,
  clearBy,
  comingUp,
  debtDueWhen,
  formatDueDate,
  goalStatus,
  isoDate,
  linkForSaving,
  money,
  monthlyIncomeFor,
  payKey,
  potFor,
  readDate,
  setDisplayCurrency,
  snapshot,
  chartTransactionRows,
  transactionLog,
  yearReview,
  type Group,
} from "./model";
import { useBudget } from "./store";
import { compressAvatar } from "./photo";
import { BackupSettingsCard } from "./BackupSettings";
import {
  LANGUAGES,
  goalStatusLabel,
  groupLabel,
  localeTag,
  monthLong,
  monthShort,
  t,
  tabLabel,
  type Lang,
  type Msg,
} from "./i18n";

const INCOME_PRESETS: { id: string; label: Msg; monthly: boolean }[] = [
  { id: "secondJob", label: "incomeSecondJob", monthly: true },
  { id: "thirdJob", label: "incomeThirdJob", monthly: true },
  { id: "sideHustle", label: "incomeSideHustle", monthly: true },
  { id: "aid", label: "incomeAid", monthly: true },
  { id: "bonus", label: "incomeBonus", monthly: false },
  { id: "family", label: "incomeFamily", monthly: true },
  { id: "childSupport", label: "incomeChildSupport", monthly: true },
  { id: "pension", label: "incomePension", monthly: true },
  { id: "gift", label: "incomeGift", monthly: false },
  { id: "other", label: "incomeOther", monthly: false },
];

const TABS = ["Setup", "Today", "Home", "Calendar", "Goals", "Savings", "Debt", "Envelopes", "Yearly review", "Transaction log", "Settings"] as const;
type Tab = (typeof TABS)[number];

const SectionEditContext = createContext(false);
function useSectionEdit() {
  return useContext(SectionEditContext);
}

function DemoBanner() {
  const { used, maxTx, locked, etsyUrl } = useBudget();
  const label = locked
    ? `Live demo — ${maxTx} of ${maxTx} free changes left.`
    : `Live demo — ${used} of ${maxTx} free changes left.`;

  return (
    <div className="demo-banner">
      <div className="demo-banner-center">
        <p>{label}</p>
        <a
          className="demo-etsy"
          href={etsyUrl || undefined}
          target={etsyUrl ? "_blank" : undefined}
          rel={etsyUrl ? "noreferrer" : undefined}
          aria-disabled={!etsyUrl}
          onClick={(event) => {
            if (!etsyUrl) event.preventDefault();
          }}
          title={etsyUrl ? "Get the full app on Etsy" : "Etsy link coming soon"}
        >
          Get the full app on Etsy →
        </a>
      </div>
    </div>
  );
}

export function App() {
  const budget = useBudget();
  const { state, locked } = budget;
  setDisplayCurrency(state.currency);
  const lang = state.language;
  const [tab, setTab] = useState<Tab>("Today");
  const [open, setOpen] = useState(false);
  const [sectionEdit, setSectionEdit] = useState(false);
  const [pageMenuOpen, setPageMenuOpen] = useState(false);
  const today = snapshot(state, TODAY.year, TODAY.month);

  useEffect(() => {
    setSectionEdit(false);
    setPageMenuOpen(false);
  }, [tab]);

  const clearCurrentTab = () => {
    if (locked) return;
    if (!window.confirm(t(lang, "confirmClearTab"))) return;
    budget.clearTab(tab);
    setSectionEdit(false);
    setPageMenuOpen(false);
  };

  return (
    <div className="shell" dir={lang === "ar" ? "rtl" : "ltr"} lang={lang}>
      <DemoBanner />
      <div className={`${state.night ? "night app" : "app"} color-${state.colorway}${locked ? " demo-locked" : ""}`}>
        <nav className="side" aria-label="Planner">
          <div className={`grade ${today.score}`} aria-label={today.score}>{today.score}</div>
          <p className="score-label">{t(lang, "scoreLabel")}</p>
          <button
            className="track"
            type="button"
            disabled={locked}
            onClick={() => {
              if (!locked) setOpen(true);
            }}
          >
            {t(lang, "trackSpending")}
          </button>
          {TABS.map((item) => (
            <button key={item} type="button" className={item === tab ? "current" : ""} onClick={() => setTab(item)}>
              {tabLabel(lang, item)}
            </button>
          ))}
        </nav>
        <main className="page">
          {locked && (
            <p className="demo-lock-note">
              Free demo changes are used up (15/15). You can still look around — editing is locked. Get the full app on Etsy to keep going.
            </p>
          )}
          <div className="page-toolbar">
            <div className="more-wrap page-more">
              <button
                className="more page-more-btn"
                type="button"
                aria-label={t(lang, "optionsFor")}
                aria-expanded={pageMenuOpen}
                disabled={locked}
                onClick={() => {
                  if (!locked) setPageMenuOpen((value) => !value);
                }}
              >
                <span /><span /><span />
              </button>
              {pageMenuOpen && !locked && (
                <>
                  <button className="menu-shade" type="button" aria-label={t(lang, "close")} onClick={() => setPageMenuOpen(false)} />
                  <div className="menu">
                    <button
                      type="button"
                      onClick={() => {
                        setSectionEdit((value) => !value);
                        setPageMenuOpen(false);
                      }}
                    >
                      {sectionEdit ? t(lang, "doneEditing") : t(lang, "editSection")}
                    </button>
                    <button type="button" onClick={clearCurrentTab}>
                      {t(lang, "deleteSection")}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
          <SectionEditContext.Provider value={sectionEdit && !locked}>
            {tab === "Today" && <Today />}
            {tab === "Setup" && <Setup />}
            {tab === "Home" && <Home />}
            {tab === "Calendar" && <Calendar />}
            {tab === "Goals" && <Goals />}
            {tab === "Savings" && <Savings />}
            {tab === "Debt" && <Debt />}
            {tab === "Envelopes" && <Envelopes />}
            {tab === "Yearly review" && <YearlyReview />}
            {tab === "Transaction log" && <TransactionLog />}
            {tab === "Settings" && <Settings />}
          </SectionEditContext.Provider>
        </main>
        {open && !locked && <Track onClose={() => setOpen(false)} />}
      </div>
    </div>
  );
}

function AvatarPhoto() {
  const { state, setPhoto } = useBudget();
  const lang = state.language;
  const [busy, setBusy] = useState(false);
  const onPick = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    setBusy(true);
    try {
      const dataUrl = await compressAvatar(file);
      setPhoto(dataUrl);
    } catch {
      // Keep the app usable if the device rejects canvas compression.
    } finally {
      setBusy(false);
    }
  };
  return (
    <label
      className={`avatar${busy ? " busy" : ""}`}
      title={state.photo ? t(lang, "changePhoto") : t(lang, "addPhoto")}
      aria-busy={busy}
    >
      {state.photo ? <img src={state.photo} alt="" /> : <span className="avatar-plus" aria-hidden="true">+</span>}
      <input type="file" accept="image/*" aria-label={t(lang, "addPhoto")} onChange={onPick} disabled={busy} />
    </label>
  );
}

function Today() {
  const { state } = useBudget();
  const lang = state.language;
  const figures = snapshot(state, TODAY.year, TODAY.month);
  const rows = comingUp(state);
  const pot = potFor(state, TODAY.year, TODAY.month);
  const monthlyIncome = monthlyIncomeFor(state, TODAY.year, TODAY.month);
  const monthlySpend = figures.paidSoFar;
  const paycheckLeft = Math.max(0, pot - figures.paidSoFar);
  const deviceNow = new Date();
  const weekday = deviceNow.toLocaleDateString(localeTag[lang], { weekday: "short" });
  const monthLabel = deviceNow.toLocaleDateString(localeTag[lang], { month: "short" });
  const dayNum = deviceNow.getDate();
  const fullDate = deviceNow.toLocaleDateString(localeTag[lang], {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  return (
    <div className="premium-page today-premium">
      <header className="premium-hero today-hero">
        <div className="today-hero-top">
          <div className="greeting">
            <AvatarPhoto />
            <div>
              <p className="home-kicker">{t(lang, "today")}</p>
              <h1>
                {t(lang, "hi")}
                {state.name ? `, ${state.name}` : ""}
              </h1>
            </div>
          </div>
          <time className="today-date-chip" dateTime={isoDate(TODAY.year, TODAY.month, TODAY.day)} title={fullDate}>
            <span className="today-date-weekday">{weekday}</span>
            <span className="today-date-day">{dayNum}</span>
            <span className="today-date-month">{monthLabel}</span>
          </time>
        </div>
        <div className="today-hero-copy">
          <p className="lede">{t(lang, "calmLook")}</p>
          {pot !== 0 && (
            <p className="fine">
              {t(lang, "potPreview")}: {money(pot)} · {t(lang, "paycheckDay")} {state.paycheckDay} · {t(lang, "leftToUse")}:{" "}
              {money(paycheckLeft)}
            </p>
          )}
        </div>
      </header>

      <div className="home-kpis two">
        <article className="home-kpi tone-in">
          <p className="meta">{t(lang, "monthlyIncome")}</p>
          <p className="money">{money(monthlyIncome)}</p>
          <p className="fine">{t(lang, "monthlyIncomeSub")}</p>
        </article>
        <article className="home-kpi tone-out">
          <p className="meta">{t(lang, "monthlySpend")}</p>
          <p className="money">{money(monthlySpend)}</p>
          <p className="fine">{t(lang, "monthlyExpensesSub")}</p>
        </article>
      </div>

      <div className="home-kpis">
        <article className="home-kpi accent">
          <p className="meta">{t(lang, "safeToSpend")}</p>
          <p className="money">{money(figures.safe)}</p>
          <p className="fine">{t(lang, "leftToUse")}</p>
        </article>
        <article className="home-kpi">
          <p className="meta">{t(lang, "leftToSave")}</p>
          <p className="money">{money(figures.leftToSave)}</p>
          <p className="fine">{t(lang, "stillOpen")}</p>
        </article>
        <article className="home-kpi">
          <p className="meta">{t(lang, "dueThisMonth")}</p>
          <p className="money">{money(figures.dueThisMonth)}</p>
          <p className="fine">{t(lang, "thisMonthPayment")}</p>
        </article>
      </div>

      <section className="premium-panel">
        <div className="premium-panel-head">
          <h2>{t(lang, "comingUp")}</h2>
        </div>
        {rows.length === 0 && <p className="lede">{t(lang, "nothingComingUp")}</p>}
        <div className="today-upcoming">
          {rows.map((row) => {
            const badge =
              row.urgency === "overdue" ? t(lang, "overdue") : row.urgency === "soon" ? t(lang, "dueSoon") : t(lang, "later");
            return (
              <div className="premium-item today-row" key={row.id}>
                <span className="subline today-row-date">
                  {monthShort(lang, row.month)} {row.dueDay}
                </span>
                <span className="today-row-body">
                  <span className="who">{row.name}</span>
                  <p className="subline">
                    {row.kind === "debt" ? t(lang, "min") : t(lang, "plan")} {money(row.plan)} · {t(lang, "paid")} {money(row.paid)} ·{" "}
                    {t(lang, "left")} {money(row.left)}
                    {row.kind === "debt" ? ` · ${t(lang, "debt")}` : ""}
                  </p>
                </span>
                <span className={row.urgency}>{badge}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Setup() {
  const {
    state,
    setName,
    setPaycheck,
    setPaycheckDay,
    setCash,
    setCurrency,
    setLanguage,
    setStartingBalance,
    setRollover,
    addIncomeSource,
    updateIncomeSource,
    removeIncomeSource,
  } = useBudget();
  const lang = state.language;
  const [balanceDraft, setBalanceDraft] = useState(
    state.startingBalance === 0 ? "" : String(state.startingBalance),
  );
  const [balanceFocused, setBalanceFocused] = useState(false);
  const [addingIncome, setAddingIncome] = useState(false);
  const [presetId, setPresetId] = useState(INCOME_PRESETS[0].id);
  const [customMode, setCustomMode] = useState(false);
  const [customName, setCustomName] = useState("");
  const [incomeAmount, setIncomeAmount] = useState("");
  const [incomeDate, setIncomeDate] = useState(isoDate(TODAY.year, TODAY.month, TODAY.day));
  const [incomeMonthly, setIncomeMonthly] = useState(true);
  useEffect(() => {
    if (!balanceFocused) {
      setBalanceDraft(state.startingBalance === 0 ? "" : String(state.startingBalance));
    }
  }, [state.startingBalance, balanceFocused]);
  const writeBalanceDraft = (raw: string) => {
    if (raw === "" || raw === "-" || raw === "." || raw === "-.") {
      setBalanceDraft(raw);
      return;
    }
    if (!/^-?\d*\.?\d*$/.test(raw)) return;
    setBalanceDraft(raw);
    const next = Number(raw);
    if (Number.isFinite(next)) setStartingBalance(next);
  };
  const setBalanceSign = (negative: boolean) => {
    const abs = Math.abs(state.startingBalance);
    const next = negative ? -abs : abs;
    setStartingBalance(next);
    if (balanceDraft === "" || balanceDraft === "-" || balanceDraft === "." || balanceDraft === "-.") {
      setBalanceDraft(negative ? "-" : "");
      return;
    }
    const digits = balanceDraft.replace(/^-/, "");
    setBalanceDraft(negative ? `-${digits}` : digits);
  };
  const balanceNegative = balanceDraft.startsWith("-") || (!balanceFocused && state.startingBalance < 0);
  const resetIncomeForm = () => {
    setAddingIncome(false);
    setPresetId(INCOME_PRESETS[0].id);
    setCustomMode(false);
    setCustomName("");
    setIncomeAmount("");
    setIncomeDate(isoDate(TODAY.year, TODAY.month, TODAY.day));
    setIncomeMonthly(true);
  };
  const submitIncome = () => {
    const amount = Number(incomeAmount) || 0;
    if (amount <= 0) return;
    const name = customMode
      ? customName.trim() || t(lang, "incomeOther")
      : t(lang, INCOME_PRESETS.find((item) => item.id === presetId)?.label ?? "incomeOther");
    addIncomeSource({
      name,
      amount,
      date: incomeDate,
      monthly: incomeMonthly,
    });
    resetIncomeForm();
  };
  const pot = potFor(state, TODAY.year, TODAY.month);
  return (
    <div className="premium-page setup-premium">
      <header className="premium-hero">
        <div>
          <p className="home-kicker">{t(lang, "setupTitle")}</p>
          <h1>{t(lang, "setupTitle")}</h1>
          <p className="lede">{t(lang, "setupLede")}</p>
        </div>
        <article className="home-kpi accent setup-pot-chip">
          <p className="meta">{t(lang, "potPreview")}</p>
          <p className="money">{money(pot)}</p>
        </article>
      </header>
      <div className="fields premium-panel">
        <div className="name-with-photo">
          <AvatarPhoto />
          <label>{t(lang, "yourName")}<input value={state.name} onChange={(event) => setName(event.target.value)} /></label>
        </div>
        <label>{t(lang, "paycheck")}<input value={state.paycheck} onChange={(event) => setPaycheck(Number(event.target.value) || 0)} /></label>
        <label>{t(lang, "paycheckDay")}
          <select value={state.paycheckDay} onChange={(event) => setPaycheckDay(Number(event.target.value) || 1)}>
            {Array.from({ length: 31 }, (_, index) => index + 1).map((day) => (
              <option key={day} value={day}>{day}</option>
            ))}
          </select>
        </label>
        <p className="fine">{t(lang, "paycheckDayHint")}</p>
        <label>{t(lang, "cashInHand")}<input inputMode="decimal" value={state.cash} onChange={(event) => {
          const next = Number(event.target.value);
          setCash(Number.isFinite(next) ? next : 0);
        }} /></label>
        <label>{t(lang, "yourCurrency")}
          <select value={state.currency} onChange={(event) => setCurrency(event.target.value)}>
            {CURRENCIES.map((item) => (
              <option key={item.code} value={item.code}>{item.label}</option>
            ))}
          </select>
        </label>
        <label>{t(lang, "yourLanguage")}
          <select value={state.language} onChange={(event) => setLanguage(event.target.value as Lang)}>
            {LANGUAGES.map((item) => (
              <option key={item.id} value={item.id}>{item.label}</option>
            ))}
          </select>
        </label>
        <div className="signed-field">
          <p className="meta">{t(lang, "startingBalance")}</p>
          <p className="fine">{t(lang, "startingBalanceHint")}</p>
          <div className="choices">
            <button type="button" className={balanceNegative ? "on" : ""} onClick={() => setBalanceSign(true)}>{t(lang, "signMinus")}</button>
            <button type="button" className={!balanceNegative ? "on" : ""} onClick={() => setBalanceSign(false)}>{t(lang, "signPlus")}</button>
          </div>
          <input
            inputMode="decimal"
            placeholder="-1000"
            value={balanceDraft}
            onFocus={() => setBalanceFocused(true)}
            onBlur={() => {
              setBalanceFocused(false);
              if (balanceDraft === "" || balanceDraft === "-" || balanceDraft === "." || balanceDraft === "-.") {
                setStartingBalance(0);
                setBalanceDraft("");
                return;
              }
              const next = Number(balanceDraft);
              if (Number.isFinite(next)) {
                setStartingBalance(next);
                setBalanceDraft(String(next));
              }
            }}
            onChange={(event) => writeBalanceDraft(event.target.value)}
          />
        </div>
      </div>

      <section className="premium-panel">
      <div className="premium-panel-head">
        <div>
          <h2>{t(lang, "otherIncome")}</h2>
          <p className="subline">{t(lang, "otherIncomeLede")}</p>
        </div>
        <button className="solid" type="button" onClick={() => {
          const preset = INCOME_PRESETS[0];
          setPresetId(preset.id);
          setCustomMode(false);
          setIncomeMonthly(preset.monthly);
          setIncomeDate(isoDate(TODAY.year, TODAY.month, state.paycheckDay || TODAY.day));
          setAddingIncome(true);
        }}>{t(lang, "addIncomeSource")}</button>
      </div>
      {state.incomeSources.length === 0 && <p className="lede">{t(lang, "noIncomeSources")}</p>}
      <div className="premium-list tight">
      {state.incomeSources.map((source) => (
        <article className="premium-item" key={source.id}>
          <div className="item-head">
            <div>
              <p className="who">{source.name}</p>
              <p className="money">{money(source.amount)}</p>
              <p className="fine">
                {source.date}
                {source.monthly ? ` · ${t(lang, "incomeMonthly")}` : ""}
              </p>
            </div>
            <button className="ghost" type="button" onClick={() => removeIncomeSource(source.id)}>{t(lang, "delete")}</button>
          </div>
          <div className="form">
            <label>{t(lang, "name")}<input value={source.name} onChange={(event) => updateIncomeSource(source.id, { name: event.target.value })} /></label>
            <label>{t(lang, "incomeAmount")}<input inputMode="decimal" value={source.amount} onChange={(event) => updateIncomeSource(source.id, { amount: Number(event.target.value) || 0 })} /></label>
            <label>{t(lang, "incomeDate")}<input type="date" value={source.date} onChange={(event) => updateIncomeSource(source.id, { date: event.target.value })} /></label>
            <button
              className={source.monthly ? "pill on" : "pill"}
              type="button"
              onClick={() => updateIncomeSource(source.id, { monthly: !source.monthly })}
            >
              {t(lang, "incomeMonthly")}: {source.monthly ? t(lang, "on") : t(lang, "off")}
            </button>
          </div>
        </article>
      ))}
      </div>
      </section>

      <p className="fine">{t(lang, "setupFine")}</p>
      <article className="premium-panel">
        <div className="item-head">
          <div>
            <p className="who">{t(lang, "rolloverTitle")}</p>
            <p className="subline">{t(lang, "rolloverSub")}</p>
          </div>
          <button className={state.rollover ? "pill on" : "pill"} type="button" onClick={() => setRollover(!state.rollover)}>
            {state.rollover ? t(lang, "on") : t(lang, "off")}
          </button>
        </div>
      </article>

      {addingIncome && (
        <div className="shade" role="dialog" aria-modal="true" aria-label={t(lang, "addIncomeTitle")}>
          <div className="sheet premium-sheet">
            <div className="head">
              <h2>{t(lang, "addIncomeTitle")}</h2>
              <button className="ghost" type="button" onClick={resetIncomeForm}>{t(lang, "close")}</button>
            </div>
            <div className="form">
              <p className="meta">{t(lang, "pickIncomeType")}</p>
              <label>
                <select
                  value={customMode ? "custom" : presetId}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value === "custom") {
                      setCustomMode(true);
                      setIncomeMonthly(false);
                      return;
                    }
                    setCustomMode(false);
                    setPresetId(value);
                    const preset = INCOME_PRESETS.find((item) => item.id === value);
                    setIncomeMonthly(Boolean(preset?.monthly));
                  }}
                >
                  {INCOME_PRESETS.map((item) => (
                    <option key={item.id} value={item.id}>{t(lang, item.label)}</option>
                  ))}
                  <option value="custom">{t(lang, "incomeCustom")}</option>
                </select>
              </label>
              {customMode && (
                <label>{t(lang, "incomeCustomName")}<input value={customName} onChange={(event) => setCustomName(event.target.value)} autoFocus /></label>
              )}
              <label>{t(lang, "incomeAmount")}<input inputMode="decimal" value={incomeAmount} onChange={(event) => setIncomeAmount(event.target.value)} autoFocus={!customMode} /></label>
              <label>{t(lang, "incomeDate")}<input type="date" value={incomeDate} onChange={(event) => setIncomeDate(event.target.value)} /></label>
              <button className={incomeMonthly ? "pill on" : "pill"} type="button" onClick={() => setIncomeMonthly(!incomeMonthly)}>
                {t(lang, "incomeMonthly")}: {incomeMonthly ? t(lang, "on") : t(lang, "off")}
              </button>
              <p className="fine">{t(lang, "incomeMonthlyHint")}</p>
              <div className="actions sticky-actions">
                <button className="ghost" type="button" onClick={resetIncomeForm}>{t(lang, "cancel")}</button>
                <button className="add" type="button" onClick={submitIncome}>{t(lang, "add")}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Home() {
  const { state, setBrowse } = useBudget();
  const lang = state.language;
  const figures = snapshot(state, state.browseYear, state.browseMonth);
  const groups: Group[] = ["Needs", "Wants", "Savings"];
  const pot = potFor(state, state.browseYear, state.browseMonth);
  const groupRows = groups.map((group) => {
    const bills = state.bills.filter((bill) => bill.group === group);
    const plan = bills.reduce((sum, bill) => sum + bill.plan, 0);
    const paid = bills.reduce(
      (sum, bill) => sum + Math.min(bill.plan, state.payments[payKey(state.browseYear, state.browseMonth, bill.id)] ?? 0),
      0,
    );
    return { group, plan, paid, left: Math.max(0, plan - paid), pct: plan > 0 ? Math.min(100, (paid / plan) * 100) : 0 };
  });
  return (
    <div className="home-premium">
      <header className="home-hero">
        <div className="home-hero-copy">
          <p className="home-kicker">{t(lang, "home")}</p>
          <h1>
            {monthLong(lang, state.browseMonth)} {state.browseYear}
          </h1>
          <p className="lede">{t(lang, "wherePlanGoesSub")}</p>
        </div>
        <div className="home-hero-nav">
          <div className="year">
            <button className="pill" type="button" onClick={() => setBrowse(state.browseYear - 1, state.browseMonth)}>
              {t(lang, "prev")}
            </button>
            <strong>{state.browseYear}</strong>
            <button className="pill" type="button" onClick={() => setBrowse(state.browseYear + 1, state.browseMonth)}>
              {t(lang, "next")}
            </button>
          </div>
          <div className="months home-months">
            {Array.from({ length: 12 }, (_, index) => (
              <button
                key={index}
                type="button"
                className={index + 1 === state.browseMonth ? "pill on" : "pill"}
                onClick={() => setBrowse(state.browseYear, index + 1)}
              >
                {monthShort(lang, index + 1)}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="home-kpis">
        <article className="home-kpi">
          <p className="meta">{t(lang, "potPreview")}</p>
          <p className="money">{money(pot)}</p>
        </article>
        <article className="home-kpi">
          <p className="meta">{t(lang, "paidSoFar")}</p>
          <p className="money">{money(figures.paidSoFar)}</p>
        </article>
        <article className="home-kpi accent">
          <p className="meta">{t(lang, "leftToSave")}</p>
          <p className="money">{money(figures.leftToSave)}</p>
          <p className="fine">{t(lang, "stillOpen")}</p>
        </article>
      </div>

      <div className="home-grid">
        <section className="home-progress">
          <h2>{t(lang, "wherePlanGoes")}</h2>
          {groupRows.map((row) => (
            <article className="home-progress-row" key={row.group}>
              <div className="home-progress-top">
                <p className="who">{groupLabel(lang, row.group)}</p>
                <p className="home-progress-pct">{Math.round(row.pct)}%</p>
              </div>
              <p className="subline">
                {t(lang, "plan")} {money(row.plan)} · {t(lang, "paid")} {money(row.paid)} · {t(lang, "left")} {money(row.left)}
              </p>
              <div className="bar compare" aria-hidden="true">
                <span className="planned" style={{ width: "100%" }} />
                <span className="actual" style={{ width: `${row.pct}%` }} />
              </div>
            </article>
          ))}
        </section>
        <ShareDonuts items={groupRows.map(({ group, plan }) => ({ group, plan }))} />
      </div>
    </div>
  );
}

function ShareDonuts({ items }: { items: { group: Group; plan: number }[] }) {
  const { state } = useBudget();
  const lang = state.language;
  const total = items.reduce((sum, item) => sum + item.plan, 0);
  const warm: Record<Group, string> = { Needs: "#a52a54", Wants: "#651f39", Savings: "#35272b" };
  const empty = total <= 0;
  let start = 0;
  const stops = empty
    ? ["#f5b4b2 0deg 360deg"]
    : items.map((item) => {
        const angle = (item.plan / total) * 360;
        const from = start;
        const to = start + angle;
        start = to;
        return `${warm[item.group]} ${from}deg ${to}deg`;
      });
  return (
    <article className="card donut-card">
      <p className="who">{t(lang, "wherePlanGoes")}</p>
      <p className="subline">{t(lang, "wherePlanGoesSub")}</p>
      <p className="money donut-total">{money(total)}</p>
      <p className="fine donut-total-label">{t(lang, "planThisMonth")}</p>
      <div className="donut-stage">
        <div
          className="donut large"
          style={{ background: `conic-gradient(${stops.join(", ")})` }}
          aria-label={t(lang, "wherePlanGoes")}
        >
          <div className="donut-hole" />
        </div>
        <div className="donut-legend">
          {items.map((item) => {
            const percent = empty ? 0 : Math.round((item.plan / total) * 100);
            return (
              <div className="legend-row" key={item.group}>
                <span className="legend-dot" style={{ background: warm[item.group] }} />
                <span className="who">{groupLabel(lang, item.group)}</span>
                <span className="subline">{percent}% · {money(item.plan)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </article>
  );
}

function Calendar() {
  const { state, setBrowse, removeBill, removeDebt, removeSpend } = useBudget();
  const lang = state.language;
  const days = new Date(state.browseYear, state.browseMonth, 0).getDate();
  const y = state.browseYear;
  const m = state.browseMonth;
  const spends = state.spends.filter((spend) => spend.year === y && spend.month === m && spend.day <= days);
  const debts = state.debts.map((debt) => {
    const when = debtDueWhen(debt);
    const day = Math.min(days, Math.max(1, when.day));
    return { debt, when: { ...when, year: y, month: m, day } };
  });
  type CalTone = "needs" | "wants" | "savings" | "debt" | "spend";
  type CalKind = "bill" | "debt" | "spend";
  type CalChip = { id: string; sourceId: string; kind: CalKind; name: string; detail: string; day: number; tone: CalTone };
  const toneForGroup = (group: Group): CalTone =>
    group === "Needs" ? "needs" : group === "Wants" ? "wants" : "savings";
  const chipDetail = (paid: number, plan: number) => {
    const left = Math.max(0, plan - paid);
    if (plan <= 0 && paid <= 0) return money(0);
    if (left <= 0) return `${t(lang, "paid")} ${money(paid)}`;
    if (paid <= 0) return `${money(left)} ${t(lang, "left").toLowerCase()}`;
    return `${t(lang, "paid")} ${money(paid)} · ${money(left)} ${t(lang, "left").toLowerCase()}`;
  };
  const chips: CalChip[] = [
    ...state.bills
      .filter((bill) => bill.dueDay <= days)
      .map((bill) => {
        const paid = state.payments[payKey(y, m, bill.id)] ?? 0;
        return {
          id: `bill-${bill.id}`,
          sourceId: bill.id,
          kind: "bill" as const,
          name: bill.name,
          detail: chipDetail(paid, bill.plan),
          day: bill.dueDay,
          tone: toneForGroup(bill.group),
          show: bill.plan > 0 || paid > 0,
        };
      })
      .filter((chip) => chip.show)
      .map(({ show: _show, ...chip }) => chip),
    ...debts
      .map(({ debt, when }) => {
        const paid = state.debtPaid[payKey(y, m, debt.id)] ?? 0;
        const plan = Math.max(debt.minimum, paid);
        return {
          id: `debt-${debt.id}`,
          sourceId: debt.id,
          kind: "debt" as const,
          name: debt.name,
          detail: chipDetail(Math.min(plan, paid), plan),
          day: when.day,
          tone: "debt" as const,
          show: plan > 0 || debt.balance > 0 || paid > 0,
        };
      })
      .filter((chip) => chip.show)
      .map(({ show: _show, ...chip }) => chip),
    ...spends.map((spend) => ({
      id: `spend-${spend.id}`,
      sourceId: spend.id,
      kind: "spend" as const,
      name: spend.name,
      detail: `${t(lang, "paid")} ${money(spend.amount)}`,
      day: spend.day,
      tone: toneForGroup(spend.group),
    })),
  ];
  const chipsByDay = Array.from({ length: days }, (_, index) => chips.filter((chip) => chip.day === index + 1));
  const removeChip = (chip: CalChip) => {
    if (chip.kind === "bill") removeBill(chip.sourceId);
    else if (chip.kind === "debt") removeDebt(chip.sourceId);
    else removeSpend(chip.sourceId);
  };
  return (
    <div className="premium-page calendar-premium">
      <header className="premium-hero">
        <div>
          <p className="home-kicker">{t(lang, "calendar")}</p>
          <h1>
            {monthLong(lang, state.browseMonth)} {state.browseYear}
          </h1>
          <p className="lede">{t(lang, "dueThisMonth")}</p>
        </div>
        <div className="premium-hero-actions">
          <button
            className="pill"
            type="button"
            onClick={() =>
              setBrowse(
                state.browseMonth === 1 ? state.browseYear - 1 : state.browseYear,
                state.browseMonth === 1 ? 12 : state.browseMonth - 1,
              )
            }
          >
            {t(lang, "prev")}
          </button>
          <button
            className="pill"
            type="button"
            onClick={() =>
              setBrowse(
                state.browseMonth === 12 ? state.browseYear + 1 : state.browseYear,
                state.browseMonth === 12 ? 1 : state.browseMonth + 1,
              )
            }
          >
            {t(lang, "next")}
          </button>
        </div>
      </header>
      <div className="premium-panel">
        <div className="cal-legend" aria-label={t(lang, "calendarColors")}>
          <span className="cal-key tone-needs">{t(lang, "needsFixed")}</span>
          <span className="cal-key tone-wants">{t(lang, "wantsVariable")}</span>
          <span className="cal-key tone-savings">{t(lang, "savings")}</span>
          <span className="cal-key tone-debt">{t(lang, "debt")}</span>
        </div>
        <div className="cal cal-only">
          {chipsByDay.map((dayChips, index) => {
            const day = index + 1;
            return (
              <div key={day} className={dayChips.length ? "day-cell has" : "day-cell"}>
                <span className="day-num">{day}</span>
                <div className="day-chips">
                  {dayChips.map((chip) => (
                    <span key={chip.id} className={`day-chip tone-${chip.tone}`} title={`${chip.name} · ${chip.detail}`}>
                      <span className="day-chip-top">
                        <strong>{chip.name}</strong>
                        <button
                          className="day-chip-x"
                          type="button"
                          aria-label={`Remove ${chip.name}`}
                          onClick={() => removeChip(chip)}
                        >
                          ×
                        </button>
                      </span>
                      <em>{chip.detail}</em>
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Goals() {
  const { state, addGoal, updateGoal, removeGoal } = useBudget();
  const editing = useSectionEdit();
  const lang = state.language;
  const [editId, setEditId] = useState<string | null>(null);
  const counts = {
    "Not started": state.goals.filter((goal) => goalStatus(goal) === "Not started").length,
    "In progress": state.goals.filter((goal) => goalStatus(goal) === "In progress").length,
    Done: state.goals.filter((goal) => goalStatus(goal) === "Done").length,
  };
  return (
    <div className="premium-page goals-premium">
      <header className="premium-hero">
        <div>
          <p className="home-kicker">{t(lang, "goalsTitle")}</p>
          <h1>{t(lang, "goalsTitle")}</h1>
          <p className="lede">{t(lang, "goalsLede")}</p>
        </div>
        <button className="solid" type="button" onClick={() => addGoal({ name: t(lang, "goal"), target: 1000, saved: 0, note: "" })}>
          {t(lang, "newGoal")}
        </button>
      </header>
      <div className="home-kpis">
        <article className="home-kpi">
          <p className="meta">{t(lang, "notStarted")}</p>
          <p className="money">{counts["Not started"]}</p>
        </article>
        <article className="home-kpi">
          <p className="meta">{t(lang, "inProgress")}</p>
          <p className="money">{counts["In progress"]}</p>
        </article>
        <article className="home-kpi accent">
          <p className="meta">{t(lang, "goalDone")}</p>
          <p className="money">{counts.Done}</p>
        </article>
      </div>
      <div className="premium-list">
        {state.goals.map((goal) => {
          const left = Math.max(0, goal.target - goal.saved);
          const width = Math.min(100, goal.target > 0 ? (goal.saved / goal.target) * 100 : 0);
          const status = goalStatus(goal);
          return (
            <article className="premium-item" key={goal.id}>
              <div className="item-head">
                <div>
                  <p className="who">{goal.name}</p>
                  <p className={`status ${status === "Done" ? "done" : status === "In progress" ? "progress" : "wait"}`}>
                    {goalStatusLabel(lang, status)}
                  </p>
                </div>
                <div className="row-actions">
                  <button className="ghost" type="button" onClick={() => setEditId(editId === goal.id ? null : goal.id)}>
                    {t(lang, "edit")}
                  </button>
                  <button className="ghost" type="button" onClick={() => removeGoal(goal.id)}>
                    {t(lang, "delete")}
                  </button>
                </div>
              </div>
              <p className="money">{money(left)}</p>
              <p className="fine">
                {t(lang, "leftToGo")} · {t(lang, "goal")} {money(goal.target)} · {t(lang, "saved")} {money(goal.saved)}
                {goal.due ? ` · ${t(lang, "by")} ${goal.due}` : ""}
              </p>
              {goal.note && <p className="subline">{goal.note}</p>}
              <div className="bar" aria-hidden="true">
                <span style={{ width: `${width}%` }} />
              </div>
              {(editing || editId === goal.id) && (
                <div className="form">
                  <label>
                    {t(lang, "name")}
                    <input value={goal.name} onChange={(event) => updateGoal(goal.id, { name: event.target.value })} />
                  </label>
                  <label>
                    {t(lang, "target")}
                    <input
                      inputMode="decimal"
                      value={goal.target}
                      onChange={(event) => updateGoal(goal.id, { target: Number(event.target.value) || 0 })}
                    />
                  </label>
                  <label>
                    {t(lang, "saved")}
                    <input
                      inputMode="decimal"
                      value={goal.saved}
                      onChange={(event) => updateGoal(goal.id, { saved: Number(event.target.value) || 0 })}
                    />
                  </label>
                  <label>
                    {t(lang, "dueDate")}
                    <input
                      type="date"
                      value={goal.due ?? ""}
                      onChange={(event) => updateGoal(goal.id, { due: event.target.value || undefined })}
                    />
                  </label>
                  <label>
                    {t(lang, "notes")}
                    <textarea value={goal.note} onChange={(event) => updateGoal(goal.id, { note: event.target.value })} />
                  </label>
                  {!editing && (
                    <div className="actions">
                      <button className="add" type="button" onClick={() => setEditId(null)}>
                        {t(lang, "done")}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

function Savings() {
  const { state, updateSaving, removeBill, addSaving } = useBudget();
  const editing = useSectionEdit();
  const lang = state.language;
  const figures = snapshot(state, TODAY.year, TODAY.month);
  const savingsBills = state.bills.filter((bill) => bill.group === "Savings");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [existingId, setExistingId] = useState("");
  const [name, setName] = useState("");
  const [total, setTotal] = useState("");
  const [amountNow, setAmountNow] = useState("");
  const [kind, setKind] = useState<"saving" | "goal">("saving");
  const [due, setDue] = useState("");
  const openEdit = (id: string) => {
    setMenuId(null);
    setEditId(id);
  };
  const openDelete = (id: string) => {
    setMenuId(null);
    setEditId(null);
    removeBill(id);
  };
  const resetForm = () => {
    setMode("new");
    setExistingId("");
    setName("");
    setTotal("");
    setAmountNow("");
    setKind("saving");
    setDue("");
    setAdding(false);
  };
  const selectExisting = (id: string) => {
    setExistingId(id);
    const bill = savingsBills.find((item) => item.id === id);
    if (!bill) return;
    const link = linkForSaving(bill);
    const goal = link?.goalId ? state.goals.find((item) => item.id === link.goalId) : undefined;
    setTotal(goal ? String(goal.target) : "");
    setKind(goal ? "goal" : "saving");
    setDue(goal?.due ?? "");
  };
  const openAdd = () => {
    const first = savingsBills[0];
    setMode(first ? "existing" : "new");
    setName("");
    setAmountNow("");
    if (first) selectExisting(first.id);
    else {
      setExistingId("");
      setTotal("");
      setKind("saving");
      setDue("");
    }
    setAdding(true);
  };
  const selectedExisting = savingsBills.find((bill) => bill.id === existingId);
  const submit = () => {
    const totalAmt = Number(total) || 0;
    const nowAmt = Number(amountNow) || 0;
    if (mode === "existing") {
      if (!existingId || nowAmt <= 0) return;
      addSaving({
        name: selectedExisting?.name ?? "",
        total: totalAmt,
        amountNow: nowAmt,
        kind: selectedExisting && linkForSaving(selectedExisting)?.goalId ? "goal" : "saving",
        existingId,
      });
      resetForm();
      return;
    }
    if (!name.trim() && totalAmt <= 0 && nowAmt <= 0) return;
    addSaving({
      name: name.trim() || t(lang, "savings"),
      total: totalAmt,
      amountNow: nowAmt,
      kind,
      due: kind === "goal" ? due || undefined : undefined,
    });
    resetForm();
  };
  return (
    <div className="premium-page savings-premium">
      <header className="premium-hero">
        <div>
          <p className="home-kicker">{t(lang, "savingsTitle")}</p>
          <h1>{t(lang, "savingsTitle")}</h1>
          <p className="lede">{t(lang, "savingsLede")}</p>
        </div>
        <button className="solid" type="button" onClick={openAdd}>
          {t(lang, "addSaving")}
        </button>
      </header>
      <div className="home-kpis">
        <article className="home-kpi">
          <p className="meta">{t(lang, "balance")}</p>
          <p className="money">{money(figures.assets)}</p>
          <p className="fine">{t(lang, "assets")}</p>
        </article>
        <article className="home-kpi">
          <p className="meta">{t(lang, "setThisMonth")}</p>
          <p className="money">{money(figures.savingsPaid)}</p>
        </article>
        <article className="home-kpi accent">
          <p className="meta">{t(lang, "leftToSave")}</p>
          <p className="money">{money(figures.leftToSave)}</p>
          <p className="fine">{t(lang, "stillOpen")}</p>
        </article>
      </div>
      <div className="premium-list">
        {savingsBills.map((bill) => {
          const link = linkForSaving(bill);
          const fund = state.funds.find((item) => item.id === link?.fundId);
          const goal = link?.goalId ? state.goals.find((item) => item.id === link.goalId) : undefined;
          const balance = fund?.balance ?? 0;
          return (
            <article className="premium-item" key={bill.id}>
              <div className="item-head">
                <div>
                  <p className="who">{bill.name}</p>
                  {goal ? (
                    <p className="status progress">{t(lang, "linkedGoal")}</p>
                  ) : (
                    <p className="status wait">{t(lang, "justSaving")}</p>
                  )}
                  <p className="money">{money(balance)}</p>
                  <p className="fine">
                    {t(lang, "thisMonth")} {money(bill.plan)}
                  </p>
                  {goal && (
                    <p className="subline">
                      {t(lang, "goal")} {money(goal.target)}
                      {goal.due ? ` · ${t(lang, "by")} ${goal.due}` : ""} · {t(lang, "saved")} {money(goal.saved)}
                    </p>
                  )}
                </div>
                <MoreMenu
                  label={bill.name}
                  open={menuId === bill.id}
                  onToggle={() => setMenuId(menuId === bill.id ? null : bill.id)}
                  onClose={() => setMenuId(null)}
                  onDelete={() => openDelete(bill.id)}
                  onEdit={() => openEdit(bill.id)}
                />
              </div>
              {(editing || editId === bill.id) && (
                <div className="form">
                  <label>
                    {t(lang, "name")}
                    <input value={bill.name} onChange={(event) => updateSaving(bill.id, { name: event.target.value })} />
                  </label>
                  <label>
                    {t(lang, "thisMonth")}
                    <input
                      inputMode="decimal"
                      value={bill.plan}
                      onChange={(event) => updateSaving(bill.id, { plan: Number(event.target.value) })}
                    />
                  </label>
                  <label>
                    {t(lang, "balance")}
                    <input
                      inputMode="decimal"
                      value={balance}
                      onChange={(event) => updateSaving(bill.id, { amount: Number(event.target.value) })}
                    />
                  </label>
                  {!editing && (
                    <div className="actions">
                      <button className="add" type="button" onClick={() => setEditId(null)}>
                        {t(lang, "done")}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {adding && (
        <div className="shade" role="dialog" aria-modal="true" aria-label={t(lang, "addSavingTitle")}>
          <div className="sheet premium-sheet">
            <div className="head">
              <h2>{t(lang, "addSavingTitle")}</h2>
              <button className="ghost" type="button" onClick={resetForm}>{t(lang, "close")}</button>
            </div>
            <div className="form">
              {savingsBills.length > 0 && (
                <>
                  <p className="meta">{t(lang, "pickSaving")}</p>
                  <div className="choices">
                    <button type="button" className={mode === "existing" ? "on" : ""} onClick={() => {
                      setMode("existing");
                      if (!existingId && savingsBills[0]) selectExisting(savingsBills[0].id);
                    }}>{t(lang, "existingSaving")}</button>
                    <button type="button" className={mode === "new" ? "on" : ""} onClick={() => setMode("new")}>{t(lang, "newSaving")}</button>
                  </div>
                </>
              )}
              {mode === "existing" && savingsBills.length > 0 ? (
                <>
                  <label>{t(lang, "existingSaving")}
                    <select value={existingId} onChange={(event) => selectExisting(event.target.value)}>
                      {savingsBills.map((bill) => {
                        const link = linkForSaving(bill);
                        const fund = state.funds.find((item) => item.id === link?.fundId);
                        const goal = link?.goalId ? state.goals.find((item) => item.id === link.goalId) : undefined;
                        const balance = fund?.balance ?? 0;
                        return (
                          <option key={bill.id} value={bill.id}>
                            {bill.name} · {money(balance)}{goal ? ` / ${money(goal.target)}` : ""}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                  {selectedExisting && linkForSaving(selectedExisting)?.goalId && (
                    <label>{t(lang, "totalAmount")}<input inputMode="decimal" value={total} onChange={(event) => setTotal(event.target.value)} /></label>
                  )}
                  <label>{t(lang, "amountNow")}<input inputMode="decimal" value={amountNow} onChange={(event) => setAmountNow(event.target.value)} autoFocus /></label>
                  <p className="fine">{t(lang, "addToExistingHint")}</p>
                </>
              ) : (
                <>
                  <label>{t(lang, "name")}<input value={name} onChange={(event) => setName(event.target.value)} autoFocus /></label>
                  <label>{t(lang, "totalAmount")}<input inputMode="decimal" value={total} onChange={(event) => setTotal(event.target.value)} /></label>
                  <label>{t(lang, "amountNow")}<input inputMode="decimal" value={amountNow} onChange={(event) => setAmountNow(event.target.value)} /></label>
                  <p className="meta">{t(lang, "savingKind")}</p>
                  <div className="choices">
                    <button type="button" className={kind === "saving" ? "on" : ""} onClick={() => setKind("saving")}>{t(lang, "justSaving")}</button>
                    <button type="button" className={kind === "goal" ? "on" : ""} onClick={() => setKind("goal")}>{t(lang, "asGoal")}</button>
                  </div>
                  {kind === "goal" && (
                    <label>{t(lang, "goalDeadline")}<input type="date" value={due} onChange={(event) => setDue(event.target.value)} /></label>
                  )}
                  <p className="fine">{t(lang, "savingSyncHint")}</p>
                </>
              )}
              <div className="actions sticky-actions">
                <button className="ghost" type="button" onClick={resetForm}>{t(lang, "cancel")}</button>
                <button className="add" type="button" onClick={submit}>{t(lang, "add")}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Debt() {
  const { state, payDebt, setDebtFocus, addDebt, updateDebt, removeDebt, setBrowse } = useBudget();
  const editing = useSectionEdit();
  const lang = state.language;
  const figures = snapshot(state, TODAY.year, TODAY.month);
  const [editId, setEditId] = useState<string | null>(null);
  const ordered = [...state.debts].sort((a, b) =>
    state.debtFocus === "interest" ? b.apr - a.apr : a.balance - b.balance,
  );
  const focusId = ordered[0]?.id;
  return (
    <div className="premium-page debt-premium">
      <header className="premium-hero">
        <div>
          <p className="home-kicker">{t(lang, "debt")}</p>
          <h1>{t(lang, "debtTitle")}</h1>
          <p className="lede">{t(lang, "debtLede")}</p>
        </div>
        <button
          className="solid"
          type="button"
          onClick={() => {
            const dueDate = isoDate(TODAY.year, TODAY.month, TODAY.day);
            addDebt({ name: t(lang, "debt"), balance: 1000, original: 1000, minimum: 50, apr: 10, dueDate });
            setBrowse(TODAY.year, TODAY.month);
          }}
        >
          {t(lang, "newDebt")}
        </button>
      </header>

      <div className="home-kpis">
        <article className="home-kpi">
          <p className="meta">{t(lang, "totalStillOwed")}</p>
          <p className="money">{money(figures.liabilities)}</p>
        </article>
        <article className="home-kpi">
          <p className="meta">{t(lang, "minimumsDue")}</p>
          <p className="money">{money(figures.dueThisMonth)}</p>
        </article>
        <article className="home-kpi accent">
          <p className="meta">{t(lang, "averageApr")}</p>
          <p className="money">{averageApr(state.debts).toFixed(1)}%</p>
        </article>
      </div>

      <article className="premium-panel">
        <div className="premium-panel-head">
          <div>
            <p className="who">{t(lang, "focusOrder")}</p>
            <p className="subline">{t(lang, "focusOrderSub")}</p>
          </div>
        </div>
        <div className="choices">
          <button type="button" className={state.debtFocus === "interest" ? "on" : ""} onClick={() => setDebtFocus("interest")}>
            {t(lang, "highestInterest")}
          </button>
          <button type="button" className={state.debtFocus === "balance" ? "on" : ""} onClick={() => setDebtFocus("balance")}>
            {t(lang, "smallestBalance")}
          </button>
        </div>
      </article>

      <div className="premium-list">
        {ordered.map((debt) => {
          const paid = state.debtPaid[payKey(TODAY.year, TODAY.month, debt.id)] ?? 0;
          const left = Math.max(0, debt.minimum - paid);
          const progress = debt.original > 0 ? Math.min(100, ((debt.original - debt.balance) / debt.original) * 100) : 0;
          return (
            <article className={`premium-item${debt.id === focusId ? " focus" : ""}`} key={debt.id}>
              <div className="item-head">
                <div>
                  <p className="who">{debt.name}</p>
                  {debt.id === focusId && <p className="status progress">{t(lang, "focusFirst")}</p>}
                  <p className="subline">
                    {money(debt.balance)} · {debt.apr}% APR · {money(debt.minimum)}/mo · {formatDueDate(debt.dueDate)}
                  </p>
                </div>
                <div className="row-actions">
                  <button className="ghost" type="button" onClick={() => setEditId(editId === debt.id ? null : debt.id)}>
                    {t(lang, "edit")}
                  </button>
                  <button className="ghost" type="button" onClick={() => removeDebt(debt.id)}>
                    {t(lang, "delete")}
                  </button>
                </div>
              </div>
              <div className="bar" aria-hidden="true">
                <span style={{ width: `${progress}%` }} />
              </div>
              <div className="premium-item-foot">
                <p className="fine">
                  {Math.round(progress)}% · {clearBy(debt)}
                </p>
                {left > 0 && (
                  <button className="solid" type="button" onClick={() => payDebt(debt.id, left)}>
                    {t(lang, "pay")} {money(left)}
                  </button>
                )}
              </div>
              {(editing || editId === debt.id) && (
                <div className="form">
                  <label>
                    {t(lang, "name")}
                    <input value={debt.name} onChange={(event) => updateDebt(debt.id, { name: event.target.value })} />
                  </label>
                  <label>
                    {t(lang, "balance")}
                    <input
                      inputMode="decimal"
                      value={debt.balance}
                      onChange={(event) => updateDebt(debt.id, { balance: Number(event.target.value) || 0 })}
                    />
                  </label>
                  <label>
                    {t(lang, "min")}
                    <input
                      inputMode="decimal"
                      value={debt.minimum}
                      onChange={(event) => updateDebt(debt.id, { minimum: Number(event.target.value) || 0 })}
                    />
                  </label>
                  <label>
                    {t(lang, "apr")}
                    <input
                      inputMode="decimal"
                      value={debt.apr}
                      onChange={(event) => updateDebt(debt.id, { apr: Number(event.target.value) || 0 })}
                    />
                  </label>
                  <label>
                    {t(lang, "dueDate")}
                    <input
                      type="date"
                      value={debt.dueDate}
                      onChange={(event) => {
                        const next = event.target.value;
                        updateDebt(debt.id, { dueDate: next });
                        const when = readDate(next);
                        if (when) setBrowse(when.year, when.month);
                      }}
                    />
                  </label>
                  {!editing && (
                    <div className="actions">
                      <button className="add" type="button" onClick={() => setEditId(null)}>
                        {t(lang, "done")}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

function Envelopes() {
  const { state, updateBill, updateSpend, removeBill, removeSpend, addBill, setBrowse } = useBudget();
  const editing = useSectionEdit();
  const lang = state.language;
  const groups: Group[] = ["Needs", "Wants"];
  const [menuId, setMenuId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [openGroup, setOpenGroup] = useState<Group | null>(null);
  const openEdit = (id: string) => {
    setMenuId(null);
    setEditId(id);
  };
  const openDeleteBill = (id: string) => {
    setMenuId(null);
    setEditId(null);
    removeBill(id);
  };
  const openDeleteSpend = (id: string) => {
    setMenuId(null);
    setEditId(null);
    removeSpend(id);
  };
  const toggleGroup = (group: Group) => {
    setOpenGroup((current) => (current === group ? null : group));
  };
  const envelopeStats = groups.map((group) => {
    const bills = state.bills.filter((bill) => bill.group === group);
    const plan = bills.reduce((sum, bill) => sum + bill.plan, 0);
    const paid = bills.reduce(
      (sum, bill) => sum + Math.min(bill.plan, state.payments[payKey(TODAY.year, TODAY.month, bill.id)] ?? 0),
      0,
    );
    return { group, plan, paid, left: Math.max(0, plan - paid), count: bills.length };
  });
  const totalPlan = envelopeStats.reduce((sum, row) => sum + row.plan, 0);
  const totalLeft = envelopeStats.reduce((sum, row) => sum + row.left, 0);
  return (
    <div className="premium-page envelopes-premium">
      <header className="premium-hero">
        <div>
          <p className="home-kicker">{t(lang, "envelopesTitle")}</p>
          <h1>{t(lang, "envelopesTitle")}</h1>
          <p className="lede">{t(lang, "envelopesLede")}</p>
        </div>
      </header>

      <div className="home-kpis">
        <article className="home-kpi">
          <p className="meta">{t(lang, "plan")}</p>
          <p className="money">{money(totalPlan)}</p>
        </article>
        <article className="home-kpi">
          <p className="meta">{t(lang, "left")}</p>
          <p className="money">{money(totalLeft)}</p>
        </article>
        <article className="home-kpi accent">
          <p className="meta">{groupLabel(lang, "Needs")} / {groupLabel(lang, "Wants")}</p>
          <p className="money">
            {envelopeStats[0]?.count ?? 0} · {envelopeStats[1]?.count ?? 0}
          </p>
        </article>
      </div>

      {groups.map((group) => {
        const stats = envelopeStats.find((row) => row.group === group)!;
        const pct = stats.plan > 0 ? Math.min(100, (stats.paid / stats.plan) * 100) : 0;
        const expanded = editing || openGroup === group;
        const itemCount =
          state.bills.filter((bill) => bill.group === group).length +
          state.spends.filter((spend) => spend.group === group).length;
        return (
          <section className={`premium-panel envelope-section${expanded ? " open" : ""}`} key={group}>
            <div className="premium-panel-head">
              <button
                className="envelope-toggle"
                type="button"
                aria-expanded={expanded}
                onClick={() => toggleGroup(group)}
              >
                <span className="envelope-toggle-copy">
                  <h2>
                    {groupLabel(lang, group)}
                    <span className="envelope-chevron" aria-hidden="true">{expanded ? "▾" : "▸"}</span>
                  </h2>
                  <p className="subline">
                    {t(lang, "plan")} {money(stats.plan)} · {t(lang, "paid")} {money(stats.paid)} · {t(lang, "left")}{" "}
                    {money(stats.left)}
                    {!expanded ? ` · ${itemCount}` : ""}
                  </p>
                </span>
              </button>
              <button
                className="solid"
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setOpenGroup(group);
                  addBill({
                    name: group === "Needs" ? t(lang, "newNeedsBill") : t(lang, "newWantsBill"),
                    group,
                    plan: 100,
                    dueDay: TODAY.day,
                  });
                  setBrowse(TODAY.year, TODAY.month);
                }}
              >
                {t(lang, "newBill")}
              </button>
            </div>
            <div className="bar compare" aria-hidden="true">
              <span className="planned" style={{ width: "100%" }} />
              <span className="actual" style={{ width: `${pct}%` }} />
            </div>
            {expanded && (
            <div className="premium-list tight">
              {state.bills
                .filter((bill) => bill.group === group)
                .map((bill) => {
                  const paid = state.payments[payKey(TODAY.year, TODAY.month, bill.id)] ?? 0;
                  const left = Math.max(0, bill.plan - paid);
                  const fill = bill.plan > 0 ? Math.min(100, (paid / bill.plan) * 100) : 0;
                  return (
                    <article className="premium-item" key={bill.id}>
                      <div className="item-head">
                        <div>
                          <p className="who">{bill.name}</p>
                          <p className="subline">
                            {t(lang, "plan")} {money(bill.plan)} · {t(lang, "paid")} {money(paid)} · {t(lang, "left")}{" "}
                            {money(left)}
                          </p>
                        </div>
                        <MoreMenu
                          label={bill.name}
                          open={menuId === bill.id}
                          onToggle={() => setMenuId(menuId === bill.id ? null : bill.id)}
                          onClose={() => setMenuId(null)}
                          onDelete={() => openDeleteBill(bill.id)}
                          onEdit={() => openEdit(bill.id)}
                        />
                      </div>
                      <div className="bar" aria-hidden="true">
                        <span style={{ width: `${fill}%` }} />
                      </div>
                      {(editing || editId === bill.id) && (
                        <div className="form">
                          <label>
                            {t(lang, "name")}
                            <input value={bill.name} onChange={(event) => updateBill(bill.id, { name: event.target.value })} />
                          </label>
                          <label>
                            {t(lang, "amount")}
                            <input
                              inputMode="decimal"
                              value={bill.plan}
                              onChange={(event) => updateBill(bill.id, { plan: Number(event.target.value) })}
                            />
                          </label>
                          <label>
                            {t(lang, "date")}
                            <input
                              type="date"
                              value={isoDate(TODAY.year, TODAY.month, bill.dueDay)}
                              onChange={(event) => {
                                const when = readDate(event.target.value);
                                if (when) updateBill(bill.id, { dueDay: when.day });
                              }}
                            />
                          </label>
                          <GroupPick groups={groups} value={bill.group} onChange={(next) => updateBill(bill.id, { group: next })} />
                          {!editing && (
                            <div className="actions">
                              <button className="add" type="button" onClick={() => setEditId(null)}>
                                {t(lang, "done")}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              {state.spends
                .filter((spend) => spend.group === group)
                .map((spend) => (
                  <article className="premium-item spend" key={spend.id}>
                    <div className="item-head">
                      <div>
                        <p className="who">{spend.name}</p>
                        <p className="subline">
                          {money(spend.amount)} · {monthShort(lang, spend.month)} {spend.day}
                        </p>
                      </div>
                      <MoreMenu
                        label={spend.name}
                        open={menuId === spend.id}
                        onToggle={() => setMenuId(menuId === spend.id ? null : spend.id)}
                        onClose={() => setMenuId(null)}
                        onDelete={() => openDeleteSpend(spend.id)}
                        onEdit={() => openEdit(spend.id)}
                      />
                    </div>
                    {(editing || editId === spend.id) && (
                      <div className="form">
                        <label>
                          {t(lang, "name")}
                          <input value={spend.name} onChange={(event) => updateSpend(spend.id, { name: event.target.value })} />
                        </label>
                        <label>
                          {t(lang, "amount")}
                          <input
                            inputMode="decimal"
                            value={spend.amount}
                            onChange={(event) => updateSpend(spend.id, { amount: Number(event.target.value) })}
                          />
                        </label>
                        <label>
                          {t(lang, "date")}
                          <input
                            type="date"
                            value={isoDate(spend.year, spend.month, spend.day)}
                            onChange={(event) => {
                              const when = readDate(event.target.value);
                              if (when) updateSpend(spend.id, when);
                            }}
                          />
                        </label>
                        <GroupPick groups={groups} value={spend.group} onChange={(next) => updateSpend(spend.id, { group: next })} />
                        {!editing && (
                          <div className="actions">
                            <button className="add" type="button" onClick={() => setEditId(null)}>
                              {t(lang, "done")}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                ))}
            </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function MoreMenu({ label, open, onToggle, onClose, onEdit, onDelete }: { label: string; open: boolean; onToggle: () => void; onClose: () => void; onEdit: () => void; onDelete?: () => void }) {
  const { state } = useBudget();
  const lang = state.language;
  return (
    <div className="more-wrap">
      <button className="more" type="button" aria-label={`${t(lang, "optionsFor")} ${label}`} aria-expanded={open} onClick={onToggle}>
        <span /><span /><span />
      </button>
      {open && (
        <>
          <button className="menu-shade" type="button" aria-label={t(lang, "close")} onClick={onClose} />
          <div className="menu">
            {onDelete && <button type="button" onClick={onDelete}>{t(lang, "delete")}</button>}
            <button type="button" onClick={onEdit}>{t(lang, "edit")}</button>
          </div>
        </>
      )}
    </div>
  );
}

function GroupPick({ value, onChange, groups = ["Needs", "Wants", "Savings"] }: { value: Group; onChange: (group: Group) => void; groups?: Group[] }) {
  const { state } = useBudget();
  const lang = state.language;
  return (
    <div className={groups.length === 3 ? "choices three" : "choices"} aria-label={t(lang, "envelope")}>
      {groups.map((group) => (
        <button key={group} type="button" className={value === group ? "on" : ""} onClick={() => onChange(group)}>{groupLabel(lang, group)}</button>
      ))}
    </div>
  );
}

function Settings() {
  const { state, setName, setNight, setColorway, setLanguage, archiveYear, reset } = useBudget();
  const lang = state.language;
  const [archiveLabel, setArchiveLabel] = useState(String(state.browseYear));
  return (
    <div className="premium-page settings-premium">
      <header className="premium-hero">
        <div>
          <p className="home-kicker">{t(lang, "settingsTitle")}</p>
          <h1>{t(lang, "settingsTitle")}</h1>
          <p className="lede">{t(lang, "settingsLede")}</p>
        </div>
      </header>
      <div className="premium-panel">
        <BackupSettingsCard lang={lang} />
      </div>
      <div className="premium-panel">
        <div className="name-with-photo">
          <AvatarPhoto />
          <label>
            {t(lang, "yourName")}
            <input value={state.name} onChange={(event) => setName(event.target.value)} />
          </label>
        </div>
        <label>
          {t(lang, "yourLanguage")}
          <select value={state.language} onChange={(event) => setLanguage(event.target.value as Lang)}>
            {LANGUAGES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <article className="premium-panel">
        <p className="who">{t(lang, "colorway")}</p>
        <p className="subline">{t(lang, "colorwaySub")}</p>
        <div className="swatches">
          {COLORWAYS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={state.colorway === item.id ? "swatch on" : "swatch"}
              style={{ background: item.accent }}
              onClick={() => setColorway(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </article>
      <article className="premium-panel night-panel">
        <div className="night-row">
          <div>
            <p className="who">{t(lang, "nightMode")}</p>
            <p className="subline">{state.night ? t(lang, "nightOn") : t(lang, "nightOff")}</p>
          </div>
          <button
            className={`night-switch${state.night ? " on" : ""}`}
            type="button"
            role="switch"
            aria-checked={state.night}
            onClick={() => setNight(!state.night)}
          >
            <span className="night-switch-knob" />
          </button>
        </div>
      </article>
      <article className="premium-panel">
        <p className="who">{t(lang, "yourData")}</p>
        <p className="subline">{t(lang, "yourDataSub")}</p>
        <div className="stack">
          <button className="pill" type="button" onClick={reset}>
            {t(lang, "eraseAll")}
          </button>
        </div>
      </article>
      <article className="premium-panel">
        <p className="who">{t(lang, "yearlyArchive")}</p>
        <p className="subline">{t(lang, "yearlyArchiveSub")}</p>
        <label>
          {t(lang, "labelArchive")}
          <input value={archiveLabel} onChange={(event) => setArchiveLabel(event.target.value)} />
        </label>
        <button
          className="solid"
          type="button"
          onClick={() => {
            archiveYear(archiveLabel);
            setArchiveLabel(String(state.browseYear + 1));
          }}
        >
          {t(lang, "archiveFresh")}
        </button>
        {state.archives.length === 0 ? (
          <p className="fine empty-box">{t(lang, "noArchives")}</p>
        ) : (
          state.archives.map((item) => (
            <p className="subline" key={item.id}>
              {item.label} · {t(lang, "in")} {money(item.income)} · {t(lang, "out")} {money(item.out)}
            </p>
          ))
        )}
      </article>
      <p className="fine">Build {DEMO_BUILD_ID}</p>
    </div>
  );
}

function YearlyReview() {
  const { state, setBrowse } = useBudget();
  const lang = state.language;
  const rows = yearReview(state, state.browseYear);
  const income = rows.reduce((sum, row) => sum + row.income, 0);
  const out = rows.reduce((sum, row) => sum + row.out, 0);
  const max = Math.max(...rows.map((row) => Math.max(row.income, row.out)), 1);
  const [openMonth, setOpenMonth] = useState<number | null>(null);
  const selected = openMonth == null ? null : rows.find((row) => row.month === openMonth) ?? null;
  return (
    <div className="premium-page yearly-premium">
      <header className="premium-hero">
        <div>
          <p className="home-kicker">{t(lang, "yearlyTitle")}</p>
          <h1>{t(lang, "yearlyTitle")}</h1>
          <p className="lede">
            {t(lang, "yearlyLede")} {state.browseYear}.
          </p>
        </div>
        <div className="premium-hero-actions">
          <button className="pill" type="button" onClick={() => setBrowse(state.browseYear - 1, state.browseMonth)}>
            {t(lang, "prev")}
          </button>
          <button className="pill" type="button" onClick={() => setBrowse(state.browseYear + 1, state.browseMonth)}>
            {t(lang, "next")}
          </button>
        </div>
      </header>
      <div className="home-kpis">
        <article className="home-kpi tone-in">
          <p className="meta">{t(lang, "totalIncome")}</p>
          <p className="money">{money(income)}</p>
        </article>
        <article className="home-kpi tone-out">
          <p className="meta">{t(lang, "totalOut")}</p>
          <p className="money">{money(out)}</p>
        </article>
        <article className="home-kpi accent">
          <p className="meta">{t(lang, "netYear")}</p>
          <p className="money">{money(income - out)}</p>
        </article>
      </div>
      <article className="premium-panel">
        <p className="who">{t(lang, "monthByMonth")}</p>
        <p className="fine">{t(lang, "yearBarsFine")}</p>
        <div className="year-bars">
          {rows.map((row) => (
            <button
              type="button"
              className={openMonth === row.month ? "year-col on" : "year-col"}
              key={row.month}
              onClick={() => setOpenMonth((prev) => (prev === row.month ? null : row.month))}
            >
              <div className="year-pair">
                <span className="in" style={{ height: `${(row.income / max) * 100}%` }} />
                <span className="out" style={{ height: `${(row.out / max) * 100}%` }} />
              </div>
              <p>{monthShort(lang, row.month)}</p>
            </button>
          ))}
        </div>
      </article>
      {selected && (
        <article className="premium-item year-detail">
          <p className="who">{monthLong(lang, selected.month)}</p>
          <div className="home-kpis compact">
            <div>
              <p className="meta">{t(lang, "in")}</p>
              <p className="money">{money(selected.income)}</p>
            </div>
            <div>
              <p className="meta">{t(lang, "out")}</p>
              <p className="money">{money(selected.out)}</p>
            </div>
            <div>
              <p className="meta">{t(lang, "net")}</p>
              <p className="money">{money(selected.net)}</p>
            </div>
          </div>
        </article>
      )}
    </div>
  );
}

function TransactionLog() {
  const { state, setBrowse, updateSpend, removeSpend } = useBudget();
  const editing = useSectionEdit();
  const lang = state.language;
  const [openBucket, setOpenBucket] = useState<"Needs" | "Wants" | "Debt" | null>(null);
  useEffect(() => {
    setOpenBucket(null);
  }, [state.browseYear, state.browseMonth]);
  const rows = transactionLog(state, state.browseYear, state.browseMonth);
  // Average / totals follow the three bars: Needs + Wants + Debt (debts included).
  const chartRows = chartTransactionRows(state, state.browseYear, state.browseMonth);
  const total = chartRows.reduce((sum, row) => sum + row.amount, 0);
  const average = chartRows.length ? total / chartRows.length : 0;
  const spendIds = new Set(state.spends.map((spend) => spend.id));
  const buckets = [
    { id: "Needs" as const, label: groupLabel(lang, "Needs"), tone: "needs" },
    { id: "Wants" as const, label: groupLabel(lang, "Wants"), tone: "wants" },
    { id: "Debt" as const, label: t(lang, "debt"), tone: "debt" },
  ];
  const totals = {
    Needs: chartRows.filter((row) => row.group === "Needs").reduce((sum, row) => sum + row.amount, 0),
    Wants: chartRows.filter((row) => row.group === "Wants").reduce((sum, row) => sum + row.amount, 0),
    Debt: chartRows.filter((row) => row.group === "Debt").reduce((sum, row) => sum + row.amount, 0),
  };
  const maxBar = Math.max(totals.Needs, totals.Wants, totals.Debt, 1);
  const visibleRows = openBucket ? rows.filter((row) => row.group === openBucket) : [];
  const bucketLabel = (group: string) => {
    if (group === "Debt") return t(lang, "debt");
    return groupLabel(lang, group);
  };
  return (
    <div className="premium-page log-premium">
      <header className="premium-hero">
        <div>
          <p className="home-kicker">{t(lang, "logTitle")}</p>
          <h1>{t(lang, "logTitle")}</h1>
          <p className="lede">{t(lang, "logLede")}</p>
        </div>
      </header>
      <div className="premium-panel">
        <div className="months">
          {Array.from({ length: 12 }, (_, index) => (
            <button
              key={index}
              type="button"
              className={index + 1 === state.browseMonth ? "pill on" : "pill"}
              onClick={() => setBrowse(state.browseYear, index + 1)}
            >
              {monthShort(lang, index + 1)}
            </button>
          ))}
        </div>
      </div>
      <div className="home-kpis">
        <article className="home-kpi">
          <p className="meta">
            {t(lang, "transactionsIn")} {monthLong(lang, state.browseMonth)}
          </p>
          <p className="money">{chartRows.length}</p>
        </article>
        <article className="home-kpi">
          <p className="meta">{t(lang, "totalTracked")}</p>
          <p className="money">{money(total)}</p>
        </article>
        <article className="home-kpi accent">
          <p className="meta">{t(lang, "averagePer")}</p>
          <p className="money">{money(average)}</p>
        </article>
      </div>
      <article className="premium-panel log-bars-panel">
        <div className="premium-panel-head">
          <div>
            <p className="who">{t(lang, "logBreakdown")}</p>
            <p className="subline">{t(lang, "logBreakdownSub")}</p>
          </div>
        </div>
        <div className="log-vbars" role="list">
          {buckets.map((bucket) => {
            const value = totals[bucket.id];
            const height = Math.max(8, Math.round((value / maxBar) * 160));
            const selected = openBucket === bucket.id;
            return (
              <button
                key={bucket.id}
                type="button"
                role="listitem"
                className={`log-vbar ${bucket.tone}${selected ? " on" : ""}`}
                aria-pressed={selected}
                onClick={() => setOpenBucket((current) => (current === bucket.id ? null : bucket.id))}
              >
                <span className="log-vbar-value">{money(value)}</span>
                <span className="log-vbar-track" aria-hidden="true">
                  <span className="log-vbar-fill" style={{ height: `${height}px` }} />
                </span>
                <span className="log-vbar-label">{bucket.label}</span>
              </button>
            );
          })}
        </div>
      </article>
      {chartRows.length === 0 && <p className="lede">{t(lang, "nothingTracked")}</p>}
      {openBucket && visibleRows.length === 0 && (
        <p className="lede">{t(lang, "nothingInBucket")}</p>
      )}
      {openBucket && visibleRows.length > 0 && (
        <div className="premium-list log-detail">
          {visibleRows.map((row) => {
            const isSpend = spendIds.has(row.id);
            const spend = isSpend ? state.spends.find((item) => item.id === row.id) : undefined;
            return (
              <article className="premium-item" key={row.id}>
                <div className="item-head">
                  <div>
                    <p className="fine">
                      {monthShort(lang, row.month)} {row.day}
                    </p>
                    <p className="who">{row.name}</p>
                    <p className="status progress">{bucketLabel(String(row.group))}</p>
                    {row.notes && <p className="subline">{row.notes}</p>}
                  </div>
                  <div className="row-actions">
                    <p className="money">{money(row.amount)}</p>
                    {editing && isSpend && (
                      <button className="ghost" type="button" onClick={() => removeSpend(row.id)}>
                        {t(lang, "delete")}
                      </button>
                    )}
                  </div>
                </div>
                {editing && spend && (
                  <div className="form">
                    <label>
                      {t(lang, "name")}
                      <input value={spend.name} onChange={(event) => updateSpend(spend.id, { name: event.target.value })} />
                    </label>
                    <label>
                      {t(lang, "amount")}
                      <input
                        inputMode="decimal"
                        value={spend.amount}
                        onChange={(event) => updateSpend(spend.id, { amount: Number(event.target.value) })}
                      />
                    </label>
                    <label>
                      {t(lang, "notes")}
                      <input value={spend.notes} onChange={(event) => updateSpend(spend.id, { notes: event.target.value })} />
                    </label>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Track({ onClose }: { onClose: () => void }) {
  const { state, trackBill, payBill, payDebt, updateBill, updateDebt, setBrowse } = useBudget();
  const lang = state.language;
  const [mode, setMode] = useState<"new" | "bill">("new");
  const [name, setName] = useState("");
  const [destination, setDestination] = useState<"envelopes" | "debt">("envelopes");
  const [envelopeGroup, setEnvelopeGroup] = useState<"Needs" | "Wants">("Needs");
  const [date, setDate] = useState(isoDate(TODAY.year, TODAY.month, TODAY.day));
  const [amount, setAmount] = useState("");
  const [paid, setPaid] = useState("");
  const [notes, setNotes] = useState("");
  const [openId, setOpenId] = useState("");
  const when = readDate(date);
  const planTotal = Number(amount) || 0;
  const paidNow = Number(paid) || 0;
  const leftNow = Math.max(0, planTotal - paidNow);

  const openItems = useMemo(() => {
    const bills = state.bills
      .filter((bill) => bill.group === "Needs" || bill.group === "Wants")
      .map((bill) => {
        const already = state.payments[payKey(TODAY.year, TODAY.month, bill.id)] ?? 0;
        const left = Math.max(0, bill.plan - already);
        return {
          id: `bill:${bill.id}`,
          sourceId: bill.id,
          kind: "bill" as const,
          name: bill.name,
          left,
          where: bill.group,
          dueDay: bill.dueDay,
        };
      })
      .filter((item) => item.left > 0);
    const debts = state.debts
      .map((debt) => {
        const already = state.debtPaid[payKey(TODAY.year, TODAY.month, debt.id)] ?? 0;
        const plan = Math.max(debt.minimum, already);
        const left = Math.max(0, plan - already);
        const due = readDate(debt.dueDate);
        return {
          id: `debt:${debt.id}`,
          sourceId: debt.id,
          kind: "debt" as const,
          name: debt.name,
          left,
          where: "Debt",
          dueDay: due?.day ?? TODAY.day,
        };
      })
      .filter((item) => item.left > 0);
    return [...bills, ...debts];
  }, [state.bills, state.debtPaid, state.debts, state.payments]);

  const selectedOpen = openItems.find((item) => item.id === openId) ?? openItems[0] ?? null;
  const payAmount = Number(amount) || 0;

  const preview = useMemo(() => {
    const base = snapshot(state, TODAY.year, TODAY.month).safe;
    const spend = mode === "new" ? paidNow : payAmount;
    if (mode === "new" && destination === "envelopes") return base;
    return base - spend;
  }, [destination, mode, paidNow, payAmount, state]);

  const syncNote = mode === "new"
    ? leftNow > 0
      ? t(lang, "syncPaidLeft").replace("{paid}", money(paidNow)).replace("{left}", money(leftNow))
      : planTotal > 0
        ? t(lang, "syncPaidFull")
        : t(lang, "syncEnterAmount")
    : selectedOpen
      ? t(lang, "syncPaysToward").replace("{name}", selectedOpen.name).replace("{where}", selectedOpen.where === "Debt" ? t(lang, "debt") : groupLabel(lang, selectedOpen.where))
      : t(lang, "syncNoOpen");

  return (
    <div className="shade" role="presentation" onClick={onClose}>
      <div
        className="window track-window"
        role="dialog"
        aria-label={t(lang, "trackTitle")}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="track-window-head">
          <p className="home-kicker">{t(lang, "trackSpending")}</p>
          <h2>{t(lang, "trackTitle")}</h2>
          <p className="fine">
            {t(lang, "leftToUse")}: <strong>{money(preview)}</strong>
          </p>
        </div>
        <div className="choices">
          <button
            type="button"
            className={mode === "new" ? "on" : ""}
            onClick={() => {
              setMode("new");
              setAmount("");
              setPaid("");
              setDate(isoDate(TODAY.year, TODAY.month, TODAY.day));
            }}
          >
            {t(lang, "newSpend")}
          </button>
          <button
            type="button"
            className={mode === "bill" ? "on" : ""}
            onClick={() => {
              setMode("bill");
              setAmount("");
              const first = openItems[0];
              setOpenId(first?.id ?? "");
              if (first) setDate(isoDate(TODAY.year, TODAY.month, first.dueDay));
            }}
          >
            {t(lang, "payABill")}
          </button>
        </div>

        {mode === "new" ? (
          <>
            <label>{t(lang, "name")}<input value={name} placeholder={t(lang, "namePlaceholder")} onChange={(event) => setName(event.target.value)} /></label>
            <div>
              <p className="meta">{t(lang, "sendTo")}</p>
              <div className="choices">
                <button type="button" className={destination === "envelopes" ? "on" : ""} onClick={() => setDestination("envelopes")}>{t(lang, "envelopes")}</button>
                <button type="button" className={destination === "debt" ? "on" : ""} onClick={() => setDestination("debt")}>{t(lang, "debt")}</button>
              </div>
            </div>
            {destination === "envelopes" && (
              <div>
                <p className="meta">{t(lang, "envelope")}</p>
                <GroupPick groups={["Needs", "Wants"]} value={envelopeGroup} onChange={(next) => setEnvelopeGroup(next as "Needs" | "Wants")} />
              </div>
            )}
            <label>{t(lang, "date")}<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
            <label>{t(lang, "amount")}
              <input
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(event) => {
                  const next = event.target.value;
                  setAmount(next);
                  setPaid(next);
                }}
              />
            </label>
            <label>{t(lang, "paidNow")}
              <input
                inputMode="decimal"
                placeholder="0.00"
                value={paid}
                onChange={(event) => setPaid(event.target.value)}
              />
            </label>
            <p className="fine">{t(lang, "leftAuto")}: <strong>{money(leftNow)}</strong></p>
          </>
        ) : (
          <>
            <label>{t(lang, "bill")}
              <select
                value={selectedOpen?.id ?? ""}
                onChange={(event) => {
                  const nextId = event.target.value;
                  const next = openItems.find((item) => item.id === nextId);
                  setOpenId(nextId);
                  if (next) setDate(isoDate(TODAY.year, TODAY.month, next.dueDay));
                }}
                disabled={openItems.length === 0}
              >
                {openItems.length === 0 && <option value="">{t(lang, "noUnpaid")}</option>}
                {openItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} · {item.where === "Debt" ? t(lang, "debt") : groupLabel(lang, item.where)} · {t(lang, "left")} {money(item.left)}
                  </option>
                ))}
              </select>
            </label>
            <label>{t(lang, "date")}<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
            <label>{t(lang, "amount")}
              <input inputMode="decimal" placeholder="0.00" value={amount} onChange={(event) => setAmount(event.target.value)} />
            </label>
            {selectedOpen && (
              <p className="fine">{t(lang, "openLeft")}: {money(selectedOpen.left)} · {t(lang, "goesTo")} {selectedOpen.where === "Debt" ? t(lang, "debt") : groupLabel(lang, selectedOpen.where)}</p>
            )}
          </>
        )}

        <p className="fine">{syncNote}</p>
        <label>{t(lang, "notes")}<textarea value={notes} placeholder={t(lang, "notesPlaceholder")} onChange={(event) => setNotes(event.target.value)} /></label>
        <div className="actions">
          <button type="button" onClick={onClose}>{t(lang, "cancel")}</button>
          <button className="add" type="button" onClick={() => {
            if (!when) return;
            if (mode === "new") {
              if (!name.trim() || planTotal <= 0 || paidNow < 0 || paidNow > planTotal) return;
              trackBill({
                name: name.trim(),
                destination,
                envelopeGroup,
                paid: paidNow,
                plan: planTotal,
                dueDay: when.day,
                dueDate: isoDate(when.year, when.month, when.day),
              });
            } else {
              if (!selectedOpen || payAmount <= 0) return;
              const applied = Math.min(payAmount, selectedOpen.left);
              if (selectedOpen.kind === "bill") {
                payBill(selectedOpen.sourceId, applied);
                updateBill(selectedOpen.sourceId, { dueDay: when.day });
              } else {
                payDebt(selectedOpen.sourceId, applied);
                updateDebt(selectedOpen.sourceId, { dueDate: isoDate(when.year, when.month, when.day) });
              }
            }
            setBrowse(when.year, when.month);
            onClose();
          }}>{t(lang, "add")}</button>
        </div>
      </div>
    </div>
  );
}
