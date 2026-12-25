"use client";

import { SignInArrival } from "@/components/portal/sign-in-arrival";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="mx-auto max-w-lg px-4 py-16 text-center">
    {/* If the dashboard fails right after sign-in, uncover this message. */}
    <SignInArrival />
    <h1 className="text-2xl font-bold">Something went wrong</h1>
    <p className="mt-3 text-sm text-zinc-600">We couldn&apos;t complete this request. Please try again.</p>
    <button onClick={reset} className="ui-btn mt-6 bg-brand-blue px-6 py-2 text-white">Try again</button>
  </div>;
}
