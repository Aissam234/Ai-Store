"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { useLocale } from "@/components/locale-provider";

type Props = { name: string; scene: string; tone: string; edge: string; children: ReactNode };

export function ExhibitControl({ name, scene, tone, edge, children }: Props) {
  const { t } = useLocale();
  const [expanded, setExpanded] = useState(false);
  return <button type="button" className="exhibit" data-scene={scene} aria-pressed={expanded}
    aria-label={t("Enlarge product image for {name}", { name })}
    style={{ "--tone": tone, "--edge": edge } as CSSProperties}
    onClick={event => {
      event.currentTarget.focus({ preventScroll: true });
      setExpanded(current => !current);
    }}
    onKeyDown={event => { if (event.key === "Escape") setExpanded(false); }}>
    {children}
    <span className="exhibit-toggle" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d={expanded ? "M14 4v6h6m-6 0 6-6M4 14h6v6m0-6-6 6" : "M14 4h6v6m0-6-6 6m-4 10H4v-6m0 6 6-6"}/>
      </svg>
    </span>
  </button>;
}
