import { z } from "zod";
import {
  CLIENT_TAGS,
  DISTRICTS,
  HOARDING_STATUSES,
  PACKAGE_KINDS,
  PANEL_FACES,
  PERMISSION_STATUSES,
  SHELTER_STATUSES,
} from "@/lib/types";

const optionalDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date")
  .or(z.literal(""))
  .transform((v) => v || null);

const optionalNumber = z
  .union([z.string(), z.number()])
  .transform((v) => (v === "" || v == null ? null : Number(v)))
  .refine((v) => v === null || (Number.isFinite(v) && v >= 0), "Enter a valid positive number");

const phone = z
  .string()
  .trim()
  .min(7, "Enter a valid phone number")
  .max(20, "Enter a valid phone number")
  .regex(/^[+\d][\d\s-]+$/, "Enter a valid phone number");

export const enquirySchema = z
  .object({
    company: z.string().trim().min(2, "Company / brand is required").max(200),
    contact_name: z.string().trim().min(2, "Contact name is required").max(200),
    phone,
    email: z.email("Enter a valid email").max(200),
    start_date: optionalDate,
    end_date: optionalDate,
    budget: optionalNumber,
    requirements: z.string().trim().max(4000).default(""),
    hoarding_ids: z.array(z.uuid()).max(50).default([]),
    shelter_ids: z.array(z.uuid()).max(50).default([]),
    panel_ids: z.array(z.uuid()).max(50).default([]),
    package_ids: z.array(z.uuid()).max(50).default([]),
    website: z.string().max(0).optional(), // honeypot
  })
  .refine((d) => !d.start_date || !d.end_date || d.end_date >= d.start_date, {
    message: "End date must be after start date",
    path: ["end_date"],
  })
  .refine((d) => d.hoarding_ids.length + d.shelter_ids.length + d.panel_ids.length + d.package_ids.length > 0, {
    message: "Select at least one advertising space",
    path: ["hoarding_ids"],
  })
  .refine((d) => d.hoarding_ids.length + d.shelter_ids.length + d.panel_ids.length + d.package_ids.length <= 50, {
    message: "Select at most 50 advertising spaces",
    path: ["hoarding_ids"],
  });

export type EnquiryInput = z.input<typeof enquirySchema>;

export const hoardingSchema = z.object({
  code: z.string().trim().max(30).regex(/^[A-Za-z0-9-]*$/, "Use letters, numbers and dashes only").default(""),
  name: z.string().trim().min(2, "Name is required").max(200),
  description: z.string().trim().max(4000).default(""),
  city: z.string().trim().max(100).default("Goa"),
  district: z.enum(DISTRICTS, "Select North Goa or South Goa"),
  area: z.string().trim().max(100).default(""),
  road: z.string().trim().max(200).default(""),
  address: z.string().trim().max(500).default(""),
  landmarks: z.string().trim().max(2000).default(""),
  visibility_notes: z.string().trim().max(2000).default(""),
  lat: optionalNumber.refine((v) => v === null || (v >= -90 && v <= 90), "Latitude must be between -90 and 90"),
  lng: optionalNumber.refine((v) => v === null || (v >= -180 && v <= 180), "Longitude must be between -180 and 180"),
  maps_url: z.url("Enter a valid URL").or(z.literal("")).transform((v) => v || null),
  width_ft: z.coerce.number().positive("Width must be greater than 0"),
  height_ft: z.coerce.number().positive("Height must be greater than 0"),
  illumination: z.string().trim().max(50).default("Non-lit"),
  lighting_timings: z.string().trim().max(100).default(""),
  facing: z.string().trim().max(100).default(""),
  monthly_price: z.coerce.number().min(0, "Price must be 0 or more"),
  gst_percent: optionalNumber,
  discount_percent: optionalNumber.refine((v) => v === null || v <= 100, "Discount must be 0–100"),
  campaign_price: optionalNumber.transform((v) => (v === 0 ? null : v)),
  other_charges: optionalNumber.optional().transform((v) => v || null),
  other_charges_note: z.string().trim().max(200).default(""),
  additional_notes: z.string().trim().max(2000).default(""),
  permission_status: z.enum(PERMISSION_STATUSES).default("not_recorded"),
  permission_number: z.string().trim().max(100).default(""),
  permission_expiry: optionalDate.optional().transform((v) => v ?? null),
  status: z.enum(HOARDING_STATUSES),
  is_featured: z.boolean().default(false),
  is_published: z.boolean().default(true),
});

const permissionFields = {
  permission_status: z.enum(PERMISSION_STATUSES).default("not_recorded"),
  permission_number: z.string().trim().max(100).default(""),
  permission_expiry: optionalDate.optional().transform((v) => v ?? null),
};

const optionalCharge = optionalNumber.optional().transform((v) => v || null);

const optionalSize = optionalNumber.refine((v) => v === null || v > 0, "Size must be greater than 0");

function pairedSize(
  data: { [k: string]: unknown },
  widthKey: string,
  heightKey: string,
  ctx: { addIssue: (issue: { code: "custom"; message: string; path: (string | number)[] }) => void },
  label: string,
) {
  const width = data[widthKey] as number | null;
  const height = data[heightKey] as number | null;
  if ((width === null) !== (height === null)) {
    ctx.addIssue({ code: "custom", message: `Enter both width and height for the ${label}, or leave both blank`, path: [heightKey] });
  }
}

export const busShelterSchema = z.object({
  code: z.string().trim().max(30).regex(/^[A-Za-z0-9-]*$/, "Use letters, numbers and dashes only").default(""),
  name: z.string().trim().min(2, "Bus stop name is required").max(200),
  description: z.string().trim().max(4000).default(""),
  city: z.string().trim().max(100).default("Goa"),
  district: z.enum(DISTRICTS, "Select North Goa or South Goa"),
  area: z.string().trim().max(100).default(""),
  road: z.string().trim().max(200).default(""),
  address: z.string().trim().max(500).default(""),
  landmarks: z.string().trim().max(2000).default(""),
  route_info: z.string().trim().max(1000).default(""),
  facing: z.string().trim().max(200).default(""),
  visibility_notes: z.string().trim().max(2000).default(""),
  lat: optionalNumber.refine((v) => v === null || (v >= -90 && v <= 90), "Latitude must be between -90 and 90"),
  lng: optionalNumber.refine((v) => v === null || (v >= -180 && v <= 180), "Longitude must be between -180 and 180"),
  maps_url: z.url("Enter a valid URL").or(z.literal("")).transform((v) => v || null),
  illumination: z.string().trim().max(50).default("Non-lit"),
  lighting_timings: z.string().trim().max(100).default(""),
  front_width_ft: optionalSize,
  front_height_ft: optionalSize,
  side_width_ft: optionalSize,
  side_height_ft: optionalSize,
  back_width_ft: optionalSize,
  back_height_ft: optionalSize,
  monthly_price: z.coerce.number().min(0, "Price must be 0 or more"),
  other_charges: optionalCharge,
  other_charges_note: z.string().trim().max(200).default(""),
  additional_notes: z.string().trim().max(2000).default(""),
  ...permissionFields,
  status: z.enum(SHELTER_STATUSES),
  is_featured: z.boolean().default(false),
  is_published: z.boolean().default(true),
}).refine((d) => (d.lat === null) === (d.lng === null), { message: "Enter both latitude and longitude, or neither", path: ["lng"] })
  .superRefine((d, ctx) => {
    pairedSize(d, "front_width_ft", "front_height_ft", ctx, "front display");
    pairedSize(d, "side_width_ft", "side_height_ft", ctx, "side display");
    pairedSize(d, "back_width_ft", "back_height_ft", ctx, "back panel");
  });

export const shelterPanelSchema = z.object({
  face: z.enum(PANEL_FACES),
  label: z.string().trim().max(60).default(""),
  width_ft: z.coerce.number().positive("Width must be greater than 0"),
  height_ft: z.coerce.number().positive("Height must be greater than 0"),
  backlit: z.boolean().default(false),
  monthly_price: z.coerce.number().min(0, "Price must be 0 or more"),
  installation_charge: optionalCharge,
  printing_charge: optionalCharge,
  sold_individually: z.boolean().default(true),
  status: z.enum(HOARDING_STATUSES),
});

export const shelterPackageSchema = z.object({
  name: z.string().trim().min(2, "Package name is required").max(120),
  kind: z.enum(PACKAGE_KINDS),
  description: z.string().trim().max(1000).default(""),
  monthly_price: z.coerce.number().min(0, "Price must be 0 or more"),
  installation_charge: optionalCharge,
  printing_charge: optionalCharge,
  panel_ids: z.array(z.uuid()).min(2, "A package needs at least two panels"),
});

export const clientSchema = z.object({
  company: z.string().trim().min(2, "Company is required").max(200),
  brand: z.string().trim().max(200).default(""),
  contact_name: z.string().trim().max(200).default(""),
  phone: z.string().trim().max(30).default(""),
  email: z.email("Enter a valid email").or(z.literal("")).default(""),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^$|^[0-9]{2}[A-Z0-9]{13}$/, "GSTIN should be 15 characters")
    .default(""),
  address: z.string().trim().max(1000).default(""),
  notes: z.string().trim().max(4000).default(""),
  tags: z.array(z.enum(CLIENT_TAGS)).default([]),
  extra_contacts: z
    .array(
      z.object({
        name: z.string().trim().max(200),
        phone: z.string().trim().max(30),
        email: z.string().trim().max(200),
        role: z.string().trim().max(100),
      }),
    )
    .default([]),
});

export const settingsSchema = z.object({
  company_name: z.string().trim().min(2).max(200),
  tagline: z.string().trim().max(300),
  phone: z.string().trim().max(30),
  email: z.email().or(z.literal("")),
  address: z.string().trim().max(500),
  whatsapp_number: z.string().trim().max(20).regex(/^[+\d\s-]*$/, "Digits only, with country code e.g. 917083375359"),
  contact_person: z.string().trim().max(120),
  contact_title: z.string().trim().max(120),
  hero_image_url: z.url().or(z.literal("")).transform((v) => v || null),
  default_gst_percent: z.coerce.number().min(0).max(100),
  global_discount_percent: z.coerce.number().min(0).max(100),
  proposal_terms: z.string().trim().max(4000),
  proposal_footer: z.string().trim().max(300),
});

export const proposalSchema = z
  .object({
    client_id: z.uuid("Select a client"),
    enquiry_id: z.uuid().nullable().default(null),
    title: z.string().trim().min(2, "Title is required").max(200),
    brief: z.string().trim().max(4000).default(""),
    notes: z.string().trim().max(4000).default(""),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Start date is required"),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "End date is required"),
    items: z
      .array(z.object({ hoarding_id: z.uuid(), monthly_rate: z.number().min(0), note: z.string().max(1000).default("") }))
      .min(1, "Select at least one hoarding"),
  })
  .refine((d) => d.end_date >= d.start_date, { message: "End date must be after start date", path: ["end_date"] });

export const bookingSchema = z.object({
  client_id: z.uuid("Select a client"),
  enquiry_id: z.uuid().nullable().default(null),
  proposal_id: z.uuid().nullable().default(null),
  notes: z.string().trim().max(4000).default(""),
  items: z
    .array(
      z
        .object({
          hoarding_id: z.uuid(),
          start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          monthly_rate: z.number().min(0),
        })
        .refine((i) => i.end_date >= i.start_date, "End date must be after start date"),
    )
    .min(1, "Add at least one hoarding"),
});

/** First field (in on-screen order) that has an error, so the form can focus it. */
export function firstInvalidField(errors: Record<string, string>, order: readonly string[]) {
  return order.find((key) => errors[key]) ?? null;
}

export function firstError(error: z.ZodError) {
  return error.issues[0]?.message ?? "Invalid input";
}

export function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}
