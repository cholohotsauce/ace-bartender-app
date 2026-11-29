import "server-only";
import type { PoolClient } from "pg";
import { cocktails as bundled, type Cocktail } from "./cocktails";
import { isDatabaseConfigured, transaction, withDb } from "./db";
import { changedFields } from "./drink-form";

/**
 * The menu the public app shows. Reads the database when one is connected; otherwise, or if the
 * database can't be reached, falls back to the list bundled in lib/cocktails.ts so the app never goes blank.
 */
export async function getMenu(): Promise<Cocktail[]> {
  if (!isDatabaseConfigured()) return bundled;
  try {
    return await withDb(async (db) => {
      const { rows } = await db.query<DrinkRow>(`select * from drinks where not retired order by lower(name)`);
      return rows.map(toCocktail);
    });
  } catch (err) {
    console.error("Couldn't read the menu from the database, using the bundled list instead.", err);
    return bundled;
  }
}

type DrinkRow = {
  id: string;
  name: string;
  ingredients: string;
  instructions: string;
  glassware: string;
  garnish: string;
  retired: boolean;
  version: number;
  updated_at: Date;
  updated_by: string;
};

export type Drink = Cocktail & { id: string; retired: boolean; version: number; updatedAt: string; updatedBy: string };

export type DrinkVersion = {
  version: number;
  action: "imported" | "created" | "edited" | "retired" | "returned" | "restored";
  data: Cocktail;
  retired: boolean;
  editedBy: string;
  editedAt: string;
  /** Plain-word fields that changed from the version before, e.g. ["ingredients", "garnish"]. */
  changed: string[];
};

function toCocktail(r: Pick<DrinkRow, "name" | "ingredients" | "instructions" | "glassware" | "garnish">): Cocktail {
  return {
    name: r.name,
    ingredients: r.ingredients,
    instructions: r.instructions,
    ...(r.glassware ? { glassware: r.glassware } : {}),
    ...(r.garnish ? { garnish: r.garnish } : {}),
  };
}

const toDrink = (r: DrinkRow): Drink => ({
  ...toCocktail(r),
  id: String(r.id),
  retired: r.retired,
  version: r.version,
  updatedAt: r.updated_at.toISOString(),
  updatedBy: r.updated_by,
});

/** Every drink for the editor, retired ones included. */
export function listDrinks(): Promise<Drink[]> {
  return withDb(async (db) => {
    const { rows } = await db.query<DrinkRow>(`select * from drinks order by retired, lower(name)`);
    return rows.map(toDrink);
  });
}

/** One drink with its full history, newest first. Null if the id doesn't exist. */
export function getDrink(id: string): Promise<{ drink: Drink; versions: DrinkVersion[] } | null> {
  if (!/^\d+$/.test(id)) return Promise.resolve(null);
  return withDb(async (db) => {
    const { rows } = await db.query<DrinkRow>(`select * from drinks where id = $1`, [id]);
    if (!rows[0]) return null;
    const v = await db.query<{ version: number; action: DrinkVersion["action"]; data: Record<string, string>; retired: boolean; edited_by: string; edited_at: Date }>(
      `select version, action, data, retired, edited_by, edited_at from drink_versions where drink_id = $1 order by version`,
      [id],
    );
    let before: Cocktail | null = null;
    const versions = v.rows.map((r) => {
      const data = toCocktail(r.data as never);
      const entry: DrinkVersion = {
        version: r.version,
        action: r.action,
        data,
        retired: r.retired,
        editedBy: r.edited_by,
        editedAt: r.edited_at.toISOString(),
        changed: changedFields(before, data),
      };
      before = data;
      return entry;
    });
    return { drink: toDrink(rows[0]), versions: versions.reverse() };
  });
}

export type SaveResult =
  | { ok: true; id: string }
  | { ok: false; reason: "conflict"; by: string }
  | { ok: false; reason: "name-taken" }
  | { ok: false; reason: "missing" };

const isUniqueViolation = (err: unknown) => (err as { code?: string })?.code === "23505";

async function recordVersion(db: PoolClient, row: DrinkRow, action: DrinkVersion["action"], by: string) {
  const data = { name: row.name, ingredients: row.ingredients, instructions: row.instructions, glassware: row.glassware, garnish: row.garnish };
  await db.query(`insert into drink_versions (drink_id, version, action, data, retired, edited_by) values ($1, $2, $3, $4, $5, $6)`, [
    row.id,
    row.version,
    action,
    JSON.stringify(data),
    row.retired,
    by,
  ]);
}

/** Adds a new drink. */
export async function createDrink(c: Cocktail, by: string): Promise<SaveResult> {
  try {
    return await transaction(async (db) => {
      const { rows } = await db.query<DrinkRow>(
        `insert into drinks (name, ingredients, instructions, glassware, garnish, updated_by) values ($1, $2, $3, $4, $5, $6) returning *`,
        [c.name, c.ingredients, c.instructions, c.glassware ?? "", c.garnish ?? "", by],
      );
      await recordVersion(db, rows[0], "created", by);
      return { ok: true as const, id: String(rows[0].id) };
    });
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, reason: "name-taken" };
    throw err;
  }
}

/**
 * Changes a drink, but only if nobody else saved it since this editor opened it (`expectedVersion`).
 * The check and the write happen in one UPDATE, so two saves at the same moment can't both win.
 */
async function change(
  id: string,
  expectedVersion: number,
  by: string,
  action: DrinkVersion["action"],
  set: { fields?: Cocktail; retired?: boolean },
): Promise<SaveResult> {
  try {
    return await transaction(async (db) => {
      const f = set.fields;
      const { rows } = await db.query<DrinkRow>(
        `update drinks set
           name = coalesce($3, name),
           ingredients = coalesce($4, ingredients),
           instructions = coalesce($5, instructions),
           glassware = coalesce($6, glassware),
           garnish = coalesce($7, garnish),
           retired = coalesce($8, retired),
           version = version + 1,
           updated_at = now(),
           updated_by = $9
         where id = $1 and version = $2
         returning *`,
        [id, expectedVersion, f?.name ?? null, f?.ingredients ?? null, f?.instructions ?? null, f ? (f.glassware ?? "") : null, f ? (f.garnish ?? "") : null, set.retired ?? null, by],
      );
      if (!rows[0]) {
        const now = await db.query<{ updated_by: string }>(`select updated_by from drinks where id = $1`, [id]);
        return now.rows[0] ? { ok: false as const, reason: "conflict" as const, by: now.rows[0].updated_by } : { ok: false as const, reason: "missing" as const };
      }
      await recordVersion(db, rows[0], action, by);
      return { ok: true as const, id };
    });
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, reason: "name-taken" };
    throw err;
  }
}

export const updateDrink = (id: string, expectedVersion: number, c: Cocktail, by: string) => change(id, expectedVersion, by, "edited", { fields: c });

export const setRetired = (id: string, expectedVersion: number, retired: boolean, by: string) =>
  change(id, expectedVersion, by, retired ? "retired" : "returned", { retired });

/** Puts an older version's recipe back. The old version stays in the history, and this becomes a new one. */
export async function restoreVersion(id: string, expectedVersion: number, version: number, by: string): Promise<SaveResult> {
  const old = await withDb((db) => db.query<{ data: Record<string, string> }>(`select data from drink_versions where drink_id = $1 and version = $2`, [id, version]));
  if (!old.rows[0]) return { ok: false, reason: "missing" };
  return change(id, expectedVersion, by, "restored", { fields: toCocktail(old.rows[0].data as never) });
}

/** Names already used by other drinks, for the "unique name" check in the form. */
export async function takenNames(exceptId?: string): Promise<string[]> {
  return withDb(async (db) => {
    const { rows } = await db.query<{ name: string }>(`select name from drinks where id <> coalesce($1::bigint, -1)`, [exceptId ?? null]);
    return rows.map((r) => r.name);
  });
}

