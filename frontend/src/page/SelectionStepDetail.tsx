import { useNavigate, useParams } from "react-router-dom";
import {
    ArrowLeft,
    Pencil,
    BriefcaseBusiness,
    MessageCircle,
    NotebookPen,
    Trash2,
    CheckCircle,
    XCircle,
    Clock
} from "lucide-react";

import styles from "../css/SelectionStepDetail.module.css";

const resultLabels: Record<string, string> = {
    pending: "結果待ち",
    passed: "通過",
    failed: "不通過"
};

export default function SelectionStepDetail() {

    const { id, applicationId, stepId } = useParams();
    const navigate = useNavigate();

    // 仮データ
    const step = {
        id: stepId,
        application_id: applicationId,
        step_name: "一次面接",
        sort_order: 1,
        result: "pending",
        performed_on: "2026-12-20",
        result_on: null,
        questions_text: "自己紹介をしてください。\n志望動機を教えてください。",
        answers_text: "チーム開発の経験について説明した。",
        memo: "オンライン面接・30分程度"
    };

    return (
        <div className={styles.container}>

            <header className={styles.header}>
                <button
                    type="button"
                    className={styles.backButton}
                    aria-label="企業詳細に戻る"
                    onClick={() =>
                        navigate(id ? `/Companies/${id}` : "/Companies")
                    }
                >
                    <ArrowLeft size={24}/>
                </button>

                <h1>選考詳細</h1>

                <button
                    type="button"
                    className={styles.editButton}
                    disabled
                >
                    <Pencil size={18}/>
                    編集
                </button>
            </header>

            <main className={styles.main}>

                {/* 選考プロフィール */}
                <section className={styles.profileCard}>

                    <div className={styles.stepIcon}>
                        <BriefcaseBusiness size={36}/>
                    </div>

                    <h2 className={styles.stepName}>
                        {step.step_name}
                    </h2>

                    <span className={
                        `${styles.status} ${styles[step.result] ?? ""}`
                    }>
                        {step.result === "passed" ? (
                            <CheckCircle size={16}/>
                        ) : step.result === "failed" ? (
                            <XCircle size={16}/>
                        ) : (
                            <Clock size={16}/>
                        )}

                        {resultLabels[step.result] ?? "未設定"}
                    </span>

                </section>

                {/* 選考情報 */}
                <section className={styles.infoCard}>

                    <h2 className={styles.sectionTitle}>
                        選考情報
                    </h2>

                    <div className={styles.infoRow}>
                        <span className={styles.infoLabel}>
                            実施日
                        </span>
                        <span className={styles.infoValue}>
                            {step.performed_on ?? "未設定"}
                        </span>
                    </div>

                    <div className={styles.infoRow}>
                        <span className={styles.infoLabel}>
                            結果判明日
                        </span>
                        <span className={styles.infoValue}>
                            {step.result_on ?? "未設定"}
                        </span>
                    </div>

                    <div className={styles.infoRow}>
                        <span className={styles.infoLabel}>
                            選考結果
                        </span>
                        <span className={styles.infoValue}>
                            {resultLabels[step.result] ?? "未設定"}
                        </span>
                    </div>

                    <div className={styles.memoSection}>
                        <p className={styles.memoLabel}>
                            メモ
                        </p>
                        <p className={styles.textContent}>
                            {step.memo || "メモはありません"}
                        </p>
                    </div>

                </section>

                {/* 質問内容 */}
                <section className={styles.infoCard}>

                    <h2 className={styles.sectionTitle}>
                        <MessageCircle size={20}/>
                        面接で聞かれた質問
                    </h2>

                    {step.questions_text ? (
                        <p className={styles.textContent}>
                            {step.questions_text}
                        </p>
                    ) : (
                        <p className={styles.empty}>
                            質問内容が登録されていません
                        </p>
                    )}

                </section>

                {/* 回答内容 */}
                <section className={styles.infoCard}>

                    <h2 className={styles.sectionTitle}>
                        <NotebookPen size={20}/>
                        自分の回答
                    </h2>

                    {step.answers_text ? (
                        <p className={styles.textContent}>
                            {step.answers_text}
                        </p>
                    ) : (
                        <p className={styles.empty}>
                            回答内容が登録されていません
                        </p>
                    )}

                </section>

                {/* 削除ボタン */}
                <button
                    type="button"
                    className={styles.deleteButton}
                    disabled
                >
                    <Trash2 size={18}/>
                    選考ステップを削除する
                </button>

            </main>

        </div>
    );
}