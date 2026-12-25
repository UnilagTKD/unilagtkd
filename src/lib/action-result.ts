import type { z } from "zod";
import { validate } from "@/lib/validation/actions";

// Next.js hides the message of an error thrown from a Server Action in
// production, so a refusal the user needs to read has to be returned instead.

export type ActionResult<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

/** A refusal whose message is written for the person who caused it. */
export class ActionError extends Error {}

export function check<T>(schema: z.ZodType<T>, input: unknown): T {
  try {
    return validate(schema, input);
  } catch (error) {
    throw new ActionError(error instanceof Error ? error.message : "Check your input.");
  }
}

/** Runs an action body, returning refusals and letting real faults through. */
export async function toResult<T extends object = object>(
  body: () => Promise<T>
): Promise<ActionResult<T>> {
  try {
    return { ok: true, ...(await body()) };
  } catch (error) {
    if (error instanceof ActionError) return { ok: false, error: error.message };
    throw error;
  }
}
