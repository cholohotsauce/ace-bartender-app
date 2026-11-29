"use client";

import { useEffect, useRef, useState } from "react";
import { colorOf, displayAmount, type Spec } from "@/lib/spec";
import { useWakeLock } from "../hooks";
import { Glass } from "./Glass";
import { Icon } from "./Icon";

const SWIPE_STEP = 70; // px sideways to go to the next drink
const SWIPE_CLOSE = 110; // px down to close

function haptic() {
  // Android only; iOS browsers don't expose vibration.
  if ("vibrate" in navigator) navigator.vibrate(8);
}

export function DrinkSheet({
  spec: s,
  prev,
  next,
  favorite,
  onFavorite,
  onStep,
  onClose,
}: {
  spec: Spec;
  prev: string | null;
  next: string | null;
  favorite: boolean;
  onFavorite: () => void;
  onStep: (delta: number) => void;
  onClose: () => void;
}) {
  const sheetRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [dir, setDir] = useState<"next" | "prev" | "open">("open");
  const drag = useRef<{ x: number; y: number; axis: "x" | "y" | null; dx: number; dy: number } | null>(null);

  useWakeLock(true);

  // Keyboard: arrows step, Escape closes. Focus starts on the sheet for screen readers.
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && next) step(1);
      if (e.key === "ArrowLeft" && prev) step(-1);
    };
    window.addEventListener("keydown", onKey);
    const html = document.documentElement;
    html.classList.add("sheet-open");
    return () => {
      window.removeEventListener("keydown", onKey);
      html.classList.remove("sheet-open");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next, prev, onClose]);

  // A new drink starts at the top.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [s.name]);

  function step(delta: number) {
    setDir(delta > 0 ? "next" : "prev");
    haptic();
    onStep(delta);
  }

  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0];
    drag.current = { x: t.clientX, y: t.clientY, axis: null, dx: 0, dy: 0 };
  }

  function onTouchMove(e: React.TouchEvent) {
    const d = drag.current;
    const sheet = sheetRef.current;
    if (!d || !sheet) return;
    const t = e.touches[0];
    d.dx = t.clientX - d.x;
    d.dy = t.clientY - d.y;
    if (!d.axis && Math.hypot(d.dx, d.dy) > 10) {
      const atTop = (scrollRef.current?.scrollTop ?? 0) <= 0;
      d.axis = Math.abs(d.dx) > Math.abs(d.dy) ? "x" : d.dy > 0 && atTop ? "y" : null;
      if (!d.axis) drag.current = null; // normal scrolling
    }
    if (d.axis === "y") {
      sheet.style.transition = "none";
      sheet.style.transform = `translateY(${Math.max(0, d.dy)}px)`;
    } else if (d.axis === "x") {
      const edge = (d.dx > 0 && !prev) || (d.dx < 0 && !next);
      sheet.style.setProperty("--swipe", `${edge ? d.dx / 4 : d.dx / 1.5}px`);
    }
  }

  function onTouchEnd() {
    const d = drag.current;
    const sheet = sheetRef.current;
    drag.current = null;
    if (!d || !sheet) return;
    sheet.style.transition = "";
    sheet.style.removeProperty("--swipe");
    if (d.axis === "y") {
      if (d.dy > SWIPE_CLOSE) {
        sheet.style.transform = "translateY(100%)";
        setTimeout(onClose, 200);
      } else {
        sheet.style.transform = "";
      }
    } else if (d.axis === "x") {
      if (d.dx < -SWIPE_STEP && next) step(1);
      else if (d.dx > SWIPE_STEP && prev) step(-1);
    }
  }

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <section
        ref={sheetRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={s.name}
        style={{ "--tint": s.tint } as React.CSSProperties}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        <div className="sheet-top">
          <button ref={closeRef} type="button" className="circle-btn" aria-label="Close" onClick={onClose}>
            <Icon name="chevronDown" />
          </button>
          <span className="grabber" aria-hidden="true" />
          <button
            type="button"
            className={`circle-btn${favorite ? " is-fav" : ""}`}
            aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
            aria-pressed={favorite}
            onClick={() => {
              haptic();
              onFavorite();
            }}
          >
            <Icon name={favorite ? "starFill" : "star"} />
          </button>
        </div>

        <div className="sheet-scroll" ref={scrollRef}>
          <article key={s.name} className="sheet-body" data-dir={dir}>
            <header className="drink-head">
              <h1 className="drink-name">{s.name}</h1>
              <Glass kind={s.glass} bands={s.bands} className="hero-glass" />
            </header>
            <div className="facts">
              <span className="fact accent">
                <Icon name={s.method === "Shake" ? "shake" : s.method === "Stir" ? "stir" : "build"} />
                {s.method}
              </span>
              {s.glassLabel && (
                <span className="fact">
                  <Icon name="glass" />
                  {s.glassLabel}
                </span>
              )}
              {s.garnish && (
                <span className="fact">
                  <Icon name="leaf" />
                  {s.garnish}
                </span>
              )}
            </div>

            <h2 className="section-label">Ingredients</h2>
            <ul className="spec spec-large">
              {s.ingredients.map((i, n) => (
                <li key={n}>
                  <span className="amt">{displayAmount(i.amount)}</span>
                  <span className="ing">
                    <i className="dot" style={i.oz ? { background: colorOf(i.name) } : { visibility: "hidden" }} />
                    {i.name}
                  </span>
                </li>
              ))}
            </ul>

            <h2 className="section-label">Method</h2>
            <ol className="steps">
              {s.steps.map((t, n) => (
                <li key={n}>{t}</li>
              ))}
            </ol>
          </article>
        </div>

        <nav className="sheet-nav" aria-label="Other drinks">
          <button type="button" className="nav-btn" disabled={!prev} onClick={() => step(-1)}>
            <Icon name="chevronLeft" />
            <span>
              <small>Previous</small>
              {prev ?? "Start of list"}
            </span>
          </button>
          <button type="button" className="nav-btn end" disabled={!next} onClick={() => step(1)}>
            <span>
              <small>Next</small>
              {next ?? "End of list"}
            </span>
            <Icon name="chevron" />
          </button>
        </nav>
      </section>
    </>
  );
}
