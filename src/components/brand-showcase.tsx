"use client";

import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/locale-provider";
import { store } from "@/config/store";
import { Icon } from "./icon";

const finishes = [
  ["ruby", "Ruby red"],
  ["silver", "Polished silver"],
  ["carbon", "Black carbon"],
] as const;

// Fixed seeds keep the first frame identical on the server and the client.
// Each ember carries a small spray of fragments painted once in CSS.
const emberTrails = Array.from({ length: 38 }, (_, i) => {
  const side = i % 2 ? 1 : -1;
  const offset = (i * 37 % 97) / 97;
  return (
    <i key={i} style={{
      "--direction": side,
      "--offset": offset.toFixed(3),
      bottom: (i * 13 % 35) + "%",
      animationDuration: (3.6 + (i * 17 % 29) / 8) + "s",
      animationDelay: -(i * 23 % 77) / 9 + "s",
      "--wind": (14 + i * 19 % 85) + "px",
      "--angle": side * (9 + i * 7 % 26) + "deg",
    } as CSSProperties} />
  );
});

// The rails share one mirrored profile. Keep the artwork static and move the
// whole layer with the camera instead of redrawing paths on each pointer move.
function FinishArtwork({ finish }: { finish: typeof finishes[number][0] }) {
  if (finish === "ruby") return null;
  return (
    <div className="finish-art" key={finish}>
      <div className="finish-motion">
        <svg viewBox="0 0 1200 400" preserveAspectRatio="none" focusable="false">
          <defs>
            <linearGradient id="polished-edge" x2="1" y2=".15">
              <stop stopColor="#384353" />
              <stop offset=".08" stopColor="#faffff" />
              <stop offset=".2" stopColor="#6e7682" />
              <stop offset=".33" stopColor="#12161e" />
              <stop offset=".43" stopColor="#d0d6df" />
              <stop offset=".54" stopColor="#fff" />
              <stop offset=".75" stopColor="#5e6573" />
              <stop offset="1" stopColor="#edf0f5" />
            </linearGradient>
            <linearGradient id="edge-light">
              <stop stopColor="#80001a" />
              <stop offset=".2" stopColor="#fa133c" />
              <stop offset=".32" stopColor="#fff1f2" />
              <stop offset=".38" stopColor="#ff2b4c" />
              <stop offset="1" stopColor="#970016" />
            </linearGradient>
            {finish === "silver" ? (
              <g id="finish-wing" fill="none">
                <path d="M468 377C243 352 16 223 20 136S285 57 488 156" stroke="var(--rail)" strokeWidth="1.2" />
                <path d="M478 140C219 35 17 66 47 157S302 338 482 343C225 314 79 216 74 150S294 56 478 140Z" fill="url(#polished-edge)" />
                <path d="M475 139C215 45 26 76 61 161S331 330 455 338" stroke="url(#edge-light)" strokeWidth="3" />
                <path d="M450 326C246 324 78 194 85 143S265 65 475 149" stroke="var(--rail)" />
                <path d="M493 116C301 166 117 255 105 303S280 361 459 298C288 344 110 352 120 303S324 157 493 116Z" fill="url(#polished-edge)" />
                <path d="M480 108C276 143 60 287 85 327S326 359 456 307" stroke="var(--rail)" strokeDasharray="2 7" strokeWidth="2" />
                <path d="M117 300Q146 240 391 150" stroke="url(#edge-light)" strokeWidth="2" />
              </g>
            ) : (
              <>
                <linearGradient id="carbon-fin" x2=".22" y2=".95">
                  <stop stopColor="var(--fin-top)" />
                  <stop offset=".18" stopColor="var(--fin-face)" />
                  <stop offset=".82" stopColor="var(--fin-base)" />
                  <stop offset="1" stopColor="#161720" />
                </linearGradient>
                <pattern id="carbon-weave" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
                  <path d="M0 0H4V4H0ZM4 4H8V8H4Z" fill="var(--ink)" opacity=".09" />
                </pattern>
                <g id="carbon-blade">
                  <defs><path id="blade-face" d="M7 28L456 191 429 272 112 152Q80 139 68 118Z" /></defs>
                  <use href="#blade-face" fill="url(#carbon-fin)" />
                  <use href="#blade-face" fill="url(#carbon-weave)" />
                  <path d="M7 28L456 191 445 217 72 69Z" fill="url(#polished-edge)" />
                  <path d="M31 47L435 207 434 230 95 88Z" fill="var(--fin-base)" />
                  <path d="M79 83L423 219 422 225 110 101Z" fill="url(#edge-light)" />
                  <path d="M70 119Q82 137 112 150L428 270" fill="none" stroke="url(#edge-light)" strokeWidth="2" />
                </g>
                <g id="finish-wing">
                  <use href="#carbon-blade" transform="translate(145 226) scale(.7 .66)" />
                  <use href="#carbon-blade" transform="translate(73 130) scale(.86 .81)" />
                  <use href="#carbon-blade" />
                </g>
              </>
            )}
          </defs>
          <use href="#finish-wing" />
          <use href="#finish-wing" transform="translate(1200 0) scale(-1 1)" />
        </svg>
        <div className="finish-lights"><i /><i /></div>
      </div>
    </div>
  );
}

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
    const sculpture = root.querySelector<HTMLElement>(".sculpture")!;
    const canvas = sculpture.querySelector("canvas")!;
    const iris = root.querySelector<HTMLElement>(".iris")!;
    let stage: Awaited<ReturnType<typeof import("./serpent-stage").createSerpent>> | undefined;
    let attempted = false;
    let lost = false;
    let start = 0;
    let stopped = false;
    let previous = 0;
    let settling = false;
    let frameHeight = 0;
    const motion = matchMedia("(prefers-reduced-motion: no-preference)");
    let raf = 0;
    let last = -1;
    let travel = 0;
    let slowFrames = 0, slowCameraFrames = 0;
    let trackHeight = 0;
    let lastScroll = -Infinity;

    // Keep just the newest pointer sample. The scroll camera and gaze share one frame loop.
    let pointer: { x: number; y: number } | undefined;
    let gazeX = 0, gazeY = 0, convergence = 0;
    let gazeTime = 0;
    let centerX = 0, eyeLine = 0, faceWidth = 0;
    const world = frame.querySelector<HTMLElement>(".cinema-world")!;
    function follow(event: PointerEvent) {
      if (!event.isPrimary || !motion.matches || last > .08) return;
      if (!gazeTime) gazeTime = performance.now();
      pointer = { x: event.clientX, y: event.clientY };
      schedule();
    }
    function center() {
      if (!pointer) return;
      if (!gazeTime) gazeTime = performance.now();
      pointer = undefined;
      schedule();
    }
    function releaseTouch(event: PointerEvent) {
      if (event.pointerType !== "mouse") center();
    }
    function look(position: number, now: number) {
      if (!motion.matches || position >= .08) pointer = undefined;
      if (!pointer && !gazeX && !gazeY && !convergence) { gazeTime = 0; return; }
      const dx = pointer ? pointer.x - centerX : 0;
      const dy = pointer ? pointer.y - eyeLine : 0;
      // A shared focal point and elliptical limit keep both pupils inside the lids.
      const distance = Math.hypot(dx, dy, faceWidth * .21) || 1;
      const x = dx / distance, y = dy / distance;
      const near = pointer ? .095 * (1 - x*x - y*y) : 0;
      if (gazeX === x && gazeY === y && convergence === near) { gazeTime = 0; return; }
      // Use real time between frames, including dropped frames, but exclude idle time.
      const dt = gazeTime ? Math.max(1 / 240, (now - gazeTime) / 1000) : 1 / 60;
      gazeTime = now;
      const ease = motion.matches ? 1 - Math.exp(-Math.min(dt, .045) * (pointer ? 25 : 12)) : 1;
      gazeX += (x - gazeX) * ease;
      gazeY += (y - gazeY) * ease;
      convergence += (near - convergence) * ease;
      if (Math.abs(x - gazeX) + Math.abs(y - gazeY) + Math.abs(near - convergence) > .001) {
        schedule();
      } else {
        gazeTime = 0;
        convergence = near;
        gazeX = x;
        gazeY = y;
      }
      world.style.setProperty("--look-x", String(gazeX));
      world.style.setProperty("--look-y", String(gazeY));
      // Converge slightly on a nearby pointer, relax to parallel at a distance.
      portrait.style.setProperty("--converge", String(convergence));
    }

    // Rasterize each ring once. SVG redraws during the fast scale/rotation were
    // stalling the transition, especially on high-density displays.
    function prepareLens() {
      const blades = new window.Image();
      blades.onload = () => {
        if (stopped) return;
        // The aperture fills the short side first. Avoid allocating oversized
        // transparent textures on high-DPI portrait screens.
        const shortSide = Math.min(frame.clientWidth, frame.clientHeight);
        const size = Math.min(1536, Math.ceil(shortSide * Math.max(1.6, Math.min(devicePixelRatio, 2.5))));
        for (const [index, layer] of iris.querySelectorAll("canvas").entries()) {
          const ctx = layer.getContext("2d");
          if (!ctx) return;
          layer.width = layer.height = index === 0 ? Math.round(size * .76) : size;
          ctx.drawImage(blades, 0, 0, layer.width, layer.height);
        }
        iris.dataset.ready = "";
      };
      blades.src = "/aperture.svg";
    }

    // Keep the pre-rendered loop moving if someone scrolls before Three is ready.
    async function waitForRest() {
      while (!stopped && performance.now() - lastScroll < 160) {
        await new Promise(resolve => setTimeout(resolve, 160));
      }
      return !stopped && !lost && !!travel;
    }

    // The scroll track is identical for the pre-rendered and live versions.
    async function prepare() {
      if (attempted || stopped || !travel) return;
      attempted = true;
      prepareLens();
      try {
        const { createSerpent } = await import("./serpent-stage");
        if (!await waitForRest()) { attempted = false; return; }
        const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
        if (!context) return;
        const model = await createSerpent(canvas, context, waitForRest);
        if (!model) { attempted = false; return; }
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
      last = -1;
      delete root.dataset.renderer;
      stage?.dispose();
      stage = undefined;
      schedule();
    }
    function draw(now: number) {
      raf = 0;
      if (document.hidden) return;
      const top = start - window.scrollY;
      root.toggleAttribute("data-offscreen", -top >= trackHeight);
      const target = travel ? Math.min(1, Math.max(0, -top / travel)) : 0;
      const elapsed = now - previous;
      const dt = Math.min(.05, elapsed / 1000);
      previous = now;
      // Soften the steps of a mouse wheel, but never delay anchor jumps or the catalog.
      let position = target;
      const gap = target - last;
      if (travel && last >= 0 && target < 1 && Math.abs(gap) < .35 && Math.abs(gap) > .0002) {
        // Keep up with touch scrolling on lower frame rates without counting idle time.
        const step = settling ? Math.min(elapsed / 1000, .1) : 1 / 60;
        position -= gap * Math.exp(-step * 15);
        schedule();
      }
      settling = position !== target;
      // Lower the cost of large filtered layers only after repeated stalls.
      // A single frame after an idle pointer or a background tab is not a stall.
      if ((pointer || position !== last) && !root.hasAttribute("data-simple-light")) {
        slowCameraFrames = elapsed > 55 && elapsed < 400 ? slowCameraFrames + 1 : Math.max(0, slowCameraFrames - 2);
        if (slowCameraFrames >= 5) root.dataset.simpleLight = "";
      }
      look(position, now);
      const progress = Math.min(1, position * 2.65);
      if (stage && position > .21 && position < .985) {
        // Ignore single long frames and tab switches. On sustained GPU stalls,
        // hand scrolling back to the composited renders at this same position.
        slowFrames = elapsed > 56 && elapsed < 500 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
        if (slowFrames >= 10) fallback();
        try {
          stage?.render(position, now / 1000, dt, root.dataset.finish!);
          schedule();
        } catch {
          fallback();
        }
      }
      // Only cull the underlay while the opaque shot fills the entire viewport.
      // Restore it ahead of the aperture, including on large scroll jumps.
      root.toggleAttribute("data-covered", !!travel && top <= 0 && frameHeight >= window.innerHeight
        && Math.max(target, position) < .71);
      if (!travel) root.dataset.phase = top <= -frameHeight * .6 ? "static" : "start";
      if (position === last) return;
      last = position;
      const pan = ramp(progress, 0, .46);
      const zoom = ramp(progress, 0, .74);
      const lens = ramp(progress, .37, .82);
      const opening = ramp(position, .825, .985);
      const reveal = ramp(position, .21, .35);
      frame.toggleAttribute("data-opening", opening > 0);
      sculpture.toggleAttribute("data-interactive", position > .3 && position < .825);
      // Opacity alone can leave large, fully transparent layers composited in WebKit.
      // Keep a little overlap so each layer is ready before its fade begins.
      world.style.visibility = progress > .74 ? "hidden" : "";
      iris.style.visibility = progress < .28 || position > .38 ? "hidden" : "";
      sculpture.style.visibility = position < .18 || position >= .995 ? "hidden" : "";
      const vars = frame.style;
      if (!stage) {
        sculpture.style.setProperty("--curl", String(ramp(position, .5, .72)));
        sculpture.style.setProperty("--spin", (position - .45) * 110 + "deg");
        sculpture.style.setProperty("--lift", String(1 + (1 - reveal) * .65 + opening * 2));
      }
      portrait.style.setProperty("--zoom", String(Math.pow(7, zoom)));
      vars.setProperty("--pan", String(pan));
      vars.setProperty("--recede", String(1 - ramp(progress, .015, .21)));
      world.style.setProperty("--focus", String(1 - ramp(progress, .43, .68)));
      iris.style.setProperty("--iris-opacity", String(ramp(progress, .36, .53) * (1 - reveal)));
      iris.style.setProperty("--iris-size", String(.08 + lens * 1.04));
      iris.style.setProperty("--iris-turn", (lens * 100) + "deg");
      sculpture.style.setProperty("--sculpture", String(reveal * (1 - ramp(position, .935, .985))));
      sculpture.style.setProperty("--hint", String(ramp(position, .32, .4) * (1 - ramp(position, .76, .83))));
      sculpture.style.setProperty("--seal", String(ramp(position, .645, .755) * (1 - ramp(position, .805, .848))));
      vars.setProperty("--radius", opening * 81 + "vmax");
      const phase = position >= .995 ? "catalog" : progress > .19 ? "zoom" : "start";
      if (travel && root.dataset.phase !== phase) root.dataset.phase = phase;
      if (controls.inert !== (progress > .19)) controls.inert = progress > .19;
    }
    function schedule() {
      if (!raf && !stopped) raf = requestAnimationFrame(draw);
    }
    function onScroll() {
      lastScroll = performance.now();
      schedule();
    }
    function measure() {
      start = window.scrollY + root.getBoundingClientRect().top;
      const oldTravel = travel;
      trackHeight = root.offsetHeight;
      frameHeight = frame.offsetHeight;
      travel = motion.matches ? Math.max(0, trackHeight - frameHeight) : 0;
      // Preserve the current shot across orientation changes without moving a reader in the catalog.
      if (oldTravel && travel && Math.abs(travel - oldTravel) > oldTravel * .15 && last > .02 && last < .985) {
        window.scrollTo({ top: start + travel * last, behavior: "instant" });
      }
      stage?.resize();
      if (travel && !stage) void prepare();
      // Layout coordinates stay stable as the camera scales the image.
      centerX = frame.clientWidth / 2;
      faceWidth = portrait.offsetWidth;
      const day = document.documentElement.dataset.storeTheme === "light";
      eyeLine = portrait.offsetTop + faceWidth * (day ? .345 : .352);
      frame.style.setProperty("--eye-x", faceWidth * (day ? .169 : .166) + "px");
      frame.style.setProperty("--eye-y", eyeLine - frame.offsetHeight / 2 + "px");
      last = -1;
      schedule();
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
    observer.observe(portrait);
    window.addEventListener("store-theme", measure);
    canvas.addEventListener("webglcontextlost", fallback);
    document.addEventListener("visibilitychange", schedule);
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    motion.addEventListener("change", measure);
    window.addEventListener("pointermove", follow, { passive: true });
    window.addEventListener("pointerdown", follow, { passive: true });
    window.addEventListener("pointerup", releaseTouch);
    window.addEventListener("pointercancel", center);
    window.addEventListener("blur", center);
    document.documentElement.addEventListener("pointerleave", center);
    document.addEventListener("focusin", revealFocusedContent);
    return () => {
      stopped = true;
      canvas.removeEventListener("webglcontextlost", fallback);
      document.removeEventListener("visibilitychange", schedule);
      stage?.dispose();
      delete root.dataset.renderer;
      delete root.dataset.phase;
      delete root.dataset.offscreen;
      delete root.dataset.covered;
      delete root.dataset.simpleLight;
      world.style.removeProperty("--look-x");
      world.style.removeProperty("--look-y");
      observer.disconnect();
      window.removeEventListener("store-theme", measure);
      portrait.style.removeProperty("--converge");
      window.removeEventListener("scroll", onScroll);
      motion.removeEventListener("change", measure);
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerdown", follow);
      window.removeEventListener("pointerup", releaseTouch);
      window.removeEventListener("pointercancel", center);
      window.removeEventListener("blur", center);
      document.documentElement.removeEventListener("pointerleave", center);
      document.removeEventListener("focusin", revealFocusedContent);
      cancelAnimationFrame(raf);
    };
  }, []);
  return track;
}

export function BrandShowcase() {
  const { t } = useLocale();
  const [finish, setFinish] = useState<(typeof finishes)[number][0]>("ruby");
  const track = useCamera();
  return (
    <section ref={track} className="cinema" data-finish={finish} aria-labelledby="store-headline">
      <div className="cinema-frame">
        <div className="cinema-world" aria-hidden="true">
          <div className="cinema-haze" />
          <div className="ember-field">{emberTrails}</div>
          <FinishArtwork finish={finish} />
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
          {finish === "ruby" && <div className="lens-orbits"><i /><i /></div>}
          <div className="panther">
            <div className="panther-face">
              <Image className="night-cat" src="/panther.webp" width={1254} height={1254} alt="" unoptimized loading="eager" />
              <Image className="day-cat" src="/lioness.webp" width={1254} height={1254} alt="" unoptimized loading="eager" />
              <span className="panther-eye" />
              <span className="panther-eye right" />
            </div>
          </div>
          <div className="cinema-vignette" />
        </div>
        <div className="iris" aria-hidden="true"><canvas /><canvas /></div>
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
