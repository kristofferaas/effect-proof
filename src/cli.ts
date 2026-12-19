/**
 * Untrusted loader. Reads JSON files, asks the kernel to verify, prints the receipt.
 * It does not decide whether a claim holds.
 */

import fs from "node:fs";
import { printReceipt, receiptData, refuse, verify, type Receipt } from "./kernel/index.ts";

const TOYS: ReadonlyArray<readonly [string, string]> = [
  ["examples/always-ready.program.json", "examples/always-ready.claim.json"],
  ["examples/not-success.program.json", "examples/not-success.claim.json"],
  ["examples/timeout.program.json", "examples/timeout.claim.json"],
  ["examples/db-fail.program.json", "examples/db-fail.claim.json"],
];

const usage = "usage: npm run demo -- <program.json> <claim.json> [--json]";

function loadJson(file: string): { ok: true; value: unknown } | { ok: false; why: string } {
  let text: string;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : "could not read the file";
    return { ok: false, why: message };
  }
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch (err) {
    const message = err instanceof Error ? err.message : "invalid JSON";
    return { ok: false, why: message };
  }
}

function verifyPair(programPath: string, specPath: string): Receipt {
  const program = loadJson(programPath);
  const spec = loadJson(specPath);
  if (program.ok && spec.ok) {
    return verify({ program: program.value, spec: spec.value, programPath });
  }
  const wrong = [];
  if (!program.ok) {
    wrong.push({
      text: `could not load program ${programPath}`,
      why: `The kernel did not run. ${program.why}`,
    });
  }
  if (!spec.ok) {
    wrong.push({
      text: `could not load spec ${specPath}`,
      why: `The kernel did not run. ${spec.why}`,
    });
  }
  return refuse(programPath, wrong);
}

function pairsFrom(args: readonly string[]): ReadonlyArray<readonly [string, string]> | undefined {
  if (args.length % 2 !== 0) return undefined;
  const pairs: Array<readonly [string, string]> = [];
  for (let i = 0; i < args.length; i += 2) {
    const program = args[i];
    const spec = args[i + 1];
    if (program === undefined || spec === undefined) return undefined;
    pairs.push([program, spec]);
  }
  return pairs;
}

function printReceipts(receipts: readonly Receipt[], json: boolean): void {
  if (json) {
    const data = receipts.map((receipt) => receiptData(receipt));
    const payload = data.length === 1 ? data[0] : data;
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }
  process.stdout.write(receipts.map((receipt) => printReceipt(receipt)).join("\n"));
}

function main(): number {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const paths = args.filter((arg) => arg !== "--json");
  if (paths.some((arg) => arg.startsWith("-"))) {
    console.error(usage);
    return 2;
  }
  const canned = paths.length === 0;
  const pairs = canned ? TOYS : pairsFrom(paths);
  if (pairs === undefined) {
    console.error(usage);
    return 2;
  }
  const receipts = pairs.map(([programPath, specPath]) => verifyPair(programPath, specPath));
  printReceipts(receipts, json);
  if (canned) return 0;
  return receipts.every((receipt) => receipt.status === "verified") ? 0 : 1;
}

process.exitCode = main();
