import type { BookingStatus, EnquiryStatus, HoardingStatus, ProposalStatus } from "@/lib/types";

export const HOARDING_STATUS_META: Record<HoardingStatus, { label: string; color: string; badge: string }> = {
  available: { label: "Available", color: "#059669", badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  reserved: { label: "Reserved", color: "#d97706", badge: "bg-amber-50 text-amber-800 ring-amber-600/20" },
  booked: { label: "Booked", color: "#dc2626", badge: "bg-rose-50 text-rose-700 ring-rose-600/20" },
  under_maintenance: { label: "Maintenance", color: "#64748b", badge: "bg-slate-100 text-slate-700 ring-slate-500/20" },
  inactive: { label: "Inactive", color: "#a1a1aa", badge: "bg-zinc-100 text-zinc-600 ring-zinc-500/20" },
};

export const ENQUIRY_STATUS_META: Record<EnquiryStatus, { label: string; badge: string }> = {
  new: { label: "New", badge: "bg-sky-50 text-sky-700 ring-sky-600/20" },
  in_discussion: { label: "In discussion", badge: "bg-indigo-50 text-indigo-700 ring-indigo-600/20" },
  pitched: { label: "Pitched", badge: "bg-gold-50 text-gold-800 ring-gold-600/30" },
  won: { label: "Won", badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  lost: { label: "Lost", badge: "bg-rose-50 text-rose-700 ring-rose-600/20" },
  closed: { label: "Closed", badge: "bg-slate-100 text-slate-700 ring-slate-500/20" },
};

export const BOOKING_STATUS_META: Record<BookingStatus, { label: string; badge: string }> = {
  confirmed: { label: "Confirmed", badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  completed: { label: "Completed", badge: "bg-slate-100 text-slate-700 ring-slate-500/20" },
  cancelled: { label: "Cancelled", badge: "bg-rose-50 text-rose-700 ring-rose-600/20" },
};

export const PROPOSAL_STATUS_META: Record<ProposalStatus, { label: string; badge: string }> = {
  draft: { label: "Draft", badge: "bg-slate-100 text-slate-700 ring-slate-500/20" },
  sent: { label: "Sent", badge: "bg-sky-50 text-sky-700 ring-sky-600/20" },
  accepted: { label: "Accepted", badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  rejected: { label: "Rejected", badge: "bg-rose-50 text-rose-700 ring-rose-600/20" },
};
