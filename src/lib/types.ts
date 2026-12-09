export const HOARDING_STATUSES = ["available", "booked", "temporarily_unavailable", "under_maintenance"] as const;
export type HoardingStatus = (typeof HOARDING_STATUSES)[number];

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
  facing: string;
  monthly_price: number;
  gst_percent: number | null;
  discount_percent: number | null;
  campaign_price: number | null;
  status: HoardingStatus;
  is_featured: boolean;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export type HoardingWithPhotos = Hoarding & { hoarding_photos: HoardingPhoto[] };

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
