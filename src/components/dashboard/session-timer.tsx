"use client";
import { useEffect, useRef, useState } from "react";

export function SessionTimer({ signOutAction }: { signOutAction: () => Promise<void> }) {
  const [remaining, setRemaining] = useState(900);
  const signOutActionRef = useRef(signOutAction);
  useEffect(() => {
    let deadline = Date.now() + 900_000;
    let leaving = false;
    const activity = () => {
      if (!leaving && Date.now() < deadline) deadline = Date.now() + 900_000;
    };
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds && !leaving) {
        leaving = true;
        void signOutActionRef.current();
      }
    };
    const events = [
      "pointerdown",
      "pointermove",
      "keydown",
      "input",
      "scroll",
      "wheel",
      "touchstart",
    ];
    events.forEach(event => window.addEventListener(event, activity, { passive: true }));
    const timer = window.setInterval(tick, 1000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      events.forEach(event => window.removeEventListener(event, activity));
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return <div className={`rounded-full border px-3 py-1.5 text-xs transition-colors duration-200 print:hidden ${remaining <= 120 ? "border-red-300 bg-red-50 text-red-800" : "border-(--ui-line) bg-white text-zinc-600"}`} role="timer" aria-label="Inactivity logout countdown" title="You are signed out after 15 minutes without activity. Using the page resets this.">{remaining <= 120 ? "Still there? Signing out in " : "Auto sign-out "}<strong className="tabular-nums">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</strong></div>;
}
