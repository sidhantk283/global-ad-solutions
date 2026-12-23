export const HOARDING_STATUSES = ["available", "reserved", "booked", "under_maintenance", "inactive"] as const;
export type HoardingStatus = (typeof HOARDING_STATUSES)[number];
/** Inactive sites are hidden from the public catalogue entirely. */
export const PUBLIC_HOARDING_STATUSES = ["available", "reserved", "booked", "under_maintenance"] as const satisfies readonly HoardingStatus[];

export const DISTRICTS = ["North Goa", "South Goa"] as const;
export type District = (typeof DISTRICTS)[number];

export const PERMISSION_STATUSES = ["not_recorded", "applied", "approved", "not_required"] as const;
export type PermissionStatus = (typeof PERMISSION_STATUSES)[number];

export const PHOTO_KINDS = ["day", "night"] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];

/** Shelter-wide status; panel availability is tracked per panel with HoardingStatus. */
export const SHELTER_STATUSES = ["available", "under_maintenance", "inactive"] as const;
export type ShelterStatus = (typeof SHELTER_STATUSES)[number];

export const PANEL_FACES = ["front", "rear", "left", "right", "other"] as const;
export type PanelFace = (typeof PANEL_FACES)[number];

export const PACKAGE_KINDS = ["full_branding", "multi_panel"] as const;
export type PackageKind = (typeof PACKAGE_KINDS)[number];

export const SHELTER_PHOTO_VIEWS = ["front", "side", "back", "panel", "night", "other"] as const;
export type ShelterPhotoView = (typeof SHELTER_PHOTO_VIEWS)[number];

export const ENQUIRY_STATUSES = ["new", "in_discussion", "pitched", "won", "lost", "closed"] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const BOOKING_STATUSES = ["confirmed", "completed", "cancelled"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PROPOSAL_STATUSES = ["draft", "sent", "accepted", "rejected"] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export const CLIENT_TAGS = ["agency", "direct", "retainer", "government", "prospect"] as const;
export type ClientTag = (typeof CLIENT_TAGS)[number];

export const STAFF_ROLES = ["admin", "sales", "viewer"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export interface AppSettings {
  id: number;
  company_name: string;
  tagline: string;
  phone: string;
  email: string;
  address: string;
  whatsapp_number: string;
  contact_person: string;
  contact_title: string;
  hero_image_url: string | null;
  default_gst_percent: number;
  global_discount_percent: number;
  proposal_terms: string;
  proposal_footer: string;
}

export interface HoardingPhoto {
  id: string;
  hoarding_id: string;
  storage_path: string;
  url: string;
  caption: string;
  sort_order: number;
  kind: PhotoKind;
}

export interface Hoarding {
  id: string;
  code: string;
  name: string;
  description: string;
  city: string;
  district: string;
  area: string;
  road: string;
  address: string;
  landmarks: string;
  visibility_notes: string;
  lat: number | null;
  lng: number | null;
  maps_url: string | null;
  width_ft: number;
  height_ft: number;
  area_sqft: number;
  illumination: string;
  lighting_timings: string;
  facing: string;
  monthly_price: number;
  gst_percent: number | null;
  discount_percent: number | null;
  campaign_price: number | null;
  other_charges: number | null;
  other_charges_note: string;
  additional_notes: string;
  permission_status: PermissionStatus;
  permission_number: string;
  permission_expiry: string | null;
  permission_verified_at: string | null;
  permission_verified_by: string | null;
  status: HoardingStatus;
  is_featured: boolean;
  is_published: boolean;
  archived_at: string | null;
  previous_codes: string[];
  created_at: string;
  updated_at: string;
}

export type HoardingWithPhotos = Hoarding & { hoarding_photos: HoardingPhoto[] };

export interface BusShelter {
  id: string;
  code: string;
  name: string;
  description: string;
  city: string;
  district: string;
  area: string;
  road: string;
  address: string;
  landmarks: string;
  route_info: string;
  facing: string;
  visibility_notes: string;
  lat: number | null;
  lng: number | null;
  maps_url: string | null;
  illumination: string;
  lighting_timings: string;
  front_width_ft: number | null;
  front_height_ft: number | null;
  side_width_ft: number | null;
  side_height_ft: number | null;
  back_width_ft: number | null;
  back_height_ft: number | null;
  monthly_price: number;
  other_charges: number | null;
  other_charges_note: string;
  additional_notes: string;
  permission_status: PermissionStatus;
  permission_number: string;
  permission_expiry: string | null;
  permission_verified_at: string | null;
  permission_verified_by: string | null;
  status: ShelterStatus;
  is_featured: boolean;
  is_published: boolean;
  archived_at: string | null;
  previous_codes: string[];
  created_at: string;
  updated_at: string;
}

export interface ShelterPanel {
  id: string;
  shelter_id: string;
  face: PanelFace;
  label: string;
  width_ft: number;
  height_ft: number;
  area_sqft: number;
  backlit: boolean;
  monthly_price: number;
  installation_charge: number | null;
  printing_charge: number | null;
  sold_individually: boolean;
  status: HoardingStatus;
  sort_order: number;
  archived_at: string | null;
}

export interface ShelterPackage {
  id: string;
  shelter_id: string;
  name: string;
  kind: PackageKind;
  description: string;
  monthly_price: number;
  installation_charge: number | null;
  printing_charge: number | null;
  sort_order: number;
  archived_at: string | null;
  /** Panel ids included in the package. */
  panel_ids: string[];
}

export interface BusShelterPhoto {
  id: string;
  shelter_id: string;
  panel_id: string | null;
  storage_path: string;
  url: string;
  caption: string;
  view: ShelterPhotoView;
  sort_order: number;
}

export type ShelterWithDetails = BusShelter & {
  shelter_panels: ShelterPanel[];
  shelter_packages: ShelterPackage[];
  bus_shelter_photos: BusShelterPhoto[];
};

export interface ExtraContact {
  name: string;
  phone: string;
  email: string;
  role: string;
}

export interface Client {
  id: string;
  company: string;
  brand: string;
  contact_name: string;
  phone: string;
  email: string;
  gstin: string;
  address: string;
  notes: string;
  tags: ClientTag[];
  extra_contacts: ExtraContact[];
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Enquiry {
  id: string;
  code: string;
  client_id: string | null;
  company: string;
  contact_name: string;
  phone: string;
  email: string;
  start_date: string | null;
  end_date: string | null;
  budget: number | null;
  requirements: string;
  status: EnquiryStatus;
  admin_notes: string;
  source: string;
  created_at: string;
}

export interface Booking {
  id: string;
  code: string;
  client_id: string;
  enquiry_id: string | null;
  proposal_id: string | null;
  status: BookingStatus;
  notes: string;
  total_amount: number;
  created_at: string;
}

export interface BookingHoarding {
  id: string;
  booking_id: string;
  hoarding_id: string;
  start_date: string;
  end_date: string;
  monthly_rate: number;
  is_active: boolean;
}

export interface Proposal {
  id: string;
  code: string;
  version: number;
  parent_id: string | null;
  client_id: string;
  enquiry_id: string | null;
  title: string;
  brief: string;
  notes: string;
  start_date: string;
  end_date: string;
  status: ProposalStatus;
  sent_at: string | null;
  created_at: string;
}

export interface ProposalItem {
  proposal_id: string;
  hoarding_id: string;
  monthly_rate: number;
  note: string;
  sort_order: number;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: StaffRole | null;
  created_at: string;
}

export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string };
