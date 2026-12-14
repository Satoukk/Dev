import Header from "../components/header";
import ButtonNavigation from "../components/ButtonNavigation";
import styles from "../css/Companies.module.css";
import { useState, useEffect } from "react";
import { getIdToken } from "../auth/authService";
import { Search, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";


const filters = [
    "すべて",
    "第一志望",
    "第二志望",
    "興味あり",
    "応募済み"
];

type Company = {
    id: string;
    name: string;
    industry: string | null;
    job_type: string | null;
    room_code: string;
    status: string | null;
};


export default function Companies() {
    const navigate = useNavigate();
    const [search, setSearch] = useState<string>("");
    const [filter, setFilter] = useState<string>("すべて");
    const [companies, setCompanies] = useState<Company[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    useEffect(() => {
    const fetchCompanies = async () => {
        setIsLoading(true);

        try {
            const data = await getCompanies();
            setCompanies(data);

        } catch (error) {
            console.error(error);
            alert("企業一覧の取得に失敗しました");

        } finally {
            setIsLoading(false);
        }
    };

    fetchCompanies();
}, []);

    const getCompanies = async () => {
    const token = await getIdToken();

    const response = await fetch("/api/v1/companies", {
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    if (!response.ok) {
        throw new Error("企業一覧の取得に失敗しました");
    }

    const result = await response.json();

    return result.data;
};

    const statusLabels: Record<string, string> = {
        in_progress: "選考中",
        offered: "内定",
        rejected: "不合格",
        withdrawn: "辞退"
    };

   const filteredCompanies = companies.filter((company) => {

    const matchesSearch = company.name
        .toLowerCase()
        .includes(search.toLowerCase());

    const matchesFilter =
        filter === "すべて" ||
        company.room_code === filter;

    return matchesSearch && matchesFilter;
});

    return (
        <div className={styles.container}>
            <Header title="企業一覧"/>

            <div className={styles.toolbar}>
                <h2>登録企業</h2>

                <button
                    type="button"
                    className={styles.addButton}
                    onClick={() => navigate("/Companies/New")}
                >
                    <Plus size={18}/>
                    企業登録
                </button>
            </div>

            <main className={styles.main}>
                <h2>登録企業</h2>

                <div className={styles.searchBox}>
                    <Search size={20}/>

                    <input
                        type="text"
                        placeholder="企業名で検索"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                
                <div className={styles.filters}>
                    {filters.map((item) => (
                        <button
                            key={item}
                            className={filter === item ? styles.active : ""}
                            onClick={() => setFilter(item)}
                        >
                            {item}
                        </button>
                    ))}
                </div>

                {isLoading ? (
                    <p className={styles.loading}>
                        企業情報を取得中...
                    </p>
                ) : (
                    <>
                        <p className={styles.count}>
                            該当企業：{filteredCompanies.length}社
                        </p>

                        {filteredCompanies.length === 0 && (
                            <p className={styles.empty}>
                                該当する企業がありません
                            </p>
                        )}

                <div className={styles.companyList}>
                    {filteredCompanies.map((company) => (
                        <div  key={company.id}
                            className={styles.card}
                            onClick={() => navigate(`/Companies/${company.id}`)}
                         >
                            <h3>{company.name}</h3>

                            <p>{company.industry ?? "業界未設定"}</p>

                            <p>{company.job_type ?? "職種未設定"}</p>

                            <span className={styles[company.status ?? "not_applied"]}>
                                {company.status
                                    ? statusLabels[company.status] ?? "不明"
                                    : "未応募"}
                            </span>

                        </div>
                    ))}
                </div>
                    </>
)}
            </main>

            <ButtonNavigation/>
        </div>
    );
}