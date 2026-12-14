
import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getIdToken } from "../auth/authService";
import styles from "../css/CompanyNew.module.css";

const rooms = [
    { label: "未所属", value: "" },
    { label: "第一志望", value: "first_choice" },
    { label: "第二志望", value: "second_choice" },
    { label: "興味あり", value: "interested" },
    { label: "応募済み", value: "applied" }
];

const characters = [
    { id: "chick", icon: "🐤", name: "ひよこ" },
    { id: "cat", icon: "🐱", name: "ねこ" },
    { id: "dog", icon: "🐶", name: "いぬ" },
    { id: "rabbit", icon: "🐰", name: "うさぎ" },
    { id: "bear", icon: "🐻", name: "くま" },
    { id: "panda", icon: "🐼", name: "パンダ" },
    { id: "fox", icon: "🦊", name: "きつね" },
    { id: "penguin", icon: "🐧", name: "ペンギン" }
];

export default function CompanyNew() {

    const navigate = useNavigate();

    const [name, setName] = useState("");
    const [characterId, setCharacterId] = useState("");
    const [industry, setIndustry] = useState("");
    const [jobType, setJobType] = useState("");
    const [websiteUrl, setWebsiteUrl] = useState("");
    const [roomCode, setRoomCode] = useState("");
    const [memo, setMemo] = useState("");

    const [appliedOn, setAppliedOn] = useState("");
    const [applicationLabel, setApplicationLabel] = useState("");
    const [applicationType, setApplicationType] = useState("main");

    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    const handleSubmit = async (
        e: FormEvent<HTMLFormElement>
    ) => {
        e.preventDefault();

        if (isLoading) return;

        setErrorMessage("");

        if (!name.trim()) {
            setErrorMessage("企業名を入力してください");
            return;
        }

        if (!characterId) {
            setErrorMessage("キャラクターを選択してください");
            return;
        }

        if (appliedOn && !applicationLabel.trim()) {
            setErrorMessage("応募名を入力してください");
            return;
        }

        if (websiteUrl.trim()) {
            try {
                const url = new URL(websiteUrl.trim());

                if (
                    url.protocol !== "https:" &&
                    url.protocol !== "http:"
                ) {
                    throw new Error();
                }
            } catch {
                setErrorMessage("正しいURLを入力してください");
                return;
            }
        }

        const data = {
            name: name.trim(),
            characterId,
            industry: industry.trim() || null,
            jobType: jobType.trim() || null,
            websiteUrl: websiteUrl.trim() || null,
            roomCode: roomCode || null,
            memo: memo.trim() || null,

            ...(appliedOn ? {
                initialApplication: {
                    applicationLabel: applicationLabel.trim(),
                    applicationType,
                    appliedOn
                }
            } : {})
        };

        setIsLoading(true);

        try {
            const token = await getIdToken();

            const response = await fetch("/api/v1/companies", {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data)
            });

            if (!response.ok) {
                throw new Error("企業の登録に失敗しました");
            }

            navigate("/Companies");

        } catch (error) {
            console.error(error);
            setErrorMessage("企業の登録に失敗しました");

        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className={styles.container}>

            <header className={styles.header}>
                <button
                    type="button"
                    className={styles.backButton}
                    onClick={() => navigate("/Companies")}
                    aria-label="企業一覧に戻る"
                    disabled={isLoading}
                >
                    <ArrowLeft size={24}/>
                </button>

                <h1>企業登録</h1>
            </header>

            <main className={styles.main}>

                <form onSubmit={handleSubmit}>

                    <section className={styles.section}>

                        <h2>基本情報</h2>

                        <div className={styles.field}>
                            <label htmlFor="companyName">
                                企業名
                                <span className={styles.required}>
                                    必須
                                </span>
                            </label>

                            <input
                                id="companyName"
                                type="text"
                                placeholder="株式会社〇〇"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                maxLength={200}
                                required
                            />
                        </div>

                        <div className={styles.field}>
                            <label>
                                キャラクター
                                <span className={styles.required}>
                                    必須
                                </span>
                            </label>

                            <p className={styles.description}>
                                企業をイメージするキャラクターを選択
                            </p>

                            <div className={styles.characters}>
                                {characters.map((character) => (
                                    <button
                                        key={character.id}
                                        type="button"
                                        aria-pressed={
                                            characterId === character.id
                                        }
                                        className={
                                            characterId === character.id
                                                ? styles.selected
                                                : styles.character
                                        }
                                        onClick={() =>
                                            setCharacterId(character.id)
                                        }
                                    >
                                        <span>{character.icon}</span>
                                        <p>{character.name}</p>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className={styles.field}>
                            <label htmlFor="industry">業界</label>

                            <input
                                id="industry"
                                type="text"
                                placeholder="IT・ソフトウェア"
                                value={industry}
                                onChange={(e) => setIndustry(e.target.value)}
                                maxLength={100}
                            />
                        </div>

                        <div className={styles.field}>
                            <label htmlFor="jobType">職種</label>

                            <input
                                id="jobType"
                                type="text"
                                placeholder="システムエンジニア"
                                value={jobType}
                                onChange={(e) => setJobType(e.target.value)}
                                maxLength={100}
                            />
                        </div>

                        <div className={styles.field}>
                            <label htmlFor="websiteUrl">企業URL</label>

                            <input
                                id="websiteUrl"
                                type="url"
                                placeholder="https://example.com"
                                value={websiteUrl}
                                onChange={(e) => setWebsiteUrl(e.target.value)}
                                maxLength={2048}
                            />
                        </div>

                        <div className={styles.field}>
                            <label htmlFor="roomCode">おへや</label>

                            <select
                                id="roomCode"
                                value={roomCode}
                                onChange={(e) => setRoomCode(e.target.value)}
                            >
                                {rooms.map((room) => (
                                    <option
                                        key={room.value}
                                        value={room.value}
                                    >
                                        {room.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className={styles.field}>
                            <label htmlFor="memo">メモ</label>

                            <textarea
                                id="memo"
                                placeholder="企業の特徴や気になったことなど"
                                value={memo}
                                onChange={(e) => setMemo(e.target.value)}
                                maxLength={2000}
                                rows={5}
                            />

                            <p className={styles.counter}>
                                {memo.length} / 2000
                            </p>
                        </div>

                    </section>

                    <section className={styles.section}>

                        <h2>応募情報</h2>

                        <p className={styles.description}>
                            すでに応募している場合は入力してください。
                        </p>

                        <div className={styles.field}>
                            <label htmlFor="appliedOn">応募日</label>

                            <input
                                id="appliedOn"
                                type="date"
                                value={appliedOn}
                                onChange={(e) => setAppliedOn(e.target.value)}
                            />
                        </div>

                        {appliedOn && (
                            <>
                                <div className={styles.field}>
                                    <label htmlFor="applicationLabel">
                                        応募名
                                        <span className={styles.required}>
                                            必須
                                        </span>
                                    </label>

                                    <input
                                        id="applicationLabel"
                                        type="text"
                                        placeholder="2027年卒 本選考"
                                        value={applicationLabel}
                                        onChange={(e) =>
                                            setApplicationLabel(e.target.value)
                                        }
                                        maxLength={100}
                                        required
                                    />
                                </div>

                                <div className={styles.field}>
                                    <label htmlFor="applicationType">
                                        応募区分
                                    </label>

                                    <select
                                        id="applicationType"
                                        value={applicationType}
                                        onChange={(e) =>
                                            setApplicationType(e.target.value)
                                        }
                                    >
                                        <option value="main">本選考</option>
                                        <option value="internship">
                                            インターン
                                        </option>
                                        <option value="other">その他</option>
                                    </select>
                                </div>
                            </>
                        )}

                    </section>

                    {errorMessage && (
                        <p className={styles.error} role="alert">
                            {errorMessage}
                        </p>
                    )}

                    <div className={styles.actions}>

                        <button
                            type="button"
                            className={styles.cancelButton}
                            onClick={() => navigate("/Companies")}
                            disabled={isLoading}
                        >
                            キャンセル
                        </button>

                        <button
                            type="submit"
                            className={styles.submitButton}
                            disabled={isLoading}
                        >
                            {isLoading
                                ? "登録中..."
                                : "企業を登録する"}
                        </button>

                    </div>

                </form>

            </main>

        </div>
    );
}
