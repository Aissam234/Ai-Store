"use client";

import { useEffect, useLayoutEffect, useRef, type PointerEvent, type RefObject, type ReactNode } from "react";

// Pass only geometry across a client navigation. Never delay the link or retain DOM nodes.
let origin: { slug: string; rect: DOMRect; at: number } | undefined;

export function rememberSelection(slug: string, link: HTMLElement | null) {
  if (!link || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const rect = link.getBoundingClientRect();
  origin = { slug, rect, at: performance.now() };
}

function useProductEntrance(stage: RefObject<HTMLDivElement | null>, slug?: string) {
  useLayoutEffect(() => {
    const element = stage.current;
    if (!element || !slug || !origin || origin.slug !== slug) return;
    const { rect, at } = origin;
    if (performance.now() - at > 3500 || rect.bottom < 0 || rect.top > innerHeight ||
        !rect.width || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Wait for the router's scroll restoration before measuring the destination.
    let flight: Animation | undefined;
    const frame = requestAnimationFrame(() => {
      origin = undefined;
      const box = element.getBoundingClientRect();
      if (!box.width || box.bottom < 0 || box.top > innerHeight) return;
      const x = rect.left + rect.width / 2 - box.left - box.width / 2;
      const y = rect.top + rect.height / 2 - box.top - box.height / 2;
      const scale = Math.max(.28, Math.min(.9, rect.width / box.width, rect.height / box.height));
      const tilt = x > 0 ? -22 : 22;
      flight = element.animate([
        { transform: `translate3d(${x}px,${y}px,0) scale(${scale}) perspective(1100px) rotateY(${tilt}deg)`, opacity: .52 },
        { transform: "translate3d(0,0,0) scale(1) perspective(1100px) rotateY(0deg)", opacity: 1 },
      ], { duration: 780, easing: "cubic-bezier(.18,.84,.23,1)" });
    });
    return () => {
      cancelAnimationFrame(frame);
      flight?.cancel();
    };
  }, [slug, stage]);
}

export function DepthStage({ children, card = false, showcase }: { children: ReactNode; card?: boolean; showcase?: string }) {
  const stage = useRef<HTMLDivElement>(null);
  useProductEntrance(stage, showcase);
  const frame = useRef<number>(0);
  const enabled = useRef(false);

  function reset() {
    cancelAnimationFrame(frame.current);
    const element = stage.current;
    if (!element) return;
    element.removeAttribute("data-tracking");
    element.style.removeProperty("--depth-x");
    element.style.removeProperty("--depth-y");
    element.style.removeProperty("--light-x");
    element.style.removeProperty("--light-y");
  }

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const preference = window.matchMedia(showcase
      ? "(prefers-reduced-motion: no-preference)"
      : "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    const update = () => { enabled.current = preference.matches && !element.closest(".cart-item"); reset(); };
    update();
    preference.addEventListener("change", update);
    let inView = false;
    const updateVisibility = () => {
      element.dataset.visible = String(inView && !document.hidden);
      if (document.hidden) reset();
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      updateVisibility();
      if (!entry.isIntersecting) reset();
    }, { threshold: 0.1 });
    observer.observe(element);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      preference.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", updateVisibility);
      observer.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, [showcase]);

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!enabled.current || !event.isPrimary || (event.pointerType === "touch" && !showcase) || stage.current?.dataset.visible !== "true") return;
    const element = event.currentTarget;
    const bounds = element.getBoundingClientRect();
    const horizontal = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
    const vertical = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      element.dataset.tracking = "true";
      element.style.setProperty("--depth-x", `${-vertical * (card ? 2.2 : 2.6)}deg`);
      element.style.setProperty("--depth-y", `${horizontal * (card ? 2.8 : 3.2)}deg`);
      element.style.setProperty("--light-x", `${horizontal * 12}%`);
      element.style.setProperty("--light-y", `${vertical * 9}%`);
    });
  }

  return <div ref={stage} className={card ? "depth-stage card-depth" : "depth-stage"} onPointerMove={move} onPointerUp={showcase ? reset : undefined} onPointerLeave={reset} onPointerCancel={reset}>
    <div className="depth-float"><div className="depth-object"><span className="depth-edge" aria-hidden="true"/>{children}</div></div>
  </div>;
}

