import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentEditor } from "@/lib/auth";
import { getDrink, type DrinkVersion } from "@/lib/menu";
import { Icon } from "../../components/Icon";
import { retireAction, restoreAction } from "../actions";
import { DrinkEditor } from "../DrinkEditor";

const WHAT: Record<DrinkVersion["action"], string> = {
  imported: "Copied from the original menu",
  created: "Added",
  edited: "Changed",
  retired: "Taken off the menu",
  returned: "Put back on the menu",
  restored: "Restored an older version",
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Toronto" });

export default async function EditDrink({ params, searchParams }: PageProps<"/edit/[id]">) {
  if (!(await currentEditor())) redirect("/edit");
  const { id } = await params;
  const sp = await searchParams;
  const found = await getDrink(id);
  if (!found) notFound();
  const { drink, versions } = found;
  const { retired, version } = drink;
  const recipe = { name: drink.name, ingredients: drink.ingredients, instructions: drink.instructions, glassware: drink.glassware, garnish: drink.garnish };

  return (
    <div className="ed-view wide">
      <header className="ed-bar">
        <Link href="/edit" className="ed-back">
          <Icon name="chevronLeft" /> Menu
        </Link>
      </header>
      <h1 className="ed-title">{drink.name}</h1>
      {retired && <p className="ed-note">This drink is off the menu. Staff can&apos;t see it in the app.</p>}
      {sp.saved && <p className="ed-note ok">Added. It&apos;s in the app now.</p>}
      {sp.restored && <p className="ed-note ok">Older version restored.</p>}
      {sp.conflict && <p className="ed-error banner">Someone else changed this drink a moment ago. Here is the latest version; try again.</p>}

      <DrinkEditor drink={recipe} id={id} version={version} />

      <section className="ed-history">
        <h2 className="section-label">History</h2>
        <ol className="list ed-versions">
          {versions.map((v) => (
            <li key={v.version} className="ed-version">
              <div>
                <b>{WHAT[v.action]}</b>
                {v.action === "edited" && v.changed.length > 0 && <span className="ed-muted"> ({v.changed.join(", ")})</span>}
                <div className="ed-muted small">
                  {v.editedBy}, {when(v.editedAt)}
                </div>
              </div>
              {v.version === version ? (
                <span className="ed-tag">Current</span>
              ) : (
                v.action !== "retired" &&
                v.action !== "returned" && (
                  <form action={restoreAction}>
                    <input type="hidden" name="id" value={id} />
                    <input type="hidden" name="version" value={version} />
                    <input type="hidden" name="restore" value={v.version} />
                    <button type="submit" className="ed-link">
                      Restore
                    </button>
                  </form>
                )
              )}
            </li>
          ))}
        </ol>
      </section>

      <form action={retireAction} className="ed-danger">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="version" value={version} />
        <input type="hidden" name="retired" value={retired ? "false" : "true"} />
        <button type="submit" className={`ed-btn ${retired ? "" : "danger"}`}>
          {retired ? "Put back on the menu" : "Take off the menu"}
        </button>
        <p className="ed-muted small">{retired ? "It shows up in the app again." : "Hides it from the app. Its history is kept and you can bring it back any time."}</p>
      </form>
    </div>
  );
}
