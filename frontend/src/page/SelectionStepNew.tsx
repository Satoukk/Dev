
import { useState } from "react";
import type { FormEvent } from "react";
import { getIdToken } from "../auth/authService";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Info } from "lucide-react";
const [loading, setLoading] = useState(false);
import styles from "../css/SelectionStepNew.module.css";

// よく使う選考名
const stepPresets = [
    "書類選考",
    "適性検査",
    "一次面接",
    "二次面接",
    "最終面接",
    "グループディスカッション"
];

export default function SelectionStepNew() {

    const { id, applicationId } = useParams();
    const navigate = useNavigate();

    // 入力値の管理
    const [stepName, setStepName] = useState("");
    const [performedOn, setPerformedOn] = useState("");
    const [memo, setMemo] = useState("");
    const [errorMessage, setErrorMessage] = useState("");

    // 登録ボタンを押したときの処理
    
const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {

    e.preventDefault();

    if (loading) {
        return;
    }

    setErrorMessage("");

    // IDの確認
    if (!id || !applicationId) {
        setErrorMessage("企業IDまたは応募IDが取得できません");
        return;
    }

    // 選考名の確認
    if (!stepName.trim()) {
        setErrorMessage("選考名を入力してください");
        return;
    }

    // 送信データ
    const data = {
        stepName: stepName.trim(),
        performedOn: performedOn || null,
        memo: memo.trim() || null
    };

    setLoading(true);

    try {

        const token = await getIdToken();

        const response = await fetch(
            `/api/v1/applications/${applicationId}/steps`,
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
                result.message || "選考ステップの登録に失敗しました"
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

                <h1>選考ステップ追加</h1>

            </header>

            <main className={styles.main}>

                <form
                    className={styles.form}
                    onSubmit={handleSubmit}
                >

                    {/* 選考名 */}
                    <div className={styles.field}>

                        <label
                            className={styles.label}
                            htmlFor="stepName"
                        >
                            選考名

                            <span className={styles.required}>
                                必須
                            </span>
                        </label>

                        <input
                            id="stepName"
                            type="text"
                            className={styles.input}
                            placeholder="例：一次面接"
                            value={stepName}
                            onChange={(e) =>
                                setStepName(e.target.value)
                            }
                            maxLength={100}
                            required
                        />

                        <p className={styles.presetLabel}>
                            よく使う選考名
                        </p>

                        <div className={styles.presetGroup}>

                            {stepPresets.map((preset) => (

                                <button
                                    key={preset}
                                    type="button"
                                    aria-pressed={stepName === preset}
                                    className={
                                        `${styles.presetButton} ${
                                            stepName === preset
                                                ? styles.selected
                                                : ""
                                        }`
                                    }
                                    onClick={() => setStepName(preset)}
                                >
                                    {preset}
                                </button>

                            ))}

                        </div>

                    </div>

                    {/* 実施日 */}
                    <div className={styles.field}>

                        <label
                            className={styles.label}
                            htmlFor="performedOn"
                        >
                            実施日

                            <span className={styles.optional}>
                                任意
                            </span>
                        </label>

                        <input
                            id="performedOn"
                            type="date"
                            className={styles.input}
                            value={performedOn}
                            onChange={(e) =>
                                setPerformedOn(e.target.value)
                            }
                        />

                    </div>

                    {/* メモ */}
                    <div className={styles.field}>

                        <label
                            className={styles.label}
                            htmlFor="memo"
                        >
                            メモ

                            <span className={styles.optional}>
                                任意
                            </span>
                        </label>

                        <textarea
                            id="memo"
                            className={styles.textarea}
                            placeholder="選考に関するメモを入力してください"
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

                    {/* 補足情報 */}
                    <div className={styles.notice}>

                        <p className={styles.noticeTitle}>
                            <Info size={18}/>
                            選考結果について
                        </p>

                        <p className={styles.noticeText}>
                            登録時は「結果待ち」になります。
                            選考結果は後から変更できます。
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
                    disabled={loading}
                >
                    <Plus size={18}/>

                    {loading ? "登録中..." : "選考ステップを登録する"}
                </button>

                </form>

            </main>

        </div>
    );
}
