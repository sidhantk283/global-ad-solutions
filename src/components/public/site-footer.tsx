import Link from "next/link";
import { Mail, MapPin, Phone, UserRound } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import type { AppSettings } from "@/lib/types";

export function SiteFooter({ settings }: { settings: AppSettings }) {
  return (
    <footer className="bg-navy-950 text-navy-200">
      <div className="container-page grid gap-10 py-14 md:grid-cols-3">
        <div>
          <Logo light className="h-12" />
          <p className="mt-4 max-w-xs text-sm text-navy-300">{settings.tagline}</p>
        </div>
        <div>
          <p className="eyebrow">Explore</p>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link href="/advertising-media" className="hover:text-white">All advertising media</Link></li>
            <li><Link href="/hoardings" className="hover:text-white">Hoardings & billboards</Link></li>
            <li><Link href="/bus-shelter-advertising" className="hover:text-white">Bus shelters</Link></li>
            <li><Link href="/advertising-media?available=1" className="hover:text-white">Available now</Link></li>
            <li><Link href="/advertising-media?view=map" className="hover:text-white">Map view</Link></li>
            <li><Link href="/#why-us" className="hover:text-white">Why advertise with us</Link></li>
            <li><Link href="/enquiry" className="hover:text-white">Submit an enquiry</Link></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow">Contact</p>
          <ul className="mt-4 space-y-3 text-sm">
            {settings.contact_person ? (
              <li className="flex items-center gap-2">
                <UserRound className="size-4 text-gold-500" />
                <span className="text-white">{settings.contact_person}</span>
                {settings.contact_title ? <span className="text-navy-400">· {settings.contact_title}</span> : null}
              </li>
            ) : null}
            {settings.phone ? (
              <li className="flex items-center gap-2"><Phone className="size-4 text-gold-500" /><a href={`tel:${settings.phone}`} className="hover:text-white">{settings.phone}</a></li>
            ) : null}
            {settings.email ? (
              <li className="flex items-center gap-2"><Mail className="size-4 text-gold-500" /><a href={`mailto:${settings.email}`} className="hover:text-white">{settings.email}</a></li>
            ) : null}
            <li className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 text-gold-500" /><span className="whitespace-pre-line">{settings.address}</span></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col justify-between gap-2 py-5 text-xs text-navy-400 sm:flex-row">
          <p>© {new Date().getFullYear()} {settings.company_name}. All rights reserved.</p>
          <Link href="/admin" className="hover:text-white">Staff login</Link>
        </div>
      </div>
    </footer>
  );
}
