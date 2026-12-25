"use client";

import { siteHref } from "@/lib/domains";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ClubLogo } from "@/components/club-logo";
import { NavIcon, iconFor } from "@/components/portal/nav-icon";
import { placeGlide } from "@/components/portal/glide";
import { DashboardNavLinks, useActiveLink, type DashboardNavLink } from "./nav-links";

/** What each role reaches for most, in order. The first four they have win. */
const PRIORITY = ["exco", "attendance", "grading", "payments", "messages", "notifications"];
const SHORT: Record<string, string> = { attendance: "Attendance", grading: "Grading", payments: "Payments", messages: "Messages", notifications: "Alerts", exco: "Office" };

export function DashboardMobileNav({ navLinks, email, role, signOutAction }: {
  navLinks: DashboardNavLink[];
  email: string;
  role: string;
  signOutAction: () => void;
}) {
  const sheet = useRef<HTMLDialogElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const drag = useRef<{ id: number; y: number; at: number } | null>(null);
  const { shown, press } = useActiveLink(navLinks);
  const page = (link: DashboardNavLink) => link.href.split("/")[2] ?? "";
  const tabs = [
    navLinks[0],
    ...PRIORITY.flatMap((name) => navLinks.slice(1).filter((link) => page(link) === name)).slice(0, 3),
  ];
  const onBar = tabs.some((tab) => tab.href === shown);

  useEffect(() => {
    const place = (instant: boolean) => {
      const target = bar.current?.querySelector<HTMLElement>("[data-active]");
      if (target?.offsetParent && pill.current) placeGlide(pill.current, target, instant);
    };
    place(false);
    const onResize = () => place(true);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [shown]);

  const close = () => sheet.current?.close();

  function endDrag(event: React.PointerEvent) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId || !sheet.current) return;
    drag.current = null;
    const distance = event.clientY - start.y;
    const velocity = distance / Math.max(1, event.timeStamp - start.at);
    sheet.current.removeAttribute("data-dragging");
    sheet.current.style.transform = "";
    if (distance > 120 || (distance > 12 && velocity > 0.4)) close();
  }

  return (
    <>
      <header className="flex h-14 items-center bg-brand-blue px-4 lg:hidden print:hidden">
        <Link href={siteHref("/")} className="flex items-center gap-2">
          <ClubLogo size={28} />
          <span className="text-sm font-semibold text-white">UNILAG TKD</span>
        </Link>
      </header>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/15 bg-brand-blue px-2 pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
        <div ref={bar} className="ui-glide-group grid py-1.5" style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}>
          <span ref={pill} aria-hidden className="ui-glide bg-brand-red" />
          {tabs.map((tab, index) => (
            <Link key={tab.href} href={tab.href} onClick={(event) => press(event, tab.href)} data-active={tab.href === shown || undefined} aria-current={tab.href === shown ? "page" : undefined}
              className="ui-nav-link min-h-12 flex-col justify-center gap-0.5 px-1 text-[0.6875rem] font-medium">
              <NavIcon name={iconFor(tab.href)} />
              <span className="max-w-full truncate">{index === 0 ? "Home" : SHORT[page(tab)] ?? tab.label}</span>
            </Link>
          ))}
          <button type="button" aria-haspopup="dialog" onClick={() => sheet.current?.showModal()} data-active={!onBar || undefined}
            className="ui-nav-link min-h-12 flex-col justify-center gap-0.5 px-1 text-[0.6875rem] font-medium">
            <NavIcon name="more" />
            Menu
          </button>
        </div>
      </div>

      <dialog
        ref={sheet}
        aria-label="Menu"
        className="ui-sheet lg:hidden"
        onClick={(event) => { if (event.target === sheet.current) close(); }}
      >
        <div
          className="flex-none cursor-grab touch-none px-5 pb-3 pt-2.5"
          onPointerDown={(event) => {
            if (drag.current || (event.target as HTMLElement).closest("button")) return;
            drag.current = { id: event.pointerId, y: event.clientY, at: event.timeStamp };
            event.currentTarget.setPointerCapture(event.pointerId);
            sheet.current?.setAttribute("data-dragging", "");
          }}
          onPointerMove={(event) => {
            if (drag.current?.id !== event.pointerId || !sheet.current) return;
            sheet.current.style.transform = `translateY(${Math.max(0, event.clientY - drag.current.y)}px)`;
          }}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <span aria-hidden className="mx-auto block h-1 w-10 rounded-full bg-white/40" />
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="min-w-0 text-sm"><span className="block truncate font-semibold">{email}</span><span className="capitalize text-[#d5daff]">{role}</span></p>
            <button type="button" onClick={close} className="ui-nav-link border border-white/30 text-sm font-medium">Close</button>
          </div>
        </div>
        <DashboardNavLinks links={navLinks} className="sidebar-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4 text-[0.9375rem] font-medium" onNavigate={close} />
        <div className="grid flex-none grid-cols-2 gap-2 border-t border-white/15 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-sm font-medium">
          <Link href={siteHref("/")} onClick={close} className="ui-nav-link justify-center border border-white/30">Back to site</Link>
          <form action={signOutAction}><button type="submit" className="ui-nav-link w-full justify-center border border-white/30">Sign out</button></form>
        </div>
      </dialog>
    </>
  );
}
