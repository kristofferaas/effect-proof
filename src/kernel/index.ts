/**
 * Trusted kernel entry. Everything in this folder is trusted.
 * The CLI, the examples, and the tests are not.
 */

export { verify, refuse } from "./check.ts";
export {
  meaning,
  succeed,
  fail,
  errorTag,
  errorTags,
  showOutcome,
  showTags,
  SEMANTICS_VERSION,
  KERNEL_ASSUMPTION,
} from "./semantics.ts";
export { printReceipt, receiptData, receiptJson, buildReceipt } from "./receipt.ts";
export type { Receipt, ReceiptData, ProvenItem, WrongItem, Status } from "./receipt.ts";
export type { Outcome } from "./semantics.ts";
export type {
  Program,
  Term,
  Value,
  Spec,
  Claim,
  Expectation,
  Wf,
  WfError,
} from "./syntax.ts";
