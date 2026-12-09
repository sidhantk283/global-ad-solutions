"use server";

import { revalidatePath } from "next/cache";
import { assertCanEdit } from "@/lib/auth";
import { dbError, runAction } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";
import type { BookingStatus } from "@/lib/types";
import { bookingSchema, firstError } from "@/lib/validation";

function revalidateBookings() {
  revalidatePath("/admin/bookings");
  revalidatePath("/admin");
  revalidatePath("/admin/hoardings");
  revalidatePath("/admin/map");
  revalidatePath("/hoardings");
}

export async function createBooking(input: unknown) {
  return runAction(async () => {
    await assertCanEdit();
    const parsed = bookingSchema.safeParse(input);
    if (!parsed.success) throw new Error(firstError(parsed.error));
    const d = parsed.data;

    const ids = d.items.map((i) => i.hoarding_id);
    if (new Set(ids).size !== ids.length) {
      for (let a = 0; a < d.items.length; a++)
        for (let b = a + 1; b < d.items.length; b++) {
          const x = d.items[a];
          const y = d.items[b];
          if (x.hoarding_id === y.hoarding_id && x.start_date <= y.end_date && y.start_date <= x.end_date)
            throw new Error("The same hoarding appears twice with overlapping dates.");
        }
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("create_booking", {
      p_client_id: d.client_id,
      p_enquiry_id: d.enquiry_id,
      p_proposal_id: d.proposal_id,
      p_notes: d.notes,
      p_items: d.items,
    });
    dbError(error);
    revalidateBookings();
    revalidatePath(`/admin/clients/${d.client_id}`);
    if (d.enquiry_id) revalidatePath(`/admin/enquiries/${d.enquiry_id}`);
    if (d.proposal_id) revalidatePath(`/admin/proposals/${d.proposal_id}`);
    return { id: data as string };
  }, "Booking confirmed");
}

export async function setBookingStatus(id: string, status: BookingStatus) {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    // Cancelled bookings release their dates; confirmed/completed keep them blocked.
    // Items first, so a re-confirm that now overlaps fails before the status changes.
    const { error } = await supabase.from("booking_hoardings").update({ is_active: status !== "cancelled" }).eq("booking_id", id);
    dbError(error);
    const { error: e2 } = await supabase.from("bookings").update({ status }).eq("id", id);
    dbError(e2);
    const { error: e3 } = await supabase.rpc("refresh_hoarding_statuses");
    dbError(e3);
    revalidateBookings();
    revalidatePath(`/admin/bookings/${id}`);
  }, "Booking updated");
}
