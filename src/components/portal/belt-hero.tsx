"use client";

import { useEffect, useRef } from "react";
import type { BeltId } from "@/lib/grading";

const TAIL_REST = 21;

function Tail() {
  return (
    <>
      <rect x="-19" y="0" width="38" height="100" rx="3" fill="var(--belt)" stroke="var(--belt-edge)" />
      {[-11, -3.5, 3.5, 11].map((x) => <line key={x} x1={x} x2={x} y1="2" y2="98" stroke="var(--belt-stitch)" />)}
    </>
  );
}

/** A dobok with the member's own belt tied across it. Brushing past the belt or
 * tapping it swings the tails on a damped spring; the loop sleeps at rest. */
export function BeltHero({ belt, danBars = 0, senior = false, children }: { belt: BeltId; danBars?: number; senior?: boolean; children: React.ReactNode }) {
  const left = useRef<SVGGElement>(null);
  const right = useRef<SVGGElement>(null);
  const push = useRef<(force: number) => void>(() => {});

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let angle = 0, velocity = 0, frame = 0, last = 0;
    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      velocity += (-90 * angle - 4.5 * velocity) * dt;
      angle += velocity * dt;
      left.current?.setAttribute("transform", `translate(92 52) rotate(${TAIL_REST + angle})`);
      right.current?.setAttribute("transform", `translate(108 52) rotate(${-TAIL_REST + angle * 0.82})`);
      frame = Math.abs(angle) + Math.abs(velocity) > 0.08 ? requestAnimationFrame(step) : 0;
    };
    push.current = (force) => {
      velocity = Math.max(-190, Math.min(190, velocity + force));
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
    };
    return () => cancelAnimationFrame(frame);
  }, []);

  const collar = belt === "black" ? "#17171a" : "#d9dbe6";
  return (
    <div
      data-belt={belt}
      className="ui-dobok min-h-[19rem] sm:min-h-[20rem]"
      onPointerMove={(event) => { if (event.pointerType === "mouse") push.current(-event.movementX * 1.6); }}
      onPointerDown={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        push.current(event.clientX - box.left > box.width / 2 ? 120 : -120);
      }}
    >
      {/* Crossed jacket lapels, meeting at the knot. */}
      <svg aria-hidden viewBox="0 0 300 180" preserveAspectRatio="none" className="absolute right-0 top-0 hidden h-[calc(100%-8.5rem)] w-[24rem] sm:block">
        <path d="M60 0 L165 180 M300 0 L165 180" stroke={collar} strokeWidth="14" fill="none" vectorEffect="non-scaling-stroke" />
        <path d="M60 0 L165 180 M300 0 L165 180" stroke="rgb(10 18 104 / 0.12)" strokeWidth="1" fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="relative z-10 max-w-md p-6 pb-44 sm:p-8 sm:pb-44">{children}</div>
      <div aria-hidden className="ui-belt-band bottom-[5.5rem]" />
      <svg aria-hidden viewBox="0 0 200 170" className="absolute bottom-[-0.85rem] right-4 h-[10.6rem] w-[12.5rem] sm:right-[4.6rem]">
        <g ref={left} transform={`translate(92 52) rotate(${TAIL_REST})`}><Tail /></g>
        <g ref={right} transform={`translate(108 52) rotate(${-TAIL_REST})`}>
          <Tail />
          {senior && <rect x="-19" y="70" width="38" height="13" fill="#fff" stroke="var(--belt-edge)" />}
          {Array.from({ length: Math.min(danBars, 9) }, (_, i) => <rect key={i} x="-18" y={88 - i * 7} width="36" height="3" fill="#e2b13c" />)}
        </g>
        <path d="M66 30 Q100 16 134 30 L128 68 Q100 80 72 68 Z" fill="var(--belt)" stroke="var(--belt-edge)" strokeWidth="1.25" />
        <path d="M71 41 Q100 30 129 41 M72 50 Q100 41 128 50 M73 59 Q100 53 127 59" fill="none" stroke="var(--belt-stitch)" />
      </svg>
    </div>
  );
}
