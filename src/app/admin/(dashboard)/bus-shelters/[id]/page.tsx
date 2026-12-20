import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, ExternalLink, ShieldCheck, ShieldOff } from "lucide-react";
import { ActionButton } from "@/components/admin/action-button";
import { PermissionBadge } from "@/components/ui/badges";
import { buttonClass } from "@/components/ui/button";
import { Alert, PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { getShelterById } from "@/lib/data/shelters";
import { formatDate, todayISO } from "@/lib/format";
import { isPermissionVerified, PERMISSION_LABELS, permissionState } from "@/lib/permissions";
import { archiveShelter, restoreShelter, setShelterPermissionVerified } from "../actions";
import { PackageManager } from "../package-manager";
import { PanelManager } from "../panel-manager";
import { ShelterForm } from "../shelter-form";
import { ShelterPhotoManager } from "../shelter-photo-manager";

export const metadata = { title: "Edit bus shelter" };

export default async function EditShelterPage({ params, searchParams }: PageProps<"/admin/bus-shelters/[id]">) {
  const session = await requireStaff();
  const { id } = await params;
  const sp = await searchParams;
  const shelter = await getShelterById(id);
  if (!shelter) notFound();

  const today = todayISO();
  const permState = permissionState(shelter, today);
  const verified = isPermissionVerified(shelter, today);
  const canVerify = shelter.permission_status === "approved" && Boolean(shelter.permission_number.trim()) && permState !== "expired";
  const archived = Boolean(shelter.archived_at);

  return (
    <>
      <PageHeader
        title={shelter.name}
        description={`${shelter.code} · ${shelter.district || shelter.city}${shelter.previous_codes.length ? ` · formerly ${shelter.previous_codes.join(", ")}` : ""}`}
        actions={
          <>
            {archived ? null : (
              <Link href={`/bus-shelter-advertising/${shelter.code}`} target="_blank" className={buttonClass("outline")}>
                <ExternalLink className="size-4" /> Public page
              </Link>
            )}
            {session.isAdmin ? (
              archived ? (
                <ActionButton action={restoreShelter.bind(null, shelter.id)}>
                  <ArchiveRestore className="size-4" /> Restore
                </ActionButton>
              ) : (
                <ActionButton
                  variant="danger"
                  action={archiveShelter.bind(null, shelter.id)}
                  confirmText={`Archive ${shelter.code}? It will be hidden from the website and staff lists. Panels, photos and enquiry history are kept, and you can restore it later.`}
                >
                  <Archive className="size-4" /> Archive
                </ActionButton>
              )
            ) : null}
          </>
        }
      />
      <div className="space-y-6">
        {sp.created ? <Alert tone="success">Bus shelter created. Now add its advertising panels, packages and photographs below.</Alert> : null}
        {archived ? (
          <Alert tone="warning">
            Archived on {formatDate(shelter.archived_at)}. This shelter is hidden from the website and new enquiries.
            {session.isAdmin ? " Restore it to bring it back." : ""}
          </Alert>
        ) : null}
        {!archived && shelter.status !== "available" ? (
          <Alert tone="warning">
            The whole shelter is marked {shelter.status === "inactive" ? "inactive (hidden from the website)" : "under maintenance"}, which overrides
            the individual panel statuses.
          </Alert>
        ) : null}

        <PanelManager shelterId={shelter.id} panels={shelter.shelter_panels} canEdit={session.canEdit} />
        <PackageManager shelterId={shelter.id} packages={shelter.shelter_packages} panels={shelter.shelter_panels} canEdit={session.canEdit} />
        <ShelterPhotoManager shelterId={shelter.id} photos={shelter.bus_shelter_photos} panels={shelter.shelter_panels} canEdit={session.canEdit} />

        <section className="card p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold">Permission</h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <PermissionBadge state={permState} verified={verified} />
                {shelter.permission_status === "approved" && shelter.permission_expiry ? (
                  <span className="text-sm text-navy-500">valid until {formatDate(shelter.permission_expiry)}</span>
                ) : null}
              </div>
              <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
                <div><dt className="inline text-navy-500">Status: </dt><dd className="inline">{PERMISSION_LABELS[shelter.permission_status]}</dd></div>
                <div><dt className="inline text-navy-500">Number: </dt><dd className="inline">{shelter.permission_number || "—"}</dd></div>
                {shelter.permission_verified_at ? (
                  <div><dt className="inline text-navy-500">Verified: </dt><dd className="inline">{formatDate(shelter.permission_verified_at)}</dd></div>
                ) : null}
              </dl>
            </div>
            {session.isAdmin && shelter.permission_status === "approved" ? (
              shelter.permission_verified_at ? (
                <ActionButton action={setShelterPermissionVerified.bind(null, shelter.id, false)} confirmText="Remove the verification mark?">
                  <ShieldOff className="size-4" /> Remove verification
                </ActionButton>
              ) : canVerify ? (
                <ActionButton
                  variant="primary"
                  action={setShelterPermissionVerified.bind(null, shelter.id, true)}
                  confirmText={`Confirm you have checked permission ${shelter.permission_number} for ${shelter.code}.`}
                >
                  <ShieldCheck className="size-4" /> Mark verified
                </ActionButton>
              ) : null
            ) : null}
          </div>
        </section>

        {session.canEdit ? <ShelterForm shelter={shelter} /> : null}
      </div>
    </>
  );
}
