"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Alert, Field } from "@/components/ui/misc";
import { signIn } from "./actions";

export function LoginForm({ next, noAccess }: { next: string; noAccess: boolean }) {
  const [state, action, pending] = useActionState(signIn, { error: null as string | null });

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      {noAccess ? (
        <Alert tone="warning">Your account is signed in but has no staff role yet. Ask an administrator to grant access.</Alert>
      ) : null}
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <Field label="Email" htmlFor="email">
        <input id="email" name="email" type="email" required autoComplete="email" className="input" />
      </Field>
      <Field label="Password" htmlFor="password">
        <input id="password" name="password" type="password" required autoComplete="current-password" className="input" />
      </Field>
      <Button type="submit" className="w-full" size="lg" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
