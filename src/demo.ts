/** Etsy product URL for the full planner. */
export const DEMO_ETSY_URL =
  "https://www.etsy.com/listing/4620456028/adhd-budget-planner-browser-app-paycheck?ref=listings_manager_grid";

/** Free edits in the live demo. Starts at 0/15, locks at 15/15. */
export const DEMO_MAX_CHANGES = 15;

/** Build identifier for verifying which demo build is active on a device. */
export const DEMO_BUILD_ID = "demo-2026-12-04-v6";

/** Seed version marker used only to upgrade unmodified demo sessions (`used === 0`). */
export const DEMO_SEED_VERSION = "nyc-v6";
export const DEMO_SEED_MARKER_KEY = "adhd-budget-planner-demo-seed-version";

/** Bumped when the demo seed changes so returning visitors see fresh sample data. */
export const DEMO_STORAGE_KEY = "adhd-budget-planner-demo-v3";
export const DEMO_USED_KEY = "adhd-budget-planner-demo-used-v3";

export function loadDemoUsed() {
  try {
    const raw = localStorage.getItem(DEMO_USED_KEY);
    if (raw == null) return 0;
    const value = Number(raw);
    if (Number.isNaN(value)) return 0;
    return Math.max(0, Math.min(DEMO_MAX_CHANGES, Math.round(value)));
  } catch {
    return 0;
  }
}

export function saveDemoUsed(value: number) {
  localStorage.setItem(DEMO_USED_KEY, String(Math.max(0, Math.min(DEMO_MAX_CHANGES, value))));
}
