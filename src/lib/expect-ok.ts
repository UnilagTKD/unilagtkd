/** Client side: turns a refused action back into an error so forms can catch it. */
export function expectOk<T extends { ok: true }>(result: T | { ok: false; error: string }): T {
  if (!result.ok) throw new Error((result as { error: string }).error);
  return result as T;
}
