export type LoginStage = "idle" | "checking" | "welcome" | "refused";

const SPOKEN: Record<LoginStage, string> = {
  idle: "",
  checking: "Checking your details",
  welcome: "Signed in. Opening your dashboard",
  refused: "Sign in failed",
};

/** Log In closes into a circle that loads, then becomes a check or a cross.
 * After a cross it opens again into the full button. */
export function LoginButton({ stage }: { stage: LoginStage }) {
  return (
    <>
      <button type="submit" disabled={stage !== "idle"} data-stage={stage} className="ui-login">
        <span className="ui-login-label">Log In</span>
        <svg aria-hidden viewBox="0 0 44 44" className="ui-login-mark" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <circle className="ui-login-ring" cx="22" cy="22" r="13" pathLength={1} strokeWidth="3" />
          <path className="ui-login-check" d="m15.5 22.5 4.5 4.5 9-10" pathLength={1} strokeWidth="3.25" />
          <path className="ui-login-cross" d="m17 17 10 10M27 17 17 27" pathLength={1} strokeWidth="3.25" />
        </svg>
      </button>
      <span role="status" className="sr-only">
        {SPOKEN[stage]}
      </span>
    </>
  );
}
