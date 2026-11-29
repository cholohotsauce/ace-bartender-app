"use client";

import { useActionState } from "react";
import { signInAction, type SignInState } from "./actions";

export function SignIn() {
  const [state, action, pending] = useActionState<SignInState, FormData>(signInAction, {});
  return (
    <form action={action} className="ed-card ed-signin">
      <h1 className="ed-title">Menu editor</h1>
      <p className="ed-muted">Enter your PIN to add or change drinks.</p>
      <input
        name="pin"
        type="password"
        inputMode="numeric"
        autoComplete="current-password"
        aria-label="PIN"
        placeholder="PIN"
        className="ed-input ed-pin"
        autoFocus
        required
      />
      {state.error && (
        <p className="ed-error" role="alert">
          {state.error}
        </p>
      )}
      <button type="submit" className="ed-btn primary" disabled={pending}>
        {pending ? "Checking…" : "Sign in"}
      </button>
    </form>
  );
}
