/**
 * Trusted kernel. Renders a receipt. It does not decide whether a claim holds.
 * Plain text is what a person reads. JSON has the same fields.
 */

import { SEMANTICS_VERSION } from "./semantics.ts";

export type Status = "verified" | "tainted" | "rejected";

export type ProvenItem = {
  text: string;
  why: string;
};

export type WrongItem = {
  text: string;
  why: string;
  counterexample?: string;
};

export type Receipt = {
  status: Status;
  program: string;
  claims: string[];
  proven: ProvenItem[];
  assumed: string[];
  wrong: WrongItem[];
  semantics: string;
};

export function buildReceipt(fields: Omit<Receipt, "semantics">): Receipt {
  return {
    status: fields.status,
    program: fields.program,
    claims: fields.claims,
    proven: fields.proven,
    assumed: fields.assumed,
    wrong: fields.wrong,
    semantics: SEMANTICS_VERSION,
  };
}

export type ReceiptData = {
  status: Status;
  program: string;
  claims: string[];
  proven: ProvenItem[];
  assumed: string[];
  wrong: WrongItem[];
  semantics: string;
};

/** The JSON fields, in receipt order. No extra verdict channel. */
export function receiptData(receipt: Receipt): ReceiptData {
  return {
    status: receipt.status,
    program: receipt.program,
    claims: receipt.claims,
    proven: receipt.proven,
    assumed: receipt.assumed,
    wrong: receipt.wrong,
    semantics: receipt.semantics,
  };
}

export function receiptJson(receipt: Receipt): string {
  return `${JSON.stringify(receiptData(receipt), null, 2)}\n`;
}

function section(title: string, items: readonly string[]): string[] {
  const lines = [title];
  if (items.length === 0) {
    lines.push("  - (none)");
    return lines;
  }
  for (const item of items) {
    const parts = item.split("\n");
    lines.push(`  - ${parts[0] ?? ""}`);
    for (const rest of parts.slice(1)) lines.push(`    ${rest}`);
  }
  return lines;
}

function formatProven(item: ProvenItem): string {
  return `${item.text}\nwhy: ${item.why}`;
}

function formatWrong(item: WrongItem): string {
  const lines = [item.text, `why: ${item.why}`];
  if (item.counterexample !== undefined) lines.push(`counterexample: ${item.counterexample}`);
  return lines.join("\n");
}

export function printReceipt(receipt: Receipt): string {
  const lines = [
    `status: ${receipt.status}`,
    `program: ${receipt.program}`,
  ];
  if (receipt.claims.length === 0) lines.push("claim: (none)");
  else for (const claim of receipt.claims) lines.push(`claim: ${claim}`);
  lines.push(
    ...section("proven:", receipt.proven.map(formatProven)),
    ...section("assumed:", receipt.assumed),
    ...section("wrong:", receipt.wrong.map(formatWrong)),
  );
  return `${lines.join("\n")}\n`;
}
