"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import type { Cocktail } from "@/lib/cocktails";
import { normalize, type Match } from "@/lib/search";
import { SPIRITS, displayAmount, type Spec, type Spirit } from "@/lib/spec";
import { buildMenu, MenuContext, useMenu } from "./menu";
import { Glass } from "./components/Glass";
import { DrinkSheet } from "./components/DrinkSheet";
import { Icon } from "./components/Icon";
import { useStoredList, useKeyboardOffset } from "./hooks";

type Tab = "search" | "favorites" | "all";
type Open = { list: string[]; index: number; from: Tab };

const EXAMPLES = ["Negroni", "chartreuse", "OF", "negorni", "aperol lemon"];

export function DrinksApp({ cocktails }: { cocktails: Cocktail[] }) {
  const menu = useMemo(() => buildMenu(cocktails), [cocktails]);
  return (
    <MenuContext.Provider value={menu}>
      <Screens />
    </MenuContext.Provider>
  );
}

function Screens() {
  const { spec, specs, search, aToZ } = useMenu();
  const [tab, setTab] = useState<Tab>("search");
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [spirit, setSpirit] = useState<Spirit | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [favorites, setFavorites] = useStoredList("ace-bartender-app:favorites:v1", specs);
  const [recents, setRecents] = useStoredList("ace-bartender-app:recents:v1", specs);
  const inputRef = useRef<HTMLInputElement>(null);
  const keyboardOffset = useKeyboardOffset();

  const results = useMemo(() => search(query), [search, query]);
  const allList = useMemo(
    () => (spirit ? aToZ.filter((n) => spec(n).spirits.includes(spirit)) : aToZ),
    [spirit, aToZ, spec],
  );

  const remember = useCallback(
    (name: string) => setRecents((r) => [name, ...r.filter((n) => n !== name)].slice(0, 8)),
    [setRecents],
  );

  const openDrink = useCallback(
    (list: string[], index: number, from: Tab) => {
      setOpen({ list, index, from });
      inputRef.current?.blur();
      remember(list[index]);
    },
    [remember],
  );

  const stepDrink = useCallback(
    (delta: number) => {
      if (!open) return;
      const index = open.index + delta;
      if (index < 0 || index >= open.list.length) return;
      setOpen({ ...open, index });
      remember(open.list[index]);
    },
    [open, remember],
  );

  const closeDrink = useCallback(() => {
    // Back to typing: the tap that closed the drink lets iOS raise the keyboard again.
    if (open?.from === "search" && query) inputRef.current?.focus();
    setOpen(null);
  }, [open, query]);

  const toggleFavorite = useCallback(
    (name: string) => setFavorites((f) => (f.includes(name) ? f.filter((n) => n !== name) : [name, ...f])),
    [setFavorites],
  );

  const goTab = (t: Tab) => {
    setTab(t);
    window.scrollTo({ top: 0 });
    // Focusing inside the tap is what lets iOS open the keyboard.
    if (t === "search") inputRef.current?.focus();
  };

  const onQuery = (value: string) => {
    setQuery(value);
    if (tab !== "search") setTab("search");
  };

  const resultNames = results.map((m) => m.cocktail.name);

  return (
    <div className="app" data-keyboard={focused ? "up" : "down"}>
      <main className="screen">
        {tab === "search" && (
          <SearchView
            query={query}
            results={results}
            favorites={favorites}
            recents={recents}
            onOpen={(list, i) => openDrink(list, i, "search")}
            onExample={(q) => {
              setQuery(q);
              inputRef.current?.focus();
            }}
            resultNames={resultNames}
          />
        )}
        {tab === "favorites" && (
          <FavoritesView favorites={favorites} onOpen={(i) => openDrink(favorites, i, "favorites")} />
        )}
        {tab === "all" && (
          <AllView
            list={allList}
            spirit={spirit}
            onSpirit={setSpirit}
            favorites={favorites}
            onOpen={(i) => openDrink(allList, i, "all")}
          />
        )}
      </main>

      <div className="dock" style={{ transform: keyboardOffset ? `translateY(${-keyboardOffset}px)` : undefined }}>
        <form
          className="search-pill"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (results.length) openDrink(resultNames, 0, "search");
          }}
        >
          <Icon name="search" />
          <input
            ref={inputRef}
            id="drink-search"
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Drink, ingredient or nickname"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="go"
            aria-label="Search drinks"
          />
          {query && (
            <button
              type="button"
              className="pill-clear"
              aria-label="Clear search"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
            >
              <Icon name="xmarkCircle" />
            </button>
          )}
        </form>
        <nav className="tabbar" aria-label="Sections">
          <TabButton icon="search" label="Search" active={tab === "search"} onClick={() => goTab("search")} />
          <TabButton icon="starFill" label="Favorites" active={tab === "favorites"} onClick={() => goTab("favorites")} />
          <TabButton icon="list" label="All Drinks" active={tab === "all"} onClick={() => goTab("all")} />
        </nav>
      </div>

      {open && (
        <DrinkSheet
          key="sheet"
          spec={spec(open.list[open.index])}
          prev={open.index > 0 ? open.list[open.index - 1] : null}
          next={open.index < open.list.length - 1 ? open.list[open.index + 1] : null}
          favorite={favorites.includes(open.list[open.index])}
          onFavorite={() => toggleFavorite(open.list[open.index])}
          onStep={stepDrink}
          onClose={closeDrink}
        />
      )}
    </div>
  );
}

/* ---------------- shared pieces ---------------- */

function TabButton({ icon, label, active, onClick }: { icon: "search" | "starFill" | "list"; label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`tab${active ? " is-active" : ""}`} aria-current={active ? "page" : undefined} onClick={onClick}>
      <Icon name={icon} />
      <span>{label}</span>
    </button>
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = normalize(query);
  if (!q) return <>{text}</>;
  const lower = normalize(text);
  // normalize() keeps one character per character for plain names, so the index lines up.
  const at = lower.length === text.length ? lower.indexOf(q) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + q.length)}</mark>
      {text.slice(at + q.length)}
    </>
  );
}

function DrinkRow({ name, query = "", via, favorite, onClick }: { name: string; query?: string; via?: string; favorite?: boolean; onClick: () => void }) {
  const { spec } = useMenu();
  const s = spec(name);
  return (
    <li>
      <button type="button" className="row" onClick={onClick} style={{ "--tint": s.tint } as React.CSSProperties}>
        <Glass kind={s.glass} bands={s.bands} className="row-glass" />
        <span className="row-text">
          <span className="row-title">
            <span>
              <Highlight text={name} query={query} />
            </span>
            {favorite && <Icon name="starFill" className="row-star" />}
          </span>
          <span className="row-sub">{via ? <>with <mark>{via.replace(/^[\d./\s-]+(oz|ml)?\s*/i, "")}</mark> · {s.method}</> : s.shorthand}</span>
        </span>
        <Icon name="chevron" className="row-chev" />
      </button>
    </li>
  );
}

function SpecLines({ s, large }: { s: Spec; large?: boolean }) {
  return (
    <ul className={large ? "spec spec-large" : "spec"}>
      {s.ingredients.map((i, n) => (
        <li key={n}>
          <span className="amt">{displayAmount(i.amount)}</span>
          <span className="ing">{i.name}</span>
        </li>
      ))}
    </ul>
  );
}

/* ---------------- search ---------------- */

function SearchView({
  query,
  results,
  resultNames,
  favorites,
  recents,
  onOpen,
  onExample,
}: {
  query: string;
  results: Match[];
  resultNames: string[];
  favorites: string[];
  recents: string[];
  onOpen: (list: string[], index: number) => void;
  onExample: (q: string) => void;
}) {
  const { spec } = useMenu();
  if (!query.trim()) {
    return (
      <section className="view">
        <Header title="Search" />
        {favorites.length > 0 && (
          <>
            <h2 className="section-label">Favorites</h2>
            <div className="fav-strip">
              {favorites.map((n, i) => {
                const s = spec(n);
                return (
                  <button key={n} type="button" className="fav-tile" style={{ "--tint": s.tint } as React.CSSProperties} onClick={() => onOpen(favorites, i)}>
                    <Glass kind={s.glass} bands={s.bands} />
                    <span>{n}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}
        {recents.length > 0 ? (
          <>
            <h2 className="section-label">Recently viewed</h2>
            <ul className="list">
              {recents.map((n, i) => (
                <DrinkRow key={n} name={n} favorite={favorites.includes(n)} onClick={() => onOpen(recents, i)} />
              ))}
            </ul>
          </>
        ) : (
          <div className="hint">
            <p>Type a few letters and the recipe shows up right here. Typos, nicknames and ingredients work too.</p>
            <div className="chips">
              {EXAMPLES.map((q) => (
                <button key={q} type="button" className="chip" onClick={() => onExample(q)}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }

  if (!results.length) {
    return (
      <section className="view">
        <Header title="Search" />
        <div className="empty">
          <Icon name="search" />
          <h2>No drinks match “{query.trim()}”</h2>
          <p>Try part of the name or an ingredient, like “mezcal” or “rye”.</p>
        </div>
      </section>
    );
  }

  const [top, ...rest] = results;
  const s = spec(top.cocktail.name);
  return (
    <section className="view">
      <Header title="Search" />
      <h2 className="section-label">{top.fuzzy ? "Did you mean" : "Top match"}</h2>
      <button type="button" className="top-match" style={{ "--tint": s.tint } as React.CSSProperties} onClick={() => onOpen(resultNames, 0)}>
        <span className="tm-head">
          <span>
            <span className="tm-name">
              <Highlight text={s.name} query={query} />
            </span>
            <span className="tm-meta">
              {s.method} · {s.glassLabel || "Rocks Glass"}
              {top.via && <> · with {top.via.replace(/^[\d./\s-]+(oz|ml)?\s*/i, "")}</>}
            </span>
          </span>
          <Glass kind={s.glass} bands={s.bands} className="tm-glass" />
        </span>
        <SpecLines s={s} />
        {s.garnish && (
          <span className="tm-foot">
            Garnish <b>{s.garnish}</b>
          </span>
        )}
      </button>
      {rest.length > 0 && (
        <>
          <h2 className="section-label">
            {rest.length} more {rest.length === 1 ? "drink" : "drinks"}
          </h2>
          <ul className="list">
            {rest.map((m, i) => (
              <DrinkRow key={m.cocktail.name} name={m.cocktail.name} query={query} via={m.via} onClick={() => onOpen(resultNames, i + 1)} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Header({ title }: { title: string }) {
  return (
    <header className="header">
      <Image src="/TheAce_BlackLogo.png" alt="The Ace" width={112} height={36} className="logo" priority />
      <h1>{title}</h1>
    </header>
  );
}

/* ---------------- favorites ---------------- */

function FavoritesView({ favorites, onOpen }: { favorites: string[]; onOpen: (i: number) => void }) {
  return (
    <section className="view">
      <Header title="Favorites" />
      {favorites.length ? (
        <ul className="list">
          {favorites.map((n, i) => (
            <DrinkRow key={n} name={n} onClick={() => onOpen(i)} />
          ))}
        </ul>
      ) : (
        <div className="empty">
          <Icon name="star" />
          <h2>No favorites yet</h2>
          <p>Tap the star on any drink to keep it here for your shift.</p>
        </div>
      )}
    </section>
  );
}

/* ---------------- all drinks ---------------- */

function AllView({
  list,
  spirit,
  onSpirit,
  favorites,
  onOpen,
}: {
  list: string[];
  spirit: Spirit | null;
  onSpirit: (s: Spirit | null) => void;
  favorites: string[];
  onOpen: (i: number) => void;
}) {
  const groups: [string, { name: string; i: number }[]][] = [];
  list.forEach((name, i) => {
    const first = normalize(name).charAt(0).toUpperCase();
    const letter = /[A-Z]/.test(first) ? first : "#";
    const last = groups[groups.length - 1];
    if (last && last[0] === letter) last[1].push({ name, i });
    else groups.push([letter, [{ name, i }]]);
  });

  return (
    <section className="view">
      <Header title="All Drinks" />
      <div className="filters" role="toolbar" aria-label="Filter by spirit">
        <button type="button" className={`chip${spirit ? "" : " is-on"}`} onClick={() => onSpirit(null)}>
          All
        </button>
        {SPIRITS.map((s) => (
          <button key={s} type="button" className={`chip${spirit === s ? " is-on" : ""}`} onClick={() => onSpirit(spirit === s ? null : s)}>
            {s}
          </button>
        ))}
      </div>
      {groups.map(([letter, items]) => (
        <div key={letter}>
          <h2 className="section-label letter">{letter}</h2>
          <ul className="list">
            {items.map(({ name, i }) => (
              <DrinkRow key={name} name={name} favorite={favorites.includes(name)} onClick={() => onOpen(i)} />
            ))}
          </ul>
        </div>
      ))}
      <p className="footnote">
        {list.length} {list.length === 1 ? "drink" : "drinks"}
        {spirit ? ` with ${spirit.toLowerCase()}` : " on the menu"}
        {" · "}
        <Link href="/edit" className="footnote-link">
          Edit menu
        </Link>
      </p>
    </section>
  );
}
