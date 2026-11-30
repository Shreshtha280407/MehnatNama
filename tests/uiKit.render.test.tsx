import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Money } from "@/components/ui/money";
import { Chip } from "@/components/ui/chip";
import { EntryReview } from "@/components/capture/EntryReview";
import { reduceTranscript } from "@/lib/conversation/stateMachine";
import { INITIAL_SNAPSHOT, type ConversationContext } from "@/lib/conversation/types";
import type { InterpretationResult } from "@/lib/interpretation/types";

const EMPTY_CONTEXT: ConversationContext = {
  resolvedPayerBalance: null,
  workHistory: [],
  statement: null,
};

function result(overrides: Partial<InterpretationResult>): InterpretationResult {
  return {
    actionType: "UNKNOWN",
    proposedFields: {},
    missingFields: [],
    rawText: "",
    matchedPattern: "",
    ...overrides,
  };
}

describe("Money", () => {
  it("formats paise as en-IN rupees with tabular numerals", () => {
    render(<Money paise={39600} />);
    const el = screen.getByText("₹396");
    expect(el.className).toContain("tabular-money");
  });

  it("never uses a float — exact paise, not rounded rupees", () => {
    render(<Money paise={139} />);
    expect(screen.getByText("₹1.39")).toBeInTheDocument();
  });
});

describe("Chip", () => {
  it("always carries a visible text label, never colour/icon alone", () => {
    render(
      <Chip variant="warning" icon={<span aria-hidden="true">!</span>}>
        Not saved yet
      </Chip>,
    );
    expect(screen.getByText("Not saved yet")).toBeInTheDocument();
  });
});

describe("EntryReview", () => {
  it('shows a "Not saved yet" chip whenever a pending action exists', () => {
    const snapshot = reduceTranscript(
      INITIAL_SNAPSHOT,
      result({
        actionType: "CREATE_WORK_ENTRY",
        proposedFields: {
          payerName: "Sharma Garments",
          quantity: 18,
          ratePaise: 2200,
          workType: "Stitching",
          unit: "pieces",
          workDate: "2026-11-30",
        },
        missingFields: [],
      }),
      EMPTY_CONTEXT,
    );

    render(
      <EntryReview
        snapshot={snapshot}
        resolvedPayerBalance={null}
        lastTranscript={null}
        knownPayers={[]}
        onSubmit={vi.fn()}
        onDiscard={vi.fn()}
      />,
    );

    expect(screen.getByText("Not saved yet")).toBeInTheDocument();
    expect(screen.getByText("Save entry")).toBeInTheDocument();
  });
});
