import "server-only";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";

export interface BookedWindow {
  hoarding_id: string;
  start_date: string;
  end_date: string;
}

/** Active (non-cancelled) booking windows that end today or later. Staff only (RLS). */
export async function listActiveWindows(): Promise<BookedWindow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("booking_hoardings")
    .select("hoarding_id, start_date, end_date")
    .eq("is_active", true)
    .gte("end_date", todayISO());
  return data ?? [];
}
