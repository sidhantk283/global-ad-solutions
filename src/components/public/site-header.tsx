"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { clsx } from "clsx";
import { Logo } from "@/components/brand/logo";
import { isNavActive } from "@/lib/nav";
import { CartLink } from "./cart-button";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/advertising-media", label: "All media" },
  { href: "/hoardings", label: "Hoardings" },
  { href: "/bus-shelter-advertising", label: "Bus shelters" },
  { href: "/advertising-media?view=map", label: "Map" },
  { href: "/#contact", label: "Contact" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const view = useSearchParams().get("view");
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => isNavActive(href, pathname, view);

  return (
    <header className="sticky top-0 z-40 border-b border-navy-100/80 bg-white/90 backdrop-blur">
      <div className="container-page flex h-18 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={clsx(
                "rounded-md px-3 py-2 text-sm font-medium transition hover:text-navy-950",
                isActive(item.href) ? "text-navy-950" : "text-navy-500",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <CartLink />
          <button
            type="button"
            className="rounded-md p-2 text-navy-700 md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open ? (
        <nav className="border-t border-navy-100 bg-white md:hidden">
          <div className="container-page flex flex-col py-2">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={clsx("py-3 text-sm font-medium", isActive(item.href) ? "text-gold-600" : "text-navy-800")}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
