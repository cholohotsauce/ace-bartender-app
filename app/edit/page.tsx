import Link from "next/link";
import { connection } from "next/server";
import { currentEditor, isPinConfigured } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import { listDrinks } from "@/lib/menu";
import { glassOf } from "@/lib/spec";
import { Glass } from "../components/Glass";
import { Icon } from "../components/Icon";
import { signOutAction } from "./actions";
import { SignIn } from "./SignIn";

function Setup({ missing }: { missing: string }) {
  return (
    <div className="ed-card ed-signin">
      <h1 className="ed-title">Menu editor</h1>
      <p className="ed-muted">The editor isn&apos;t switched on yet: {missing} needs to be added in the Vercel project settings.</p>
      <Link href="/" className="ed-btn">
        Back to the drinks
      </Link>
    </div>
  );
}

const ago = (iso: string) => {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "America/Toronto" });
};

export default async function EditHome() {
  await connection(); // always rendered per request: it depends on who is signed in
  if (!isDatabaseConfigured()) return <Setup missing="the database (DATABASE_URL)" />;
  if (!isPinConfigured()) return <Setup missing="the editor PINs (EDITOR_PINS)" />;
  const who = await currentEditor();
  if (!who) return <SignIn />;

  const drinks = await listDrinks();
  const active = drinks.filter((d) => !d.retired);
  const retired = drinks.filter((d) => d.retired);

  return (
    <div className="ed-view">
      <header className="ed-bar">
        <Link href="/" className="ed-back">
          <Icon name="chevronLeft" /> Drinks
        </Link>
        <form action={signOutAction}>
          <button type="submit" className="ed-link">
            Sign out {who}
          </button>
        </form>
      </header>
      <div className="ed-head">
        <h1 className="ed-title">Menu</h1>
        <Link href="/edit/new" className="ed-btn primary small">
          New drink
        </Link>
      </div>
      <p className="ed-muted">
        {active.length} drinks on the menu. Changes show up in the app within a few seconds of saving.
      </p>

      <ul className="list ed-list">
        {active.map((d) => (
          <li key={d.id}>
            <Link href={`/edit/${d.id}`} className="row">
              <Glass kind={glassOf(d.glassware)} bands={[]} className="row-glass" />
              <span className="row-text">
                <span className="row-title">{d.name}</span>
                <span className="row-sub">
                  {d.updatedBy === "Menu import" ? "From the original menu" : `${d.updatedBy}, ${ago(d.updatedAt)}`}
                </span>
              </span>
              <Icon name="chevron" className="row-chev" />
            </Link>
          </li>
        ))}
      </ul>

      {retired.length > 0 && (
        <>
          <h2 className="section-label">Off the menu</h2>
          <ul className="list ed-list">
            {retired.map((d) => (
              <li key={d.id}>
                <Link href={`/edit/${d.id}`} className="row is-retired">
                  <Glass kind={glassOf(d.glassware)} bands={[]} className="row-glass" />
                  <span className="row-text">
                    <span className="row-title">{d.name}</span>
                    <span className="row-sub">Taken off by {d.updatedBy}, {ago(d.updatedAt)}</span>
                  </span>
                  <Icon name="chevron" className="row-chev" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
