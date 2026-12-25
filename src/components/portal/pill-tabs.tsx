"use client";

import Link from "next/link";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

export type PillItem = { id: string; label: string; count?: number; href?: string };

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function Face({ item }: { item: PillItem }) {
  return <>{item.label}{item.count ? <span className="ui-tab-count">{item.count}</span> : null}</>;
}

/** The tab strip. A second, highlighted copy of the row sits on top and is
 * clipped to the active tab, so text and background change colour together. */
export function PillBar({ items, active, label, onSelect, panelId }: {
  items: PillItem[];
  active: string;
  label: string;
  onSelect?: (id: string) => void;
  panelId?: (id: string) => string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const viaKeyboard = useRef(false);

  useIsoLayoutEffect(() => {
    const root = track.current;
    if (!root) return;
    const place = (instant: boolean) => {
      const tab = root.querySelector<HTMLElement>(".ui-tabs-row [data-active]");
      if (!tab || !copy.current || !root.offsetWidth) return;
      root.toggleAttribute("data-instant", instant);
      const top = tab.offsetTop;
      const right = root.offsetWidth - tab.offsetLeft - tab.offsetWidth;
      copy.current.style.clipPath = `inset(${top}px ${right}px ${top}px ${tab.offsetLeft}px round 999px)`;
      root.setAttribute("data-ready", "");
    };
    const first = !root.hasAttribute("data-ready");
    place(first || viaKeyboard.current);
    viaKeyboard.current = false;
    if (!first) {
      const tab = root.querySelector<HTMLElement>(".ui-tabs-row [data-active]");
      const scroller = root.parentElement;
      if (tab && scroller) scroller.scrollTo({ left: tab.offsetLeft - (scroller.clientWidth - tab.offsetWidth) / 2, behavior: "smooth" });
    }
    let seen = false;
    const observer = new ResizeObserver(() => { if (seen) place(true); seen = true; });
    observer.observe(root);
    return () => observer.disconnect();
  }, [active, items.length]);

  function onKeyDown(event: React.KeyboardEvent) {
    if (!onSelect) return;
    const index = items.findIndex((item) => item.id === active);
    const next = event.key === "ArrowRight" ? index + 1 : event.key === "ArrowLeft" ? index - 1
      : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : null;
    if (next === null) return;
    event.preventDefault();
    viaKeyboard.current = true;
    const target = items[(next + items.length) % items.length];
    onSelect(target.id);
    track.current?.querySelector<HTMLElement>(`[data-tab="${target.id}"]`)?.focus();
  }

  const row = items.map((item) => {
    const on = item.id === active;
    if (item.href) {
      return <Link key={item.id} href={item.href} scroll={false} aria-current={on ? "page" : undefined} data-active={on || undefined} className="ui-tab"><Face item={item} /></Link>;
    }
    return (
      <button key={item.id} type="button" role="tab" id={panelId && `${panelId(item.id)}-tab`} aria-selected={on} aria-controls={panelId?.(item.id)}
        tabIndex={on ? 0 : -1} data-tab={item.id} data-active={on || undefined} onClick={() => onSelect?.(item.id)} className="ui-tab">
        <Face item={item} />
      </button>
    );
  });

  return (
    <div className="ui-tabs w-fit print:hidden">
      <div ref={track} className="ui-tabs-track">
        {onSelect
          ? <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="ui-tabs-row">{row}</div>
          : <nav aria-label={label} className="ui-tabs-row">{row}</nav>}
        <div ref={copy} aria-hidden className="ui-tabs-copy"><div className="ui-tabs-row">
          {items.map((item) => <span key={item.id} className="ui-tab"><Face item={item} /></span>)}
        </div></div>
      </div>
    </div>
  );
}

/** Tabs whose panels stay mounted, so half-filled forms survive switching. A
 * link to an element inside a hidden panel (`#accounts`) opens that panel. */
export function PillTabs({ tabs, label }: { tabs: (PillItem & { panel: React.ReactNode })[]; label: string }) {
  const [chosen, setActive] = useState(tabs[0]?.id ?? "");
  const active = tabs.some((tab) => tab.id === chosen) ? chosen : tabs[0]?.id ?? "";
  const base = useId();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function openHash() {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const target = id ? document.getElementById(id) : null;
      const panel = target?.closest<HTMLElement>("[data-panel]");
      if (!target || !panel || !root.current?.contains(panel)) return;
      setActive(panel.dataset.panel!);
      // After the panel has rendered, and after the router's own scroll handling.
      window.setTimeout(() => target.scrollIntoView({ block: "start" }), 120);
    }
    openHash();
    window.addEventListener("hashchange", openHash);
    return () => window.removeEventListener("hashchange", openHash);
  }, []);

  if (tabs.length === 0) return null;
  return (
    <div ref={root} className="space-y-4">
      {tabs.length > 1 && <PillBar items={tabs} active={active} label={label} onSelect={setActive} panelId={(id) => `${base}-${id}`} />}
      {tabs.map((tab) => (
        <div key={tab.id} id={`${base}-${tab.id}`} role={tabs.length > 1 ? "tabpanel" : undefined} aria-labelledby={tabs.length > 1 ? `${base}-${tab.id}-tab` : undefined}
          data-panel={tab.id} hidden={tab.id !== active} className="ui-panel space-y-6">
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
