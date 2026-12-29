"use client";
import { useLocale } from "@/components/locale-provider";
import type { MouseEvent } from "react";
import { useLightTheme } from "@/components/use-light-theme";

const key = "ai-store-theme";
let pending: { transition: ViewTransition; light: boolean } | undefined;

function toggle(event: MouseEvent<HTMLButtonElement>) {
  const root = document.documentElement;
  const light = !(pending?.light ?? (root.dataset.storeTheme === "light"));
  const apply = () => {
    const next = light ? "light" : "dark";
    root.dataset.storeTheme = next;
    try { localStorage.setItem(key, next); } catch { /* Theme still works without storage. */ }
    window.dispatchEvent(new Event("store-theme"));
  };

  // A second tap can arrive before the browser has even taken the old snapshot.
  if (pending) {
    pending.transition.skipTransition();
    pending = undefined;
    apply();
    return;
  }
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    apply();
    return;
  }

  const rect = event.currentTarget.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const radius = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))) + 2;
  root.style.setProperty("--reveal-x", x + "px");
  root.style.setProperty("--reveal-y", y + "px");
  root.style.setProperty("--reveal-radius", radius + "px");
  root.style.setProperty("--reveal-scale", String(radius / 200));
  root.dataset.themeReveal = "";

  const transition = document.startViewTransition(() => {
    if (pending?.transition === transition) apply();
  });
  pending = { transition, light };
  const skip = () => transition.skipTransition();
  window.addEventListener("scroll", skip, { passive: true });
  window.addEventListener("resize", skip);
  // Skipped captures still run the update callback and settle finished.
  void transition.ready.catch(() => {});
  void transition.finished.finally(() => {
    window.removeEventListener("scroll", skip);
    window.removeEventListener("resize", skip);
    if (pending && pending.transition !== transition) return;
    pending = undefined;
    delete root.dataset.themeReveal;
    for (const name of ["--reveal-x", "--reveal-y", "--reveal-radius", "--reveal-scale"]) root.style.removeProperty(name);
  });
}

export function ThemeToggle() {
  const { t } = useLocale();
  const light = useLightTheme();
  return <button type="button" className="theme-toggle" onClick={toggle} aria-label={t(light ? "Switch to dark mode" : "Switch to light mode")} aria-pressed={light}>
    <span className="theme-rim" aria-hidden="true"/>
    <svg viewBox="0 0 24 24" aria-hidden="true" className="theme-sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>
    <svg viewBox="0 0 24 24" aria-hidden="true" className="theme-moon"><path d="M20 15.5A9 9 0 0 1 8.5 4 9 9 0 1 0 20 15.5Z"/></svg>
  </button>;
}
