/**
 * Repository phase. Decision 0001 describes the verifier. It is not implemented.
 */
export const phase = "pre-alpha" as const;

export function phaseLabel(): typeof phase {
  return phase;
}
