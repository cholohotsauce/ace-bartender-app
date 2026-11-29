"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import type { Cocktail } from "@/lib/cocktails";
import { fromCocktail, normalizeFields, toCocktail } from "@/lib/drink-form";
import { colorOf, displayAmount, specOf } from "@/lib/spec";
import { Glass } from "../components/Glass";
import { Icon } from "../components/Icon";
import { saveDrinkAction, type SaveState } from "./actions";

type Raw = { name: string; ingredients: string; instructions: string; glassware: string; garnish: string };

const GLASSES = ["Rocks Glass", "Coupe", "Highball", "Collins", "Nick & Nora", "Flute", "Wine Glass", "Martini Glass"];

function toRaw(drink: Cocktail | null): Raw {
  const f = drink ? fromCocktail(drink) : null;
  return {
    name: f?.name ?? "",
    ingredients: f?.ingredients.join("\n") ?? "",
    instructions: f?.instructions ?? "",
    glassware: f?.glassware ?? "",
    garnish: f?.garnish ?? "",
  };
}

export function DrinkEditor({ drink, id, version }: { drink: Cocktail | null; id?: string; version?: number }) {
  const [raw, setRaw] = useState<Raw>(() => toRaw(drink));
  const [savedRaw, setSavedRaw] = useState<Raw>(raw);
  const [state, action, pending] = useActionState<SaveState, FormData>(saveDrinkAction, {});

  // After a save, restore or someone else's change, the page sends the drink as the database now has it.
  // Adopt it as the new starting point (this is React's "adjust state when a prop changes" pattern).
  const incoming = JSON.stringify(drink);
  const [basis, setBasis] = useState(incoming);
  if (incoming !== basis) {
    const next = toRaw(drink);
    setBasis(incoming);
    setRaw(next);
    setSavedRaw(next);
  }
  const dirty = JSON.stringify(raw) !== JSON.stringify(savedRaw);

  const preview = useMemo(() => {
    const f = normalizeFields(raw);
    return f.name || f.ingredients.length ? specOf(toCocktail({ ...f, name: f.name || "New drink" })) : null;
  }, [raw]);

  const field = (key: keyof Raw) => ({
    name: key,
    value: raw[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setRaw((r) => ({ ...r, [key]: e.target.value })),
    "aria-invalid": Boolean(state.errors?.[key]) || undefined,
    "aria-describedby": state.errors?.[key] ? `${key}-error` : undefined,
  });
  const error = (key: keyof Raw) =>
    state.errors?.[key] && (
      <p id={`${key}-error`} className="ed-error">
        {state.errors[key]}
      </p>
    );

  return (
    <div className="ed-split">
      <form action={action} className="ed-form" noValidate>
        {id && <input type="hidden" name="id" value={id} />}
        {version !== undefined && <input type="hidden" name="version" value={version} />}

        <label className="ed-field">
          <span>Name</span>
          <input className="ed-input" autoComplete="off" autoCapitalize="words" {...field("name")} />
          {error("name")}
        </label>

        <label className="ed-field">
          <span>
            Ingredients <small>one per line, amount first</small>
          </span>
          <textarea className="ed-input mono" rows={6} placeholder={"1.5 oz Gin\n.75 oz Lemon Juice\n.5 oz Simple Syrup"} {...field("ingredients")} />
          {error("ingredients")}
        </label>

        <label className="ed-field">
          <span>
            Method <small>one sentence per step</small>
          </span>
          <textarea className="ed-input" rows={3} placeholder="Shake with ice. Double strain into a chilled coupe." {...field("instructions")} />
          {error("instructions")}
        </label>

        <div className="ed-row2">
          <label className="ed-field">
            <span>Glass</span>
            <input className="ed-input" list="glasses" autoComplete="off" {...field("glassware")} />
            <datalist id="glasses">
              {GLASSES.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
            {error("glassware")}
          </label>
          <label className="ed-field">
            <span>Garnish</span>
            <input className="ed-input" autoComplete="off" {...field("garnish")} />
            {error("garnish")}
          </label>
        </div>

        {state.message && (
          <p className="ed-error banner" role="alert">
            {state.message}
          </p>
        )}

        <div className="ed-actions">
          <button type="submit" className="ed-btn primary" disabled={pending || (Boolean(id) && !dirty)}>
            {pending ? "Saving…" : id ? "Save changes" : "Add to the menu"}
          </button>
          <span className="ed-status" aria-live="polite">
            {pending ? "" : dirty ? "Unsaved changes" : state.savedAt ? "Saved. The app has the new version." : ""}
          </span>
        </div>
      </form>

      <aside className="ed-preview" aria-label="Preview" style={preview ? ({ "--tint": preview.tint } as React.CSSProperties) : undefined}>
        <p className="section-label">How it will look</p>
        {preview ? (
          <div className="ed-card ed-preview-card">
            <header className="drink-head">
              <h2 className="drink-name">{preview.name}</h2>
              <Glass kind={preview.glass} bands={preview.bands} className="hero-glass" />
            </header>
            <div className="facts">
              <span className="fact accent">
                <Icon name={preview.method === "Shake" ? "shake" : preview.method === "Stir" ? "stir" : "build"} />
                {preview.method}
              </span>
              {preview.glassLabel && (
                <span className="fact">
                  <Icon name="glass" />
                  {preview.glassLabel}
                </span>
              )}
              {preview.garnish && (
                <span className="fact">
                  <Icon name="leaf" />
                  {preview.garnish}
                </span>
              )}
            </div>
            <ul className="spec spec-large">
              {preview.ingredients.map((i, n) => (
                <li key={n}>
                  <span className="amt">{displayAmount(i.amount)}</span>
                  <span className="ing">
                    <i className="dot" style={i.oz ? { background: colorOf(i.name) } : { visibility: "hidden" }} />
                    {i.name}
                  </span>
                </li>
              ))}
            </ul>
            {preview.steps.length > 0 && (
              <ol className="steps ed-steps">
                {preview.steps.map((t, n) => (
                  <li key={n}>{t}</li>
                ))}
              </ol>
            )}
          </div>
        ) : (
          <p className="ed-muted">Start typing and the drink card shows up here, the way staff will see it.</p>
        )}
        {!id && (
          <Link href="/edit" className="ed-link">
            Cancel
          </Link>
        )}
      </aside>
    </div>
  );
}
