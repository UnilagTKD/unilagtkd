"use client";

import { useRef } from "react";
import { placeGlide } from "./glide";

/** Any group of `[data-glide]` children shares one highlight that follows the
 * mouse between them. Touch and keyboard users keep the plain focus styles. */
export function GlideGroup({ children, className = "", label }: {
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  const pill = useRef<HTMLSpanElement>(null);
  return (
    <nav
      aria-label={label}
      className={`ui-glide-group ${className}`}
      onPointerOver={(event) => {
        if (event.pointerType !== "mouse" || !pill.current) return;
        const target = (event.target as HTMLElement).closest<HTMLElement>("[data-glide]");
        if (target) placeGlide(pill.current, target);
      }}
      onPointerLeave={() => pill.current?.removeAttribute("data-on")}
    >
      {children}
      <span ref={pill} aria-hidden className="ui-glide -m-1.5 box-content rounded-3xl bg-[#d5d9f6] p-1.5" />
    </nav>
  );
}
