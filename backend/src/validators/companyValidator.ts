
import { allowedCharacters } from "../constants/characters";
import { allowedRooms } from "../constants/rooms";
import { allowedApplicationTypes } from "../constants/applications";

import type {
    CreateCompanyInput,
    InitialApplication,
    ApplicationType
} from "../types/company";

type ValidationResult =
    | { success: true; data: CreateCompanyInput }
    | { success: false; message: string };

export function validateCompany(body: unknown): ValidationResult {

    // オブジェクトの確認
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

    // 企業名
    if (
        typeof input.name !== "string" ||
        !input.name.trim() ||
        input.name.trim().length > 200
    ) {
        return {
            success: false,
            message: "企業名は1〜200文字で入力してください"
        };
    }

    // キャラクター
    if (
        typeof input.characterId !== "string" ||
        !allowedCharacters.includes(input.characterId)
    ) {
        return {
            success: false,
            message: "キャラクターIDが不正です"
        };
    }

    // おへや
    if (
        input.roomCode != null &&
        (
            typeof input.roomCode !== "string" ||
            !allowedRooms.includes(input.roomCode)
        )
    ) {
        return {
            success: false,
            message: "おへやの指定が不正です"
        };
    }

    // 業界
    if (
        input.industry != null &&
        (
            typeof input.industry !== "string" ||
            input.industry.length > 100
        )
    ) {
        return {
            success: false,
            message: "業界は100文字以内で入力してください"
        };
    }

    // 職種
    if (
        input.jobType != null &&
        (
            typeof input.jobType !== "string" ||
            input.jobType.length > 100
        )
    ) {
        return {
            success: false,
            message: "職種は100文字以内で入力してください"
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

    // 企業URL
    if (input.websiteUrl != null) {
        try {
            if (
                typeof input.websiteUrl !== "string" ||
                input.websiteUrl.length > 2048
            ) {
                throw new Error();
            }

            const url = new URL(input.websiteUrl);

            if (
                url.protocol !== "https:" &&
                url.protocol !== "http:"
            ) {
                throw new Error();
            }

        } catch {
            return {
                success: false,
                message: "企業URLが不正です"
            };
        }
    }

    // 初回応募情報
    let initialApplication: InitialApplication | undefined;

    if (input.initialApplication !== undefined) {

        if (
            !input.initialApplication ||
            typeof input.initialApplication !== "object" ||
            Array.isArray(input.initialApplication)
        ) {
            return {
                success: false,
                message: "応募情報が不正です"
            };
        }

        const application =
            input.initialApplication as Record<string, unknown>;

        // 応募名
        if (
            typeof application.applicationLabel !== "string" ||
            !application.applicationLabel.trim() ||
            application.applicationLabel.trim().length > 100
        ) {
            return {
                success: false,
                message: "応募名は1〜100文字で入力してください"
            };
        }

        // 応募区分
        if (
            typeof application.applicationType !== "string" ||
            !allowedApplicationTypes.includes(
                application.applicationType
            )
        ) {
            return {
                success: false,
                message: "応募区分が不正です"
            };
        }

        // 応募日の形式
        if (
            typeof application.appliedOn !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(application.appliedOn)
        ) {
            return {
                success: false,
                message: "応募日の形式が不正です"
            };
        }

        // 実在する日付か確認
        const date = new Date(
            application.appliedOn + "T00:00:00Z"
        );

        if (
            Number.isNaN(date.getTime()) ||
            date.toISOString().slice(0, 10) !== application.appliedOn
        ) {
            return {
                success: false,
                message: "存在しない日付です"
            };
        }

        initialApplication = {
            applicationLabel: application.applicationLabel.trim(),
            applicationType: application.applicationType as ApplicationType,
            appliedOn: application.appliedOn
        };
    }

    // 検証済みのデータを返す
    return {
        success: true,
        data: {
            name: input.name.trim(),
            characterId: input.characterId,
            roomCode: input.roomCode ?? null,
            websiteUrl:
                typeof input.websiteUrl === "string"
                    ? input.websiteUrl.trim() || null
                    : null,
            industry: input.industry?.trim() || null,
            jobType: input.jobType?.trim() || null,
            memo: input.memo?.trim() || null,

            ...(initialApplication ? {
                initialApplication
            } : {})
        }
    };
}
