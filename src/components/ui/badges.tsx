import { clsx } from "clsx";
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

export function Tag({ children }: { children: React.ReactNode }) {
  return <span className={clsx(pill, "bg-navy-50 text-navy-700 ring-navy-200 capitalize")}>{children}</span>;
}
