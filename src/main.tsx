import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BudgetProvider } from "./store";
import { App } from "./App";
import { DEMO_BUILD_ID } from "./demo";
import "./styles.css";

document.documentElement.dataset.demoBuild = DEMO_BUILD_ID;
console.info("[adhd-budget-planner-demo]", DEMO_BUILD_ID);

if ("serviceWorker" in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    window.location.reload();
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then((registration) => registration.update().catch(() => {}))
      .catch(() => {
        /* offline support optional if registration fails */
      });
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BudgetProvider>
      <App />
    </BudgetProvider>
  </StrictMode>,
);
