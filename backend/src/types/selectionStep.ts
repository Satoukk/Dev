export type SelectionStepResult =
    "pending" | "passed" | "failed";

export type CreateSelectionStepInput = {
    stepName: string;
    performedOn: string | null;
    memo: string | null;
};