
import { allowedApplicationTypes } from "../constants/applications";

import type {
    CreateApplicationInput
} from "../types/application";

import type {
    ApplicationType
} from "../types/company";

type ValidationResult =
    | { success: true; data: CreateApplicationInput }
    | { success: false; message: string };

export function validateApplication(
    body: unknown
): ValidationResult {

    // オブジェクトか確認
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

    // 応募名
    if (
        typeof input.applicationLabel !== "string" ||
        !input.applicationLabel.trim() ||
        input.applicationLabel.trim().length > 100
    ) {
        return {
            success: false,
            message: "応募名は1〜100文字で入力してください"
        };
    }

    // 応募区分
    if (
        typeof input.applicationType !== "string" ||
        !allowedApplicationTypes.includes(input.applicationType)
    ) {
        return {
            success: false,
            message: "応募区分が不正です"
        };
    }

    // 応募職種
    if (
        input.positionName != null &&
        (
            typeof input.positionName !== "string" ||
            input.positionName.length > 100
        )
    ) {
        return {
            success: false,
            message: "応募職種は100文字以内で入力してください"
        };
    }

    // 応募日の形式
    if (
        typeof input.appliedOn !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(input.appliedOn)
    ) {
        return {
            success: false,
            message: "応募日の形式が不正です"
        };
    }

    // 実際に存在する日付か確認
    const date = new Date(
        input.appliedOn + "T00:00:00Z"
    );

    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== input.appliedOn
    ) {
        return {
            success: false,
            message: "存在しない日付です"
        };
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
            applicationLabel: input.applicationLabel.trim(),

            applicationType:
                input.applicationType as ApplicationType,

            positionName:
                typeof input.positionName === "string"
                    ? input.positionName.trim() || null
                    : null,

            appliedOn: input.appliedOn,

            memo:
                typeof input.memo === "string"
                    ? input.memo.trim() || null
                    : null
        }
    };
}
