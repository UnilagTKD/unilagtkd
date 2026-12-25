"use client";

import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

export function CheckMark() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="ui-btn-mark">
      <path d="m3 8.5 3.25 3.25L13 4.5" pathLength={1} fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** For "Download" and "Print": the arrow settles into its tray on hover. */
export function DownloadMark() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="h-[1.1em] w-[1.1em] flex-none" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 2.5v7M5 7l3 3 3-3" className="ui-drop" />
      <path d="M3 13.25h10" />
    </svg>
  );
}

/** Shows a loader only when the wait is noticeable, and a check while `saved`.
 * `busy` is picked up by itself inside a form that submits to a server action. */
export function Button({
  busy = false,
  saved = false,
  disabled,
  className = "",
  children,
  ...rest
}: ComponentProps<"button"> & { busy?: boolean; saved?: boolean }) {
  const { pending } = useFormStatus();
  const working = busy || (pending && rest.type !== "button");
  return (
    <button {...rest} disabled={disabled || working} aria-busy={working || undefined} className={`ui-btn ${className}`}>
      {working && <span aria-hidden className="ui-spinner" />}
      {saved && !working ? (
        <span role="status" className="ui-swap-in">
          <CheckMark /> Saved
        </span>
      ) : (
        children
      )}
    </button>
  );
}

const HOLD_MS = 1000;

/**
 * Only for what cannot be undone: publishing, deleting, money, final marks. It fills while held and acts only when
 * full, so a stray tap does nothing. Holding Enter or Space works too, and
 * screen readers, which cannot hold, press twice instead.
 */
export function HoldButton({
  onConfirm,
  busy = false,
  busyLabel = "Working...",
  disabled,
  className = "ui-btn-primary px-4 py-2 text-sm",
  children,
}: {
  onConfirm: () => unknown;
  busy?: boolean;
  busyLabel?: string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const timer = useRef<number | undefined>(undefined);
  const [state, setState] = useState<"idle" | "holding" | "early" | "armed" | "running">("idle");
  const [failed, setFailed] = useState(false);
  const working = busy || state === "running";

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function run() {
    window.clearTimeout(timer.current);
    setState("running");
    try {
      await onConfirm();
    } catch {
      setFailed(true);
    } finally {
      setState("idle");
    }
  }

  function start(button: HTMLButtonElement) {
    if (working || state === "holding") return;
    setFailed(false);
    if (button.form && !button.form.reportValidity()) return;
    window.clearTimeout(timer.current);
    setState("holding");
    timer.current = window.setTimeout(run, HOLD_MS);
  }

  function release() {
    if (state !== "holding") return;
    window.clearTimeout(timer.current);
    setState("early");
    timer.current = window.setTimeout(() => setState("idle"), 1600);
  }

  const isHoldKey = (key: string) => key === "Enter" || key === " ";
  const message = working
    ? busyLabel
    : state === "holding"
      ? "Keep holding"
      : state === "early"
        ? "Hold longer"
        : state === "armed"
          ? "Press again to confirm"
          : null;

  return (
    <>
      <button
        type="button"
        disabled={disabled || working}
        aria-busy={working || undefined}
        title="Press and hold"
        data-state={state}
        style={{ "--hold": `${HOLD_MS}ms` } as React.CSSProperties}
        className={`ui-btn ui-hold ${className}`}
        onPointerDown={(event) => {
          if (event.button === 0) start(event.currentTarget);
        }}
        onPointerUp={release}
        onPointerLeave={release}
        onPointerCancel={release}
        onBlur={release}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (!isHoldKey(event.key)) return;
          event.preventDefault();
          if (!event.repeat) start(event.currentTarget);
        }}
        onKeyUp={(event) => {
          if (!isHoldKey(event.key)) return;
          event.preventDefault();
          release();
        }}
        onClick={(event) => {
          // Only assistive technology clicks without a pointer or a key press.
          if (event.detail !== 0 || state === "holding") return;
          if (state === "armed") void run();
          else if (!event.currentTarget.form || event.currentTarget.form.reportValidity()) setState("armed");
        }}
      >
        <span aria-hidden className="ui-hold-fill" />
        <span className="ui-hold-face">
          {/* Both texts share one cell, so the button never changes size mid-hold. */}
          <span className={message ? "invisible" : undefined}>{children}</span>
          <span aria-live="polite" className="inline-flex items-center gap-[0.4rem]">
            {working && <span aria-hidden className="ui-spinner" />}
            {message}
          </span>
        </span>
      </button>
      {failed && (
        <span role="alert" className="text-xs text-red-700">
          That did not go through. Try again.
        </span>
      )}
    </>
  );
}
