import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BusFront,
  CalendarCheck,
  Eye,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Ruler,
  Signpost,
  UserRound,
} from "lucide-react";
import { HoardingCard } from "@/components/public/hoarding-card";
import { ShelterCard } from "@/components/public/shelter-card";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import { listHoardings } from "@/lib/data/hoardings";
import { getSettings } from "@/lib/data/settings";
import { listSheltersOrEmpty } from "@/lib/data/shelters";
import { SITE_URL } from "@/lib/env";
import { primaryPhoto } from "@/lib/hoarding-view";
import { shelterCoverPhoto, summariseShelter } from "@/lib/shelters";
import { whatsappLink } from "@/lib/whatsapp";

const WHY_US = [
  { icon: MapPin, title: "Strategic Goa locations", body: "Highways, beach belts, city junctions and tourist corridors chosen for footfall and dwell time." },
  { icon: Eye, title: "High-visibility sites", body: "Every site is surveyed for road visibility, approach distance and traffic direction." },
  { icon: CalendarCheck, title: "Live availability", body: "See what is free right now and plan campaigns with real booking windows — no back-and-forth." },
  { icon: Ruler, title: "Transparent pricing", body: "Sizes, monthly rates and GST shown upfront so you can plan within budget." },
  { icon: BadgeCheck, title: "End-to-end execution", body: "Printing, mounting, monitoring and proof-of-display handled by our local team." },
  { icon: MessageCircle, title: "Fast, personal response", body: "Enquire online or on WhatsApp and get a tailored proposal within one business day." },
];

export default async function HomePage() {
  const [settings, all, shelters] = await Promise.all([
    getSettings(),
    listHoardings(),
    listSheltersOrEmpty("home"),
  ]);
  const featuredShelters = shelters.filter((s) => s.is_featured).slice(0, 3);
  const featuredHoardings = all.filter((h) => h.is_featured);
  const featured = (featuredHoardings.length ? featuredHoardings : all).slice(0, 6 - featuredShelters.length);
  const heroImage = settings.hero_image_url || featured.map(primaryPhoto).find(Boolean);
  const available = all.filter((h) => h.status === "available").length;
  const availableShelters = shelters.filter((s) => summariseShelter(s).status === "available").length;
  const hoardingPhoto = [...featuredHoardings, ...all].map(primaryPhoto).find(Boolean);
  const shelterPhoto = [...featuredShelters, ...shelters].map(shelterCoverPhoto).find(Boolean);

  const categories = [
    {
      title: "Hoarding & Billboard Advertising",
      body: "Large-format sites on highways, airport routes, city junctions and commercial hubs across North and South Goa.",
      formats: ["Premium hoardings", "Highway billboards", "Airport-route hoardings", "City & commercial locations"],
      count: all.length ? `${all.length} hoarding${all.length === 1 ? "" : "s"} · ${available} available now` : "Listings coming soon",
      href: "/hoardings",
      cta: "Explore hoardings",
      photo: hoardingPhoto,
      icon: Signpost,
    },
    {
      title: "Bus Shelter & Bus Stop Advertising",
      body: "Street-level advertising where commuters wait every day. Each bus stop is offered as one package with front, side and back displays.",
      formats: ["Front displays", "Side displays", "Back panels", "Full shelter package"],
      count: shelters.length
        ? `${shelters.length} bus shelter${shelters.length === 1 ? "" : "s"} · ${availableShelters} available now`
        : "Listings coming soon",
      href: "/bus-shelter-advertising",
      cta: "Explore bus shelters",
      photo: shelterPhoto,
      icon: BusFront,
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: settings.company_name,
    description: settings.tagline,
    url: SITE_URL,
    telephone: settings.phone || undefined,
    email: settings.email || undefined,
    address: { "@type": "PostalAddress", streetAddress: settings.address, addressRegion: "Goa", addressCountry: "IN" },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className="relative isolate overflow-hidden bg-navy-950">
        {heroImage ? (
          <Image src={heroImage} alt="Billboard in Goa" fill priority sizes="100vw" className="-z-10 object-cover opacity-70" />
        ) : (
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_var(--color-navy-700),_var(--color-navy-950)_60%)]" />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950 via-navy-950/75 to-navy-950/20" />
        <div aria-hidden className="pointer-events-none absolute top-0 left-0 h-24 w-40 origin-top-left -translate-x-12 -translate-y-8 rotate-[-38deg] bg-gold-500" />
        <div className="container-page py-24 sm:py-32 lg:py-40">
          <div className="max-w-2xl animate-fade-up">
            <p className="eyebrow text-gold-500">{BRAND.tagline}</p>
            <h1 className="mt-5 font-display text-4xl leading-tight font-semibold text-white sm:text-6xl">
              Discover Prime Locations. Build Brand Visibility.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-navy-100">
              Premium hoardings, billboards and bus shelter advertising across North and South Goa — advertise with confidence.
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <ButtonLink href="/advertising-media" variant="gold" size="lg">
                Explore all advertising media <ArrowRight className="size-4" />
              </ButtonLink>
              <Link href="/hoardings" className={buttonClass("outline", "lg", "border-white/30 bg-white/5 text-white hover:bg-white/10")}>
                Hoardings
              </Link>
              <Link href="/bus-shelter-advertising" className={buttonClass("outline", "lg", "border-white/30 bg-white/5 text-white hover:bg-white/10")}>
                Bus shelters
              </Link>
            </div>
          </div>
          <dl className="mt-16 grid max-w-xl grid-cols-3 gap-6 border-t border-white/10 pt-8">
            {[
              { k: "Hoardings", v: all.length },
              shelters.length
                ? { k: "Bus shelters", v: shelters.length }
                : { k: "Districts", v: new Set(all.map((h) => h.district).filter(Boolean)).size },
              { k: "Spaces available", v: available + availableShelters },
            ].map((s) => (
              <div key={s.k}>
                <dt className="text-xs tracking-wide text-navy-300 uppercase">{s.k}</dt>
                <dd className="mt-1 font-display text-3xl text-white">{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="media" className="container-page pt-20">
        <div className="max-w-2xl">
          <p className="eyebrow">Advertising categories</p>
          <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Choose how you want to be seen</h2>
        </div>
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {categories.map(({ title, body, formats, count, href, cta, photo, icon: Icon }) => (
            <article key={href} className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-xl">
              <Link href={href} className="relative block aspect-[16/9] overflow-hidden bg-navy-900">
                {photo ? (
                  <Image src={photo} alt={title} fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover transition duration-500 group-hover:scale-105" />
                ) : (
                  <div className="flex h-full items-center justify-center bg-gradient-to-br from-navy-800 to-navy-950">
                    <Icon className="size-16 text-gold-500/70" />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/90 to-transparent p-5 pt-16">
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                    <Icon className="size-4 text-gold-500" /> {count}
                  </p>
                </div>
              </Link>
              <div className="flex flex-1 flex-col p-6">
                <h3 className="font-display text-2xl font-semibold text-navy-950">{title}</h3>
                <p className="mt-2 text-navy-600">{body}</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {formats.map((f) => (
                    <li key={f} className="rounded-full bg-navy-50 px-3 py-1 text-xs font-medium text-navy-700">{f}</li>
                  ))}
                </ul>
                <div className="mt-auto pt-6">
                  <ButtonLink href={href} variant="primary">
                    {cta} <ArrowRight className="size-4" />
                  </ButtonLink>
                </div>
              </div>
            </article>
          ))}
        </div>
        <div className="mt-8 flex flex-col items-center gap-2 text-center">
          <ButtonLink href="/advertising-media" variant="gold" size="lg">
            Explore all advertising media <ArrowRight className="size-4" />
          </ButtonLink>
          <p className="text-sm text-navy-500">See hoardings and bus shelters together, then combine them in one enquiry.</p>
        </div>
      </section>

      <section id="about" className="container-page pt-20">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <div>
            <p className="eyebrow">About {BRAND.name}</p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Your destination for premium outdoor advertising in Goa</h2>
          </div>
          <div className="space-y-4 text-navy-600">
            <p>
              We bring together quality hoardings, billboards, bus shelters and prime advertising locations in one platform, helping
              businesses find the right visibility for their brands.
            </p>
            <p>
              From high-traffic highways and prominent city locations to strategic airport routes, commercial destinations and bus
              shelter advertising spaces, {BRAND.name} makes discovering outdoor advertising across North and South Goa simple,
              convenient and professional.
            </p>
            <p>
              We focus on quality locations, transparent information, professionally managed advertising spaces and valid permissions
              for every listing, verified by our team.
            </p>
            <p className="font-display text-lg font-medium text-navy-900">{BRAND.slogan}</p>
          </div>
        </div>
      </section>

      <section className="container-page py-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow">Featured locations</p>
            <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">Premium sites, ready to book</h2>
          </div>
          <Link href="/advertising-media" className="inline-flex items-center gap-1 text-sm font-semibold text-navy-800 hover:text-gold-700">
            View all advertising media <ArrowRight className="size-4" />
          </Link>
        </div>
        {featured.length || featuredShelters.length ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((h) => (
              <HoardingCard key={h.id} hoarding={h} settings={settings} />
            ))}
            {featuredShelters.map((s) => (
              <ShelterCard key={s.id} shelter={s} />
            ))}
          </div>
        ) : (
          <p className="mt-10 text-navy-500">Our inventory is being updated. Please check back shortly or contact us directly.</p>
        )}
      </section>

      <section id="why-us" className="bg-navy-50/60 py-20">
        <div className="container-page">
          <p className="eyebrow">Why advertise with us</p>
          <h2 className="mt-2 max-w-2xl font-display text-3xl font-semibold sm:text-4xl">
            Goa&apos;s outdoor media partner for brands that want to be seen
          </h2>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_US.map(({ icon: Icon, title, body }) => (
              <div key={title} className="card p-6">
                <div className="grid size-11 place-items-center rounded-xl bg-navy-950 text-gold-500">
                  <Icon className="size-5" />
                </div>
                <h3 className="mt-5 font-display text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-navy-600">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="contact" className="container-page py-20">
        <div className="card grid gap-10 overflow-hidden p-8 sm:p-12 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Contact</p>
            <h2 className="mt-2 font-display text-3xl font-semibold">Plan your next campaign with us</h2>
            <p className="mt-4 text-navy-600">
              Shortlist hoardings and bus shelters, send an enquiry, and our team will share availability and a tailored proposal.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/enquiry" variant="primary">Send an enquiry</ButtonLink>
              {settings.whatsapp_number ? (
                <a
                  href={whatsappLink(settings.whatsapp_number, `Hello ${BRAND.name}, I'd like to discuss an outdoor advertising campaign in Goa.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClass("outline")}
                >
                  <MessageCircle className="size-4" /> WhatsApp
                </a>
              ) : null}
            </div>
          </div>
          <ul className="space-y-5 text-sm">
            {settings.contact_person ? (
              <li className="flex gap-3">
                <UserRound className="size-5 text-gold-600" />
                <span>
                  <span className="block font-medium">{settings.contact_person}</span>
                  {settings.contact_title ? <span className="block text-navy-500">{settings.contact_title}</span> : null}
                </span>
              </li>
            ) : null}
            {settings.phone ? (
              <li className="flex gap-3"><Phone className="size-5 text-gold-600" /><a href={`tel:${settings.phone}`} className="font-medium">{settings.phone}</a></li>
            ) : null}
            {settings.email ? (
              <li className="flex gap-3"><Mail className="size-5 text-gold-600" /><a href={`mailto:${settings.email}`} className="font-medium">{settings.email}</a></li>
            ) : null}
            <li className="flex gap-3"><MapPin className="size-5 text-gold-600" /><span className="font-medium whitespace-pre-line">{settings.address}</span></li>
          </ul>
        </div>
      </section>
    </>
  );
}
