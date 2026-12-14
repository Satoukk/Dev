
import type {
    CreateSelectionStepInput
} from "../types/selectionStep";

type ValidationResult =
    | { success: true; data: CreateSelectionStepInput }
    | { success: false; message: string };

export function validateSelectionStep(
    body: unknown
): ValidationResult {

    if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
    ) {
        return {
            success: false,
            message: "リクエストデータが不正です"
        };
    }

    const input = body as Record<string, unknown>;

    // 選考ステップ名
    if (
        typeof input.stepName !== "string" ||
        !input.stepName.trim() ||
        input.stepName.trim().length > 100
    ) {
        return {
            success: false,
            message: "選考名は1〜100文字で入力してください"
        };
    }

    // 実施日
    if (input.performedOn != null) {

        if (
            typeof input.performedOn !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(input.performedOn)
        ) {
            return {
                success: false,
                message: "実施日の形式が不正です"
            };
        }

        const date = new Date(
            input.performedOn + "T00:00:00Z"
        );

        if (
            Number.isNaN(date.getTime()) ||
            date.toISOString().slice(0, 10) !== input.performedOn
        ) {
            return {
                success: false,
                message: "存在しない日付です"
            };
        }
    }

    // メモ
    if (
        input.memo != null &&
        (
            typeof input.memo !== "string" ||
            input.memo.length > 2000
        )
    ) {
        return {
            success: false,
            message: "メモは2000文字以内で入力してください"
        };
    }

    return {
        success: true,
        data: {
            stepName: input.stepName.trim(),

            performedOn:
                typeof input.performedOn === "string"
                    ? input.performedOn
                    : null,

            memo:
                typeof input.memo === "string"
                    ? input.memo.trim() || null
                    : null
        }
    };
}
