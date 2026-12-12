/**
 * effect-proof. Step 1 checks IR programs that are only Succeed or Fail.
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
