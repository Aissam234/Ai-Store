"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/locale-provider";
import { store } from "@/config/store";
import { Icon } from "./icon";

const finishes = [
  ["ruby", "Ruby red"],
  ["silver", "Polished silver"],
  ["carbon", "Black carbon"],
] as const;

function ramp(value: number, from: number, to: number) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

// Move onto the right iris before opening the aperture onto the actual catalog.
function useCamera() {
  const track = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = track.current!;
    const frame = root.querySelector<HTMLElement>(".cinema-frame")!;
    const portrait = root.querySelector<HTMLElement>(".panther")!;
    const controls = root.querySelector<HTMLElement>(".cinema-controls")!;
    const canvas = root.querySelector("canvas")!;
    let stage: Awaited<ReturnType<typeof import("./serpent-stage").createSerpent>> | undefined;
    let attempted = false;
    let lost = false;
    let start = 0;
    let stopped = false;
    let previous = 0;
    const motion = matchMedia("(prefers-reduced-motion: no-preference)");
    let raf = 0;
    let last = -1;
    let travel = 0;
    let slowFrames = 0;
    // The scroll track is identical for the pre-rendered and live versions.
    async function prepare() {
      if (attempted || stopped || !travel) return;
      attempted = true;
      try {
        const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
        if (!context) return;
        const { createSerpent } = await import("./serpent-stage");
        if (stopped) return;
        const model = await createSerpent(canvas, context);
        if (stopped || lost || context.isContextLost()) return model.dispose();
        stage = model;
        stage.render(Math.max(.22, last), performance.now() / 1000, 0, root.dataset.finish!);
        root.dataset.renderer = "live";
        schedule();
      } catch {
        fallback();
      }
    }
    function fallback() {
      lost = true;
      delete root.dataset.renderer;
      stage?.dispose();
      stage = undefined;
      schedule();
    }
    function draw(now: number) {
      raf = 0;
      if (document.hidden) return;
      const top = start - window.scrollY;
      const target = travel ? Math.min(1, Math.max(0, -top / travel)) : 0;
      const elapsed = now - previous;
      const dt = Math.min(.05, elapsed / 1000);
      previous = now;
      // Soften the steps of a mouse wheel, but never delay anchor jumps or the catalog.
      let position = target;
      const gap = target - last;
      if (travel && target > .02 && target < .96 && Math.abs(gap) < .14 && Math.abs(gap) > .0002) {
        position -= gap * Math.exp(-dt * 17);
        schedule();
      }
      const progress = Math.min(1, position * 2.65);
      if (stage && position > .21 && position < .985) {
        // Ignore single long frames and tab switches. On sustained GPU stalls,
        // hand scrolling back to the composited renders at this same position.
        slowFrames = elapsed > 56 && elapsed < 500 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
        if (slowFrames >= 18) fallback();
        try {
          stage?.render(position, now / 1000, dt, root.dataset.finish!);
          schedule();
        } catch {
          fallback();
        }
      }
      if (!travel) root.dataset.phase = top <= -frame.offsetHeight * .6 ? "static" : "start";
      if (position === last) return;
      last = position;
      const pan = ramp(progress, 0, .46);
      const zoom = ramp(progress, 0, .74);
      const lens = ramp(progress, .37, .82);
      const opening = ramp(position, .825, .985);
      const reveal = ramp(position, .21, .35);
      frame.toggleAttribute("data-opening", opening > 0);
      frame.toggleAttribute("data-lens", progress > .36 && reveal < 1);
      frame.toggleAttribute("data-closeup", progress >= .68);
      const vars = frame.style;
      vars.setProperty("--curl", String(ramp(position, .5, .72)));
      vars.setProperty("--spin", (position - .45) * 110 + "deg");
      vars.setProperty("--lift", String(1 + (1 - reveal) * .65 + opening * 2));
      vars.setProperty("--zoom", String(Math.pow(7, zoom)));
      vars.setProperty("--pan", String(pan));
      vars.setProperty("--recede", String(1 - ramp(progress, .015, .21)));
      vars.setProperty("--focus", String(1 - ramp(progress, .43, .68)));
      vars.setProperty("--iris-opacity", String(ramp(progress, .36, .53) * (1 - reveal)));
      vars.setProperty("--iris-size", String(.08 + lens * 1.04 + opening * 1.8));
      vars.setProperty("--iris-turn", (lens * 100 + opening * 45) + "deg");
      vars.setProperty("--sculpture", String(reveal * (1 - ramp(position, .935, .985))));
      vars.setProperty("--hint", String(ramp(position, .32, .4) * (1 - ramp(position, .76, .83))));
      vars.setProperty("--seal", String(ramp(position, .645, .755) * (1 - ramp(position, .805, .848))));
      vars.setProperty("--radius", opening * 81 + "vmax");
      if (travel) root.dataset.phase = position >= .995 ? "catalog" : progress > .19 ? "zoom" : "start";
      controls.inert = progress > .19;
    }
    function schedule() {
      if (!raf && !stopped) raf = requestAnimationFrame(draw);
    }
    function measure() {
      start = window.scrollY + root.getBoundingClientRect().top;
      const oldTravel = travel;
      travel = motion.matches ? Math.max(0, root.offsetHeight - frame.offsetHeight) : 0;
      // Preserve the current shot across orientation changes without moving a reader in the catalog.
      if (oldTravel && travel && Math.abs(travel - oldTravel) > oldTravel * .15 && last > .02 && last < .985) {
        window.scrollTo({ top: start + travel * last, behavior: "instant" });
      }
      stage?.resize();
      if (travel && !stage) void prepare();
      // Layout coordinates stay stable as the camera scales the image.
      frame.style.setProperty("--eye-x", portrait.offsetWidth * .166 + "px");
      frame.style.setProperty("--eye-y", portrait.offsetTop + portrait.offsetWidth * .352 - frame.offsetHeight / 2 + "px");
      last = -1;
      schedule();
    }
    function light(event: PointerEvent) {
      if (!motion.matches || event.pointerType !== "mouse" || last > .04) return;
      frame.style.setProperty("--look-x", String(event.clientX / innerWidth * 2 - 1));
      frame.style.setProperty("--look-y", String(event.clientY / innerHeight * 2 - 1));
      frame.style.setProperty("--light-x", event.clientX / innerWidth * 100 + "%");
      frame.style.setProperty("--light-y", event.clientY / innerHeight * 100 + "%");
    }
    function center() {
      for (const key of ["--look-x", "--look-y", "--light-x", "--light-y"]) frame.style.removeProperty(key);
    }
    function revealFocusedContent(event: FocusEvent) {
      if (travel && last < 1 && event.target instanceof Element &&
          event.target.closest("main") && !root.contains(event.target)) {
        window.scrollBy({ top: root.getBoundingClientRect().top + travel, behavior: "instant" });
      }
    }
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(root);
    canvas.addEventListener("webglcontextlost", fallback);
    document.addEventListener("visibilitychange", schedule);
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    motion.addEventListener("change", measure);
    frame.addEventListener("pointermove", light);
    frame.addEventListener("pointerleave", center);
    document.addEventListener("focusin", revealFocusedContent);
    return () => {
      stopped = true;
      canvas.removeEventListener("webglcontextlost", fallback);
      document.removeEventListener("visibilitychange", schedule);
      stage?.dispose();
      delete root.dataset.renderer;
      delete root.dataset.phase;
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      motion.removeEventListener("change", measure);
      frame.removeEventListener("pointermove", light);
      frame.removeEventListener("pointerleave", center);
      document.removeEventListener("focusin", revealFocusedContent);
      cancelAnimationFrame(raf);
    };
  }, []);
  return track;
}

export function BrandShowcase() {
  const { t } = useLocale();
  const [finish, setFinish] = useState("ruby");
  const track = useCamera();
  return (
    <section ref={track} className="cinema" data-finish={finish} aria-labelledby="store-headline">
      <div className="cinema-frame">
        <div className="cinema-world" aria-hidden="true">
          <div className="cinema-haze" />
          <svg className="cinema-type" viewBox="0 0 916 120" focusable="false">
            <defs>
              <linearGradient id="wordmark-metal" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="var(--metal-top)" />
                <stop offset=".53" stopColor="var(--metal-face)" />
                <stop offset="1" stopColor="var(--metal-edge)" />
              </linearGradient>
              <linearGradient id="wordmark-ruby" x1="0" x2=".25" y1="0" y2="1">
                <stop stopColor="#ff4c5d" />
                <stop offset=".6" stopColor="#de082f" />
                <stop offset="1" stopColor="#a4001f" />
              </linearGradient>
            </defs>
            <g fill="url(#wordmark-ruby)" fillRule="evenodd">
              <path d="M0 118 59 2H94L153 118H122L111 95H42L31 118ZM53 73H100L76.5 24Z"/>
              <path d="M164 2H192V118H164Z"/>
            </g>
            <g fill="url(#wordmark-metal)" fillRule="evenodd">
              <path d="M365 2V25H283Q272 25 272 35T283 46L337 50Q371 52 371 84Q371 118 334 118H247V95H332Q344 95 344 85T332 74L278 70Q245 68 245 36Q245 2 282 2Z"/>
              <path d="M382 2H504V26H457V118H429V26H382Z"/>
              <path d="M560 0H605Q650 0 650 45V75Q650 120 605 120H560Q515 120 515 75V45Q515 0 560 0ZM565 24Q543 24 543 46V74Q543 96 565 96H600Q622 96 622 74V46Q622 24 600 24Z"/>
              <path d="M668 118V2H753Q792 2 792 41Q792 71 765 78L797 118H762L735 82H696V118ZM696 26V59H747Q764 59 764 42Q764 26 747 26Z"/>
              <path d="M810 2H916V25H838V48H909V71H838V95H916V118H810Z"/>
            </g>
          </svg>
          <div className="lens-orbits"><i /><i /></div>
          <div className="panther">
            <Image src="/panther.webp" width={1254} height={1254} alt="" priority unoptimized />
            <span className="panther-eye" />
            <span className="panther-eye right" />
          </div>
          <div className="cinema-vignette" />
          <div className="cinema-dust" />
        </div>
        <div className="iris" aria-hidden="true"><div /></div>
        <div className="sculpture" aria-hidden="true">
          <div className="sculpture-seal" />
          <div className="sculpture-frames" />
          <canvas />
          <span>{t("Drag to rotate")}</span>
        </div>
        <div className="cinema-controls">
          <div className="cinema-copy">
            <h1 id="store-headline">{t("Premium tools.")}<br/>{t("Bigger possibilities.")}</h1>
            <div className="cinema-links">
              <Link href="/products">{t("Explore products")} <Icon name="arrow"/></Link>
              <a href={"https://wa.me/" + store.whatsappNumber} target="_blank" rel="noopener noreferrer">{t("WhatsApp")} <Icon name="arrow"/></a>
            </div>
          </div>
          <div className="finishes" role="group" aria-label={t("Choose lighting")} dir="ltr">
            {finishes.map(([id, label]) => (
              <button key={id} type="button" data-finish={id} aria-label={t(label)}
                title={t(label)} aria-pressed={finish === id} onClick={() => setFinish(id)}>
                <span />
              </button>
            ))}
          </div>
          <a className="cinema-enter" href="#collection">
            <span aria-hidden="true" />{t("Scroll to explore")}
          </a>
        </div>
      </div>
    </section>
  );
}
