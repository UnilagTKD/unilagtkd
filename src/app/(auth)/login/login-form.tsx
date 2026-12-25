"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Field, inputClass } from "@/components/form/fields";
import { PasswordInput } from "@/components/form/password-input";
import { loginAction } from "./actions";
import { isTakenOver, startTakeover } from "@/components/portal/sign-in-takeover";
import { LoginButton, type LoginStage } from "./login-button";

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

function MailIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-10 5L2 7" />
    </svg>
  );
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<LoginStage>("idle");
  const [home, setHome] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (stage !== "idle") return;
    setStage("checking");
    setError(null);

    // The short wait lets the button finish closing before it shows a result.
    const [result] = await Promise.all([
      loginAction(email, password).catch(() => ({
        ok: false as const,
        error: "Could not reach the server. Check your connection and try again.",
      })),
      wait(420),
    ]);

    if (result.ok) {
      setStage("welcome");
      setHome(result.home);
      const side = form.current?.closest<HTMLElement>("[data-login-side]");
      const button = form.current?.querySelector<HTMLElement>(".ui-login");
      if (side && button) await startTakeover(side, button, result.name);
      router.replace(result.home);
      // Still covered after this long means the page never arrived: load it plainly.
      await wait(12_000);
      if (isTakenOver() || window.location.pathname === "/login") window.location.assign(result.home);
      return;
    }

    setError(result.error);
    setStage("refused");
    await wait(780);
    setStage("idle");
    const field = form.current?.querySelector<HTMLInputElement>('input[autocomplete="current-password"]');
    field?.focus();
    field?.select();
  }

  return (
    <form
      ref={form}
      onSubmit={onSubmit}
      className="mt-8 space-y-5 rounded-2xl border border-black/10 bg-white p-6 shadow-sm sm:p-8"
    >
      <Field label="Email">
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-0 flex w-10 items-center justify-center text-zinc-400">
            <MailIcon />
          </span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${inputClass} pl-10`}
            placeholder="you@example.com"
          />
        </div>
      </Field>
      <Field label="Password">
        <PasswordInput
          value={password}
          onChange={setPassword}
          required
          withLockIcon
          autoComplete="current-password"
        />
      </Field>

      <div className="-mt-2 text-right">
        <Link
          href="/forgot-password"
          className="text-sm font-medium text-zinc-500 hover:text-brand-red hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      <LoginButton stage={stage} />
      {/* Loads the whole dashboard while the sign-in animation plays. */}
      {home && <Link href={home} prefetch aria-hidden tabIndex={-1} className="pointer-events-none fixed left-1/2 top-1/2 size-px opacity-0" />}

      {error && (
        <div role="alert" className="ui-panel flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-brand-red">
          <span aria-hidden="true">&#9888;</span>
          <span>{error}</span>
        </div>
      )}
    </form>
  );
}
