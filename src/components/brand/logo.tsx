import Image from "next/image";
import Link from "next/link";
import { clsx } from "clsx";
import { BRAND } from "@/lib/brand";

const BRAND_NAME = BRAND.name;

const LOGO_WIDTH = 800;
const LOGO_HEIGHT = 227;

/** Wordmark image. `light` = rendered on a dark background (white lettering). */
export function LogoImage({ light = false, className, priority }: { light?: boolean; className?: string; priority?: boolean }) {
  return (
    <Image
      src={light ? "/brand/logo-on-dark.png" : "/brand/logo-on-light.png"}
      alt={BRAND_NAME}
      width={LOGO_WIDTH}
      height={LOGO_HEIGHT}
      priority={priority}
      sizes="280px"
      className={clsx("w-auto max-w-full object-contain object-left", className ?? "h-10")}
    />
  );
}

export function Logo({ href = "/", light = false, className }: { href?: string; light?: boolean; className?: string }) {
  return (
    <Link href={href} className="flex items-center" aria-label={`${BRAND_NAME} home`}>
      <LogoImage light={light} className={className} priority />
    </Link>
  );
}
