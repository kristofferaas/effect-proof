/**
 * Trusted kernel. Check one program against one spec and build a receipt.
 * Well-formedness runs first. Each claim is then one use of a meaning rule.
 */

import {
  buildReceipt,
  type ProvenItem,
  type Receipt,
  type WrongItem,
} from "./receipt.ts";
import {
  errorTags,
  KERNEL_ASSUMPTION,
  meaning,
  showOutcome,
  showTags,
} from "./semantics.ts";
import {
  checkProgram,
  checkSpec,
  samePath,
  sameValue,
  showTerm,
  showValue,
  type Expectation,
  type Program,
  type Spec,
} from "./syntax.ts";

export type VerifyInput = {
  /** Program JSON, not yet trusted. */
  program: unknown;
  /** Spec JSON, not yet trusted. */
  spec: unknown;
  /** Path of the program file this check was asked to read. */
  programPath: string;
};

type Judgment = {
  holds: boolean;
  why: string;
  counterexample?: string;
};

/**
 * A load failure from outside the kernel. Still a rejected receipt, so the
 * command never invents its own verdict.
 */
export function refuse(program: string, wrong: WrongItem[]): Receipt {
  return buildReceipt({
    status: "rejected",
    program,
    claims: [],
    proven: [],
    assumed: ["no meaning rule was applied"],
    wrong,
  });
}

export function verify(input: VerifyInput): Receipt {
  const program = checkProgram(input.program);
  const spec = checkSpec(input.spec);
  const errors: WrongItem[] = [];
  if (!program.ok) errors.push(...program.errors);
  if (!spec.ok) errors.push(...spec.errors);
  const claims = spec.ok ? spec.value.claims.map((claim) => claim.text) : [];
  if (!program.ok || !spec.ok) return refuseWith(input.programPath, claims, errors);
  if (!samePath(spec.value.program, input.programPath)) {
    return refuseWith(input.programPath, claims, [
      {
        text: `spec names ${spec.value.program}, not ${input.programPath}`,
        why: "The kernel only checks a claim against the program file the spec names. It does not apply a meaning rule to a different file.",
      },
    ]);
  }
  return checkClaims(program.value, spec.value, input.programPath);
}

function refuseWith(program: string, claims: string[], wrong: WrongItem[]): Receipt {
  return buildReceipt({
    status: "rejected",
    program,
    claims,
    proven: [],
    assumed: [KERNEL_ASSUMPTION],
    wrong,
  });
}

function judge(program: Program, expect: Expectation): Judgment {
  const outcome = meaning(program.body);
  const shownTerm = showTerm(program.body);
  const shownOutcome = showOutcome(outcome);
  const rule = outcome.kind === "success" ? "Succeed" : "Fail";
  const because =
    `By the ${rule} rule, ${program.name}'s body ${shownTerm} means outcome ${shownOutcome}`;
  const counterexample = `outcome ${shownOutcome}`;

  switch (expect.kind) {
    case "succeeds":
      if (outcome.kind === "success") {
        return { holds: true, why: `${because}, so the program succeeds.` };
      }
      return {
        holds: false,
        why: `${because}, so the program does not succeed.`,
        counterexample,
      };
    case "fails":
      if (outcome.kind === "failure") {
        return { holds: true, why: `${because}, so the program fails.` };
      }
      return {
        holds: false,
        why: `${because}, so the program does not fail.`,
        counterexample,
      };
    case "succeeds-with": {
      const wanted = showValue(expect.value);
      if (outcome.kind === "success" && sameValue(outcome.value, expect.value)) {
        return {
          holds: true,
          why: `${because}, which is the value the claim names (${wanted}).`,
        };
      }
      if (outcome.kind === "success") {
        return {
          holds: false,
          why: `${because}, which is not the value the claim names (${wanted}).`,
          counterexample,
        };
      }
      return {
        holds: false,
        why: `${because}, so there is no success value to match ${wanted}.`,
        counterexample,
      };
    }
    case "fails-with": {
      const wanted = showValue(expect.error);
      if (outcome.kind === "failure" && sameValue(outcome.error, expect.error)) {
        return {
          holds: true,
          why: `${because}, which is the error the claim names (${wanted}).`,
        };
      }
      if (outcome.kind === "failure") {
        return {
          holds: false,
          why: `${because}, which is not the error the claim names (${wanted}).`,
          counterexample,
        };
      }
      return {
        holds: false,
        why: `${because}, so there is no failure to match ${wanted}.`,
        counterexample,
      };
    }
    case "never-fails-with-tag": {
      const tags = errorTags(program.body);
      const shownTags = showTags(tags);
      const walked =
        `Walking ${program.name}'s body ${shownTerm} by the ${rule} rule finds possible error tags ${shownTags}`;
      if (!tags.includes(expect.tag)) {
        return {
          holds: true,
          why: `${walked}. ${expect.tag} is not among them, so the program never fails with tag ${expect.tag}.`,
        };
      }
      return {
        holds: false,
        why: `${walked}. The program can fail with tag ${expect.tag}.`,
        counterexample: `error tag ${expect.tag} from outcome ${shownOutcome}`,
      };
    }
  }
}

function checkClaims(program: Program, spec: Spec, programPath: string): Receipt {
  const proven: ProvenItem[] = [];
  const wrong: WrongItem[] = [];
  for (const claim of spec.claims) {
    const judgment = judge(program, claim.expect);
    if (judgment.holds) {
      proven.push({ text: claim.text, why: judgment.why });
    } else {
      const item: WrongItem = { text: claim.text, why: judgment.why };
      if (judgment.counterexample !== undefined) item.counterexample = judgment.counterexample;
      wrong.push(item);
    }
  }
  return buildReceipt({
    status: wrong.length === 0 ? "verified" : "rejected",
    program: programPath,
    claims: spec.claims.map((claim) => claim.text),
    proven,
    assumed: [KERNEL_ASSUMPTION],
    wrong,
  });
}
