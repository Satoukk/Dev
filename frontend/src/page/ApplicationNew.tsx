
import { useState } from "react";
import type { FormEvent } from "react";
import { getIdToken } from "../auth/authService";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus } from "lucide-react";

import styles from "../css/ApplicationNew.module.css";

// 応募区分の型
type ApplicationType = "main" | "internship" | "other";

// 応募区分の選択肢
const applicationTypes: {
    value: ApplicationType;
    label: string;
}[] = [
    { value: "main", label: "本選考" },
    { value: "internship", label: "インターン" },
    { value: "other", label: "その他" }
];

export default function ApplicationNew() {

    const { id } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);

    // 入力値の管理
    const [applicationLabel, setApplicationLabel] =
        useState("");

    const [applicationType, setApplicationType] =
        useState<ApplicationType>("main");

    const [positionName, setPositionName] =
        useState("");

    const [appliedOn, setAppliedOn] =
        useState("");

    const [memo, setMemo] =
        useState("");

    const [errorMessage, setErrorMessage] =
        useState("");

    // 登録ボタンを押したときの処理
    
const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {

    e.preventDefault();

    if (loading) {
        return;
    }

    setErrorMessage("");

    // 企業IDの確認
    if (!id) {
        setErrorMessage("企業IDが取得できません");
        return;
    }

    // 応募名の確認
    if (!applicationLabel.trim()) {
        setErrorMessage("応募名を入力してください");
        return;
    }

    // 応募日の確認
    if (!appliedOn) {
        setErrorMessage("応募日を入力してください");
        return;
    }

    // 送信するデータ
    const data = {
        applicationLabel: applicationLabel.trim(),
        applicationType,
        positionName: positionName.trim() || null,
        appliedOn,
        memo: memo.trim() || null
    };

    setLoading(true);

    try {

        const token = await getIdToken();

        const response = await fetch(
            `/api/v1/companies/${id}/applications`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(data)
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.message || "応募情報の登録に失敗しました"
            );
        }

        // 登録成功後、企業詳細画面に戻る
        navigate(`/Companies/${id}`, {
            replace: true
        });

    } catch (error) {

        setErrorMessage(
            error instanceof Error
                ? error.message
                : "エラーが発生しました"
        );

    } finally {

        setLoading(false);

    }
};


    return (
        <div className={styles.container}>

            {/* ヘッダー */}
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

                <h1>応募追加</h1>

            </header>

            <main className={styles.main}>

                <form
                    className={styles.form}
                    onSubmit={handleSubmit}
                >

                    {/* 応募名 */}
                    <div className={styles.field}>

                        <label
                            className={styles.label}
                            htmlFor="applicationLabel"
                        >
                            応募名

                            <span className={styles.required}>
                                必須
                            </span>
                        </label>

                        <input
                            id="applicationLabel"
                            type="text"
                            className={styles.input}
                            placeholder="例：2027年卒 本選考"
                            value={applicationLabel}
                            onChange={(e) =>
                                setApplicationLabel(e.target.value)
                            }
                            maxLength={100}
                            required
                        />

                    </div>

                    {/* 応募区分 */}
                    <div className={styles.field}>

                        <div className={styles.label}>
                            応募区分

                            <span className={styles.required}>
                                必須
                            </span>
                        </div>

                        <div
                            className={styles.typeGroup}
                            role="group"
                            aria-label="応募区分"
                        >

                            {applicationTypes.map((type) => (

                                <button
                                    key={type.value}
                                    type="button"
                                    aria-pressed={
                                        applicationType === type.value
                                    }
                                    className={
                                        `${styles.typeButton} ${
                                            applicationType === type.value
                                                ? styles.selected
                                                : ""
                                        }`
                                    }
                                    onClick={() =>
                                        setApplicationType(type.value)
                                    }
                                >
                                    {type.label}
                                </button>

                            ))}

                        </div>

                    </div>

                    {/* 応募職種 */}
                    <div className={styles.field}>

                        <label
                            className={styles.label}
                            htmlFor="positionName"
                        >
                            応募職種
                        </label>

                        <input
                            id="positionName"
                            type="text"
                            className={styles.input}
                            placeholder="例：バックエンドエンジニア"
                            value={positionName}
                            onChange={(e) =>
                                setPositionName(e.target.value)
                            }
                            maxLength={100}
                        />

                    </div>

                    {/* 応募日 */}
                    <div className={styles.field}>

                        <label
                            className={styles.label}
                            htmlFor="appliedOn"
                        >
                            応募日

                            <span className={styles.required}>
                                必須
                            </span>
                        </label>

                        <input
                            id="appliedOn"
                            type="date"
                            className={styles.input}
                            value={appliedOn}
                            onChange={(e) =>
                                setAppliedOn(e.target.value)
                            }
                            required
                        />

                    </div>

                    {/* メモ */}
                    <div className={styles.field}>

                        <label
                            className={styles.label}
                            htmlFor="memo"
                        >
                            メモ
                        </label>

                        <textarea
                            id="memo"
                            className={styles.textarea}
                            placeholder="応募に関するメモを入力してください"
                            value={memo}
                            onChange={(e) =>
                                setMemo(e.target.value)
                            }
                            maxLength={2000}
                        />

                        <p className={styles.charCount}>
                            {memo.length} / 2000
                        </p>

                    </div>

                    {/* エラーメッセージ */}
                    {errorMessage && (
                        <p className={styles.error} role="alert">
                            {errorMessage}
                        </p>
                    )}

                    {/* 登録ボタン */}
                    <button
                        type="submit"
                        className={styles.submitButton}
                    >
                        <Plus size={18}/>
                        応募情報を登録する
                    </button>

                </form>

            </main>

        </div>
    );
}
