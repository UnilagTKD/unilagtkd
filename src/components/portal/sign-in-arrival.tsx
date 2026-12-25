"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { isTakenOver, openTakeover, subscribeToTakeover } from "./sign-in-takeover";

/** Opens the sign-in cover once the member has reached their dashboard. */
export function SignInArrival() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname !== "/dashboard") void openTakeover();
  }, [pathname]);
  return null;
}

/** True while the sign-in cover is still over the page. */
export function useTakenOver() {
  return useSyncExternalStore(subscribeToTakeover, isTakenOver, () => false);
}
