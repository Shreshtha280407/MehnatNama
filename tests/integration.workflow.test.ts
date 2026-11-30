import { describe, expect, it } from "vitest";
import { createTestDB } from "@/lib/storage/db";
import { commitPendingAction, getPayerBalanceByName, listPayers, listWorkEntries } from "@/lib/storage/repository";
import { computePayerBalance, buildStatement } from "@/lib/money/ledger";
import { interpretTranscript } from "@/lib/interpretation/interpreter";
import { reduceSaveSucceeded, reduceTranscript } from "@/lib/conversation/stateMachine";
import { INITIAL_SNAPSHOT, type ConversationContext, type ConversationSnapshot } from "@/lib/conversation/types";
import type { MoneyTransaction, Payer, WorkEntry } from "@/types";

/**
 * Drives the exact same pipeline the UI uses (interpret -> reduce -> persist)
 * across a sequence of typed transcripts, carrying conversation state
 * (pendingAction, corrections) between calls exactly as the real
 * useConversationEngine hook carries it across renders. This is the full
 * "mandatory end-to-end scenario" from the product spec, run without any UI.
 */
function createWorkflowDriver(db: ReturnType<typeof createTestDB>) {
  let snapshot: ConversationSnapshot = INITIAL_SNAPSHOT;
  let payers: Payer[] = [];
  let workEntries: WorkEntry[] = [];
  let transactions: MoneyTransaction[] = [];

  async function refresh() {
    payers = await listPayers(db);
    workEntries = await listWorkEntries(db);
    transactions = (await db.transactions.toArray()) as MoneyTransaction[];
  }

  async function step(text: string) {
    await refresh();
    const interpretation = interpretTranscript(text, {
      knownPayers: payers,
      pendingAction: snapshot.pendingAction,
      referenceDate: new Date("2026-11-30T10:00:00"),
    });

    const mentionedPayer = interpretation.proposedFields.payerName
      ? payers.find(
          (p) => p.displayName.toLowerCase() === interpretation.proposedFields.payerName!.toLowerCase(),
        ) ?? null
      : null;

    const context: ConversationContext = {
      resolvedPayerBalance: mentionedPayer ? computePayerBalance(mentionedPayer, workEntries, transactions) : null,
      workHistory: workEntries.filter((e) => e.workDate === "2026-11-30"),
      statement: buildStatement(payers, workEntries, transactions, "2026-11-30T10:00:00.000Z"),
    };

    snapshot = reduceTranscript(snapshot, interpretation, context);

    if (snapshot.state === "SAVING" && snapshot.pendingAction) {
      const result = await commitPendingAction(db, snapshot.pendingAction, snapshot.pendingCorrections);
      await refresh();
      snapshot = reduceSaveSucceeded(snapshot, result.summary);
    }

    return { snapshot, payers, workEntries, transactions };
  }

  return { step };
}

describe("integration: full typed-input workflow (mandatory end-to-end scenario)", () => {
  it("reproduces the spec's worked example exactly", async () => {
    const db = createTestDB(`mehnatnama-integration-${Date.now()}`);
    const driver = createWorkflowDriver(db);

    const step1 = await driver.step(
      "Aaj Sharma Garments ke 18 pieces silai kiye, 22 rupaye per piece, 150 rupaye mil gaye.",
    );
    expect(step1.snapshot.state).toBe("AWAITING_CONFIRMATION");
    expect(step1.snapshot.assistantMessage).toContain("₹396");
    expect(step1.snapshot.assistantMessage).toContain("₹246");
    // Nothing persisted yet — confirmation has not happened.
    expect(await listWorkEntries(db)).toHaveLength(0);

    const step2 = await driver.step("18 nahi, 16 pieces the.");
    expect(step2.snapshot.state).toBe("AWAITING_CONFIRMATION");
    expect(step2.snapshot.assistantMessage).toContain("₹352");
    expect(step2.snapshot.assistantMessage).toContain("₹202");
    expect(await listWorkEntries(db)).toHaveLength(0);

    const step3 = await driver.step("Haan save karo.");
    expect(step3.snapshot.state).toBe("SUCCESS");
    const entries = await listWorkEntries(db);
    expect(entries).toHaveLength(1);
    expect(entries[0].quantity).toBe(16);
    expect(entries[0].grossEarnedPaise).toBe(35200);

    const balance = await getPayerBalanceByName(db, "Sharma Garments");
    expect(balance?.outstandingPaise).toBe(20200);

    const step4 = await driver.step("Sharma Garments se kitna baaki hai?");
    expect(step4.snapshot.queryAnswer).toContain("₹202");

    const step5 = await driver.step("Mera hisaab banao.");
    expect(step5.snapshot.queryAnswer).toContain("₹352");
    expect(step5.snapshot.queryAnswer).toContain("₹202");

    db.close();
  });

  it("a cancelled entry is never persisted", async () => {
    const db = createTestDB(`mehnatnama-integration-cancel-${Date.now()}`);
    const driver = createWorkflowDriver(db);
    await driver.step("Aaj Sharma Garments ke 18 pieces silai kiye, 22 rupaye per piece.");
    const { snapshot } = await driver.step("Nahi, cancel karo.");
    expect(snapshot.pendingAction).toBeNull();
    expect(await listWorkEntries(db)).toHaveLength(0);
    expect(await listPayers(db)).toHaveLength(0);
    db.close();
  });
});
