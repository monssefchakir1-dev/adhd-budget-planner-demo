/** Paste your Etsy product URL here when ready. Leave empty until then. */
export const DEMO_ETSY_URL = "";

/** Free edits in the live demo before editing locks. */
export const DEMO_MAX_CHANGES = 15;

export const DEMO_STORAGE_KEY = "adhd-budget-demo-v1";
export const DEMO_TRIES_KEY = "adhd-budget-demo-tries-v1";

export function loadDemoChangesLeft() {
  try {
    const raw = localStorage.getItem(DEMO_TRIES_KEY);
    if (raw == null) return DEMO_MAX_CHANGES;
    const value = Number(raw);
    if (Number.isNaN(value)) return DEMO_MAX_CHANGES;
    return Math.max(0, Math.min(DEMO_MAX_CHANGES, Math.round(value)));
  } catch {
    return DEMO_MAX_CHANGES;
  }
}

export function saveDemoChangesLeft(value: number) {
  localStorage.setItem(DEMO_TRIES_KEY, String(Math.max(0, value)));
}
