/** Every account made by the demo seed uses this reserved address. */
const TEST_DOMAIN = "@demo.unilagtkd.example";

/**
 * True for a demo account on a live deployment, where it must not be usable.
 * ALLOW_DEMO_SEED marks an isolated test setup; never set it on the live site.
 */
export function isBlockedTestAccount(email: string): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_DEMO_SEED !== "true" &&
    email.toLowerCase().endsWith(TEST_DOMAIN)
  );
}
