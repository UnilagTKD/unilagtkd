"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { placeGlide } from "@/components/portal/glide";
import { NavIcon, iconFor } from "@/components/portal/nav-icon";

export type DashboardNavLink = { href: string; label: string; badge?: number };

const GROUPS: { title: string; pages: string[] }[] = [
  { title: "Training", pages: ["attendance", "grading", "leave", "resources"] },
  { title: "Club", pages: ["payments", "membership-form", "messages"] },
  { title: "Account", pages: ["notifications", "settings", "bug-report"] },
];

function grouped(links: DashboardNavLink[]) {
  const page = (link: DashboardNavLink) => link.href.split("/")[2] ?? "";
  const known = new Set(GROUPS.flatMap((group) => group.pages));
  return [
    { title: "", links: links.filter((link) => !known.has(page(link))) },
    ...GROUPS.map((group) => ({ title: group.title, links: links.filter((link) => group.pages.includes(page(link))) })),
  ].filter((group) => group.links.length > 0);
}

/** The link for the page being viewed, or the one just pressed: the highlight
 * sets off at once instead of waiting for the server. */
export function useActiveLink(links: DashboardNavLink[]) {
  const pathname = usePathname().replace(/\/$/, "");
  const [pressed, setPressed] = useState<string | null>(null);
  const [seen, setSeen] = useState(pathname);
  if (seen !== pathname) { setSeen(pathname); setPressed(null); }
  const current = links.reduce<DashboardNavLink | undefined>((match, link) => {
    const matches = pathname === link.href || pathname.startsWith(`${link.href}/`);
    return matches && (!match || link.href.length > match.href.length) ? link : match;
  }, undefined);
  return {
    current,
    exact: pathname === current?.href,
    shown: pressed ?? current?.href,
    press(event: React.MouseEvent, href: string) {
      if (!event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) setPressed(href);
    },
  };
}

export function DashboardNavLinks({ links, className, onNavigate }: {
  links: DashboardNavLink[];
  className: string;
  onNavigate?: () => void;
}) {
  const { current, exact, shown, press } = useActiveLink(links);
  const root = useRef<HTMLElement>(null);
  const activePill = useRef<HTMLSpanElement>(null);
  const hoverPill = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const nav = root.current;
    const pill = activePill.current;
    if (!nav || !pill) return;
    const place = (instant: boolean) => {
      const link = nav.querySelector<HTMLElement>("[data-active]");
      if (link?.offsetParent) { placeGlide(pill, link, instant); nav.setAttribute("data-ready", ""); }
      else pill.removeAttribute("data-on");
    };
    place(false);
    // Also covers the phone sheet, where the nav has no size until it opens.
    let first = true;
    const observer = new ResizeObserver(() => { if (!first) place(true); first = false; });
    observer.observe(nav);
    return () => observer.disconnect();
  }, [shown]);

  return (
    <nav
      ref={root}
      aria-label="Dashboard"
      className={className}
    >
      <div
        className="ui-glide-group ui-nav-group space-y-5"
        onPointerOver={(event) => {
          if (event.pointerType !== "mouse" || !hoverPill.current) return;
          const link = (event.target as HTMLElement).closest<HTMLElement>("a");
          if (link) placeGlide(hoverPill.current, link);
        }}
        onPointerLeave={() => hoverPill.current?.removeAttribute("data-on")}
      >
        <span ref={hoverPill} aria-hidden className="ui-glide bg-white/12" />
        <span ref={activePill} aria-hidden className="ui-glide bg-brand-red" />
        {grouped(links).map((group) => (
          <div key={group.title} className="space-y-0.5">
            {group.title && <p className="px-3 pb-1 text-xs font-medium text-[#a9b2f5]">{group.title}</p>}
            {group.links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={(event) => { press(event, link.href); onNavigate?.(); }}
                aria-current={link === current ? (exact ? "page" : "location") : undefined}
                data-active={link.href === shown || undefined}
                className="ui-nav-link"
              >
                <NavIcon name={iconFor(link.href)} />
                <span className="min-w-0 flex-1 truncate">{link.label}</span>
                {!!link.badge && <span className="rounded-full bg-white px-1.5 text-xs font-bold leading-5 text-brand-blue tabular-nums"><span className="sr-only">, </span>{link.badge}<span className="sr-only"> unread</span></span>}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </nav>
  );
}
