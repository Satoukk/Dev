
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import {
    ArrowLeft,
    Pencil,
    Plus,
    ChevronRight,
    CheckCircle,
    XCircle,
    Circle,
    Clock
} from "lucide-react";

import { getIdToken } from "../auth/authService";
import styles from "../css/CompanyDetail.module.css";

// 企業情報の型
type CompanyDetailData = {
    id: string;
    name: string;
    character_id: string;
    industry: string | null;
    job_type: string | null;
    room_code: string | null;
    website_url: string | null;
    memo: string | null;
    status: string | null;
};

// 応募情報の型
type Application = {
    id: string;
    company_id: string;
    application_label: string;
    application_type: string;
    position_name: string | null;
    applied_on: string;
    status: string;
    ended_on: string | null;
    memo: string | null;
    created_at: string;
    updated_at: string;
};

// 選考ステップの型
type SelectionStep = {
    id: string;
    application_id: string;
    step_name: string;
    sort_order: number;
    result: string | null;
    performed_on: string | null;
    result_on: string | null;
    questions_text: string | null;
    answers_text: string | null;
    memo: string | null;
};

// ステータスの表示名
const statusLabels: Record<string, string> = {
    in_progress: "選考中",
    offered: "内定",
    rejected: "不採用",
    withdrawn: "辞退",
    not_applied: "未応募"
};

// おへやの表示名
const roomLabels: Record<string, string> = {
    first_choice: "第一志望",
    second_choice: "第二志望",
    interested: "興味あり",
    applied: "応募済み"
};

// キャラクター
const characterIcons: Record<string, string> = {
    chick: "🐥",
    cat: "🐱",
    dog: "🐶",
    rabbit: "🐰",
    bear: "🐻",
    panda: "🐼",
    fox: "🦊",
    penguin: "🐧"
};

// 応募区分
const applicationTypeLabels: Record<string, string> = {
    main: "本選考",
    internship: "インターンシップ",
    other: "その他"
};

// 選考結果
const stepResultLabels: Record<string, string> = {
    passed: "通過",
    failed: "不通過",
    pending: "結果待ち"
};

export default function CompanyDetail() {

    const { id } = useParams();
    const navigate = useNavigate();

    // State
    const [company, setCompany] =
        useState<CompanyDetailData | null>(null);

    const [applications, setApplications] =
        useState<Application[]>([]);

    const [selectionSteps, setSelectionSteps] =
        useState<Record<string, SelectionStep[]>>({});

    const [loading, setLoading] =
        useState(true);

    const [errorMessage, setErrorMessage] =
        useState("");

    // データ取得
    useEffect(() => {

        if (!id) {
            setErrorMessage("企業IDが取得できません");
            setLoading(false);
            return;
        }

        const controller = new AbortController();

        const getCompanyDetail = async () => {

            setLoading(true);
            setErrorMessage("");

            try {

                const token = await getIdToken();

                const options = {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    signal: controller.signal
                };

                // 企業情報と応募情報を並行取得
                const [
                    companyResponse,
                    applicationsResponse
                ] = await Promise.all([

                    fetch(
                        `/api/v1/companies/${id}`,
                        options
                    ),

                    fetch(
                        `/api/v1/companies/${id}/applications`,
                        options
                    )

                ]);

                if (!companyResponse.ok) {
                    throw new Error(
                        "企業情報の取得に失敗しました"
                    );
                }

                if (!applicationsResponse.ok) {
                    throw new Error(
                        "応募情報の取得に失敗しました"
                    );
                }

                const companyResult =
                    await companyResponse.json();

                const applicationsResult =
                    await applicationsResponse.json();

                const applicationList: Application[] =
                    applicationsResult.data;

                // 応募ごとに選考ステップを取得
                const stepEntries = await Promise.all(

                    applicationList.map(async (application) => {

                        const response = await fetch(
                            `/api/v1/applications/${application.id}/steps`,
                            options
                        );

                        if (!response.ok) {
                            throw new Error(
                                "選考ステップの取得に失敗しました"
                            );
                        }

                        const result = await response.json();

                        return [
                            application.id,
                            result.data as SelectionStep[]
                        ] as const;

                    })

                );

                const steps =
                    Object.fromEntries(stepEntries);

                if (!controller.signal.aborted) {

                    setCompany(companyResult.data);

                    setApplications(applicationList);

                    setSelectionSteps(steps);

                }

            } catch (error) {

                if (!controller.signal.aborted) {

                    setErrorMessage(
                        error instanceof Error
                            ? error.message
                            : "エラーが発生しました"
                    );

                }

            } finally {

                if (!controller.signal.aborted) {
                    setLoading(false);
                }

            }
        };

        getCompanyDetail();

        return () => controller.abort();

    }, [id]);

    // 読み込み中
    if (loading) {
        return (
            <div className={styles.container}>
                <p className={styles.loading}>
                    読み込み中...
                </p>
            </div>
        );
    }

    // エラー処理
    if (errorMessage || !company) {
        return (
            <div className={styles.container}>

                <header className={styles.header}>

                    <button
                        type="button"
                        aria-label="企業一覧に戻る"
                        onClick={() => navigate("/Companies")}
                    >
                        <ArrowLeft size={24}/>
                    </button>

                    <h1>企業詳細</h1>

                </header>

                <main className={styles.main}>

                    <p className={styles.error}>
                        {errorMessage || "企業が見つかりません"}
                    </p>

                </main>

            </div>
        );
    }

    const companyStatus =
        company.status ?? "not_applied";

    return (
        <div className={styles.container}>

            {/* ヘッダー */}
            <header className={styles.header}>

                <button
                    type="button"
                    aria-label="企業一覧に戻る"
                    onClick={() => navigate("/Companies")}
                >
                    <ArrowLeft size={24}/>
                </button>

                <h1>企業詳細</h1>

                <button type="button" disabled>
                    <Pencil size={18}/>
                    編集
                </button>

            </header>

            <main className={styles.main}>

                {/* 企業プロフィール */}
                <section className={styles.profileCard}>

                    <div className={styles.character}>
                        {
                            characterIcons[company.character_id]
                            ?? "🏢"
                        }
                    </div>

                    <h2 className={styles.companyName}>
                        {company.name}
                    </h2>

                    <p className={styles.industry}>
                        {company.industry ?? "未設定"}
                    </p>

                    <span className={
                        `${styles.status} ${styles[companyStatus] ?? ""}`
                    }>
                        {statusLabels[companyStatus] ?? "不明"}
                    </span>

                </section>

                {/* 基本情報 */}
                <section className={styles.infoCard}>

                    <h2 className={styles.sectionTitle}>
                        基本情報
                    </h2>

                    {/* 業界 */}
                    <div className={styles.infoRow}>
                        <span className={styles.infoLabel}>
                            業界
                        </span>

                        <span className={styles.infoValue}>
                            {company.industry ?? "未設定"}
                        </span>
                    </div>

                    {/* 職種 */}
                    <div className={styles.infoRow}>
                        <span className={styles.infoLabel}>
                            職種
                        </span>

                        <span className={styles.infoValue}>
                            {company.job_type ?? "未設定"}
                        </span>
                    </div>

                    {/* おへや */}
                    <div className={styles.infoRow}>
                        <span className={styles.infoLabel}>
                            おへや
                        </span>

                        <span className={styles.infoValue}>
                            {
                                roomLabels[company.room_code ?? ""]
                                ?? "未設定"
                            }
                        </span>
                    </div>

                    {/* 企業URL */}
                    <div className={styles.infoRow}>

                        <span className={styles.infoLabel}>
                            企業URL
                        </span>

                        {company.website_url ? (

                            <a
                                className={styles.websiteLink}
                                href={company.website_url}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                {company.website_url}
                            </a>

                        ) : (

                            <span className={styles.infoValue}>
                                未設定
                            </span>

                        )}

                    </div>

                    {/* メモ */}
                    <div className={styles.memoSection}>

                        <p className={styles.memoLabel}>
                            メモ
                        </p>

                        <p className={styles.memo}>
                            {company.memo ?? "メモはありません"}
                        </p>

                    </div>

                </section>

                {/* 応募・選考情報 */}
                <section className={styles.applicationSection}>

                    <div className={styles.sectionHeader}>

                        <h2 className={styles.sectionTitle}>
                            応募・選考情報
                        </h2>

                        <button
                            type="button"
                            className={styles.addButton}
                            onClick={() =>
                                navigate(
                                    `/Companies/${company.id}/Applications/New`
                                )
                            }
                        >
                            <Plus size={18}/>
                            応募追加
                        </button>

                    </div>

                    {/* 応募情報がない場合 */}
                    {applications.length === 0 && (
                        <div className={styles.empty}>
                            応募情報がありません
                        </div>
                    )}

                    {/* 応募一覧 */}
                    {applications.map((application) => (

                        <div
                            key={application.id}
                            className={styles.applicationCard}
                        >

                            <div className={styles.applicationHeader}>

                                <div>

                                    <h3 className={styles.applicationName}>
                                        {application.application_label}
                                    </h3>

                                    <p className={styles.applicationDate}>
                                        応募日：{application.applied_on}
                                    </p>

                                </div>

                            </div>

                            {/* 応募区分 */}
                            <div className={styles.infoRow}>

                                <span className={styles.infoLabel}>
                                    応募区分
                                </span>

                                <span className={styles.infoValue}>
                                    {
                                        applicationTypeLabels[
                                            application.application_type
                                        ] ?? "不明"
                                    }
                                </span>

                            </div>

                            {/* 応募職種 */}
                            <div className={styles.infoRow}>

                                <span className={styles.infoLabel}>
                                    応募職種
                                </span>

                                <span className={styles.infoValue}>
                                    {
                                        application.position_name
                                        ?? "未設定"
                                    }
                                </span>

                            </div>

                            {/* 選考状況 */}
                            <div className={styles.infoRow}>

                                <span className={styles.infoLabel}>
                                    選考状況
                                </span>

                                <span className={
                                    `${styles.status} ${styles[application.status] ?? ""}`
                                }>
                                    {
                                        statusLabels[application.status]
                                        ?? "不明"
                                    }
                                </span>

                            </div>

                            {/* 応募メモ */}
                            {application.memo && (

                                <div className={styles.memoSection}>

                                    <p className={styles.memoLabel}>
                                        応募メモ
                                    </p>

                                    <p className={styles.memo}>
                                        {application.memo}
                                    </p>

                                </div>

                            )}

                            {/* 選考ステップ */}
                            <div className={styles.steps}>

                                <div className={styles.sectionHeader}>

                                    <h3 className={styles.sectionTitle}>
                                        選考ステップ
                                    </h3>

                                    {/* 選考追加ボタン */}
                                    <button
                                        type="button"
                                        className={styles.addButton}
                                        onClick={() =>
                                            navigate(
                                                `/Companies/${company.id}/Applications/${application.id}/Steps/New`
                                            )
                                        }
                                    >
                                        <Plus size={16}/>
                                        選考追加
                                    </button>

                                </div>

                                {/* 選考情報がない場合 */}
                                {(selectionSteps[application.id] ?? []).length === 0 && (

                                    <p className={styles.empty}>
                                        選考ステップがありません
                                    </p>

                                )}

                                {/* 選考ステップ一覧 */}
                                {(selectionSteps[application.id] ?? []).map((step) => (

                                    <button
                                        type="button"
                                        key={step.id}
                                        className={
                                            `${styles.step} ${styles.stepButton}`
                                        }
                                        onClick={() =>
                                            navigate(
                                                `/Companies/${company.id}/Applications/${application.id}/Steps/${step.id}`
                                            )
                                        }
                                    >

                                        {step.result === "passed" ? (

                                            <CheckCircle
                                                size={20}
                                                className={styles.completed}
                                            />

                                        ) : step.result === "failed" ? (

                                            <XCircle
                                                size={20}
                                                className={styles.failed}
                                            />

                                        ) : step.result === "pending" ? (

                                            <Clock
                                                size={20}
                                                className={styles.pending}
                                            />

                                        ) : (

                                            <Circle
                                                size={20}
                                                className={styles.notStarted}
                                            />

                                        )}

                                        <span className={styles.stepName}>
                                            {step.step_name}
                                        </span>

                                        <span className={styles.stepStatus}>
                                            {
                                                stepResultLabels[
                                                    step.result ?? ""
                                                ] ?? "未設定"
                                            }
                                        </span>

                                        <ChevronRight size={16}/>

                                    </button>

                                ))}

                            </div>

                        </div>

                    ))}

                </section>

            </main>

        </div>
    );
}
