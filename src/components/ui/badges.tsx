import { clsx } from "clsx";
import { ShieldCheck } from "lucide-react";
import { PERMISSION_STATE_META, type PermissionState } from "@/lib/permissions";
import {
  BOOKING_STATUS_META,
  ENQUIRY_STATUS_META,
  HOARDING_STATUS_META,
  PROPOSAL_STATUS_META,
} from "@/lib/status";
import type { BookingStatus, EnquiryStatus, HoardingStatus, ProposalStatus } from "@/lib/types";

const pill = "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap";

export function HoardingStatusBadge({ status, className }: { status: HoardingStatus; className?: string }) {
  const meta = HOARDING_STATUS_META[status];
  return (
    <span className={clsx(pill, meta.badge, className)}>
      <span className="size-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
      {meta.label}
    </span>
  );
}

/** Availability of a selected space; "partial" is a shelter package with some panels taken. */
export function AvailabilityBadge({ status, className }: { status: HoardingStatus | "partial"; className?: string }) {
  if (status !== "partial") return <HoardingStatusBadge status={status} className={className} />;
  return (
    <span className={clsx(pill, "bg-amber-50 text-amber-800 ring-amber-600/20", className)}>
      <span className="size-1.5 rounded-full bg-amber-500" />
      Partly taken
    </span>
  );
}

export function EnquiryStatusBadge({ status }: { status: EnquiryStatus }) {
  const meta = ENQUIRY_STATUS_META[status];
  return <span className={clsx(pill, meta.badge)}>{meta.label}</span>;
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const meta = BOOKING_STATUS_META[status];
  return <span className={clsx(pill, meta.badge)}>{meta.label}</span>;
}

export function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
  const meta = PROPOSAL_STATUS_META[status];
  return <span className={clsx(pill, meta.badge)}>{meta.label}</span>;
}

export function PermissionBadge({ state, verified }: { state: PermissionState; verified?: boolean }) {
  const meta = PERMISSION_STATE_META[state];
  return (
    <span className={clsx(pill, meta.badge)}>
      {verified ? <ShieldCheck className="size-3.5" aria-hidden /> : null}
      {verified ? `${meta.label} · verified` : meta.label}
    </span>
  );
}

export function Tag({ children }: { children: React.ReactNode }) {
  return <span className={clsx(pill, "bg-navy-50 text-navy-700 ring-navy-200 capitalize")}>{children}</span>;
}
