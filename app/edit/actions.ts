"use server";

// Server Actions: functions that run on the server but are called from a form on the page.
// Anyone can POST to them directly, so each one checks who is signed in before touching the database.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentEditor, signIn, signOut } from "@/lib/auth";
import { normalizeFields, toCocktail, validateFields, type FieldErrors } from "@/lib/drink-form";
import { createDrink, restoreVersion, setRetired, takenNames, updateDrink, type SaveResult } from "@/lib/menu";

export type SignInState = { error?: string };

export async function signInAction(_prev: SignInState, form: FormData): Promise<SignInState> {
  const result = await signIn(String(form.get("pin") ?? ""));
  if (!result.ok) return { error: result.error };
  redirect("/edit");
}

export async function signOutAction() {
  await signOut();
  redirect("/edit");
}

async function requireEditor() {
  const who = await currentEditor();
  if (!who) redirect("/edit");
  return who;
}

/** The public page is built ahead of time. This tells Next.js to rebuild it with the new menu. */
function publish() {
  revalidatePath("/");
  revalidatePath("/edit", "layout");
}

export type SaveState = { errors?: FieldErrors; message?: string; savedAt?: number };

function explain(r: Exclude<SaveResult, { ok: true }>): SaveState {
  if (r.reason === "conflict") return { message: `${r.by} saved this drink while you were editing. Reload to see their version, then make your change again.` };
  if (r.reason === "name-taken") return { errors: { name: "Another drink already has this name." } };
  return { message: "This drink isn't on the list any more." };
}

export async function saveDrinkAction(_prev: SaveState, form: FormData): Promise<SaveState> {
  const who = await requireEditor();
  const id = form.get("id") ? String(form.get("id")) : null;
  const fields = normalizeFields(Object.fromEntries(form));
  const errors = validateFields(fields, await takenNames(id ?? undefined));
  if (Object.keys(errors).length) return { errors };

  const drink = toCocktail(fields);
  const result = id ? await updateDrink(id, Number(form.get("version")), drink, who) : await createDrink(drink, who);
  if (!result.ok) return explain(result);
  publish();
  if (!id) redirect(`/edit/${result.id}?saved=1`);
  return { savedAt: Date.now() };
}

export async function retireAction(form: FormData) {
  const who = await requireEditor();
  const id = String(form.get("id"));
  const result = await setRetired(id, Number(form.get("version")), form.get("retired") === "true", who);
  if (result.ok) publish();
  redirect(`/edit/${id}${result.ok ? "" : "?conflict=1"}`);
}

export async function restoreAction(form: FormData) {
  const who = await requireEditor();
  const id = String(form.get("id"));
  const result = await restoreVersion(id, Number(form.get("version")), Number(form.get("restore")), who);
  if (result.ok) publish();
  redirect(`/edit/${id}${result.ok ? "?restored=1" : "?conflict=1"}`);
}
