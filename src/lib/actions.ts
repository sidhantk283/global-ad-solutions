import "server-only";
import type { ActionResult } from "@/lib/types";

/** Runs a server-action body and converts thrown errors into an ActionResult. */
export async function runAction<T>(fn: () => Promise<T>, message?: string): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data, message };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Something went wrong";
    return { ok: false, error: msg };
  }
}

/** Maps common Postgres errors to staff-friendly messages. */
export function dbError(error: { code?: string; message: string } | null): never | void {
  if (!error) return;
  if (error.code === "23P01") throw new Error("Date conflict: one or more hoardings are already booked for overlapping dates.");
  if (error.code === "23505") throw new Error("That ID / code is already in use.");
  if (error.code === "23503") throw new Error("This record is linked to other records (e.g. bookings) and cannot be removed.");
  if (error.code === "42501") throw new Error("You do not have permission to do this.");
  throw new Error(error.message);
}
