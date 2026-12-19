/**
 * effect-proof. Checks IR programs that are only Succeed or Fail, including
 * the claim that a program never fails with a named error tag.
 * The trusted kernel lives in src/kernel. This module re-exports it.
 */

export const phase = "pre-alpha" as const;

export function phaseLabel(): typeof phase {
  return phase;
}

export {
  verify,
  refuse,
  printReceipt,
  receiptJson,
  meaning,
  SEMANTICS_VERSION,
  KERNEL_ASSUMPTION,
} from "./kernel/index.ts";
