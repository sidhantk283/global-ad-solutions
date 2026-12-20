"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BusFront,
  CalendarRange,
  FileText,
  Inbox,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Settings,
  Signpost,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { clsx } from "clsx";
import { LogoImage } from "@/components/brand/logo";
import { signOut } from "@/app/admin/login/actions";
import type { StaffRole } from "@/lib/types";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/hoardings", label: "Hoardings", icon: Signpost },
  { href: "/admin/bus-shelters", label: "Bus shelters", icon: BusFront },
  { href: "/admin/map", label: "Map", icon: MapIcon },
  { href: "/admin/enquiries", label: "Enquiries", icon: Inbox },
  { href: "/admin/clients", label: "Clients", icon: Users },
  { href: "/admin/proposals", label: "Pitch proposals", icon: FileText },
  { href: "/admin/bookings", label: "Bookings", icon: CalendarRange },
  { href: "/admin/settings", label: "Settings", icon: Settings, adminOnly: true },
  { href: "/admin/team", label: "Team", icon: UserCog, adminOnly: true },
];

export function AdminSidebar({ name, role, newEnquiries }: { name: string; role: StaffRole; newEnquiries: number }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav className="flex flex-1 flex-col gap-1">
      {NAV.filter((n) => !n.adminOnly || role === "admin").map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            className={clsx(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
              active ? "bg-white/10 text-white" : "text-navy-300 hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon className={clsx("size-4", active && "text-gold-500")} />
            <span className="flex-1">{label}</span>
            {href === "/admin/enquiries" && newEnquiries > 0 ? (
              <span className="rounded-full bg-gold-500 px-2 py-0.5 text-[10px] font-bold text-navy-950">{newEnquiries}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );

  const footer = (
    <div className="border-t border-white/10 pt-4">
      <p className="truncate text-sm font-medium text-white">{name}</p>
      <p className="text-xs text-navy-400 capitalize">{role}</p>
      <div className="mt-3 flex gap-2">
        <Link href="/" target="_blank" className="flex-1 rounded-md border border-white/10 px-2 py-1.5 text-center text-xs text-navy-200 hover:bg-white/5">
          View site
        </Link>
        <form action={signOut} className="flex-1">
          <button className="flex w-full items-center justify-center gap-1 rounded-md border border-white/10 px-2 py-1.5 text-xs text-navy-200 hover:bg-white/5">
            <LogOut className="size-3" /> Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      <div className="flex items-center justify-between bg-navy-950 px-4 py-3 lg:hidden">
        <Link href="/admin" className="flex items-center gap-3 text-white">
          <LogoImage light className="h-7" />
          <span className="text-[10px] tracking-[0.2em] text-gold-500 uppercase">Console</span>
        </Link>
        <button onClick={() => setOpen((v) => !v)} className="p-2 text-white" aria-label="Toggle navigation" aria-expanded={open}>
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open ? <div className="flex flex-col gap-4 bg-navy-950 px-4 pb-4 lg:hidden">{nav}{footer}</div> : null}

      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 bg-navy-950 p-5 lg:flex">
        <Link href="/admin" className="block text-white">
          <LogoImage light className="h-11" />
          <span className="mt-2 block text-[10px] tracking-[0.2em] text-gold-500 uppercase">Staff console</span>
        </Link>
        {nav}
        {footer}
      </aside>
    </>
  );
}
