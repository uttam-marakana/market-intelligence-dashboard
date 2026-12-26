import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Globe2, Newspaper, Clock3, ShieldAlert } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import { getMarketNews } from "../../services/news/marketNewsService";
import "../../styles/components/news.css";

const CATEGORIES = ["markets", "macro", "central-banks", "commodities", "geopolitics"];

function timeAgo(value) {
  const ms = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(ms)) return "—";
  const mins = Math.max(0, Math.floor(ms / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function News() {
  const [scope, setScope] = useState("india");
  const [category, setCategory] = useState("markets");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const next = await getMarketNews({ scope, category, limit: 40 }); setItems(next); setUpdatedAt(new Date()); }
    catch (e) { setError(e?.message || "Unable to load market news."); }
    finally { setLoading(false); }
  }, [scope, category]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { const id = setInterval(load, 300000); return () => clearInterval(id); }, [load]);

  const critical = useMemo(() => items.filter((item) => item.priority === "Critical" || item.priority === "High").length, [items]);

  return <main>
    <PageHeader eyebrow="MARKET INTELLIGENCE" title="News" description="India and global market news, macro catalysts and risk events in one stream." />
    <div className="news-toolbar glass-card">
      <div className="news-tabs">
        <button className={scope === "india" ? "active" : ""} onClick={() => setScope("india")}><Newspaper size={15}/> India</button>
        <button className={scope === "global" ? "active" : ""} onClick={() => setScope("global")}><Globe2 size={15}/> Global</button>
      </div>
      <select value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((item) => <option key={item} value={item}>{item.replace("-", " ").replace(/\b\w/g, (c) => c.toUpperCase())}</option>)}</select>
      <div className="news-meta"><span>{items.length} stories</span><span>{critical} priority</span><span>{updatedAt ? `Updated ${timeAgo(updatedAt)}` : "—"}</span><button className="icon-button" onClick={load} disabled={loading} aria-label="Refresh news"><RefreshCw size={15} className={loading ? "spin" : ""}/></button></div>
    </div>
    {error && <div className="news-error glass-card"><ShieldAlert size={16}/>{error}</div>}
    <section className="news-grid">
      {loading && !items.length ? <div className="glass-card news-empty">Loading market news…</div> : items.map((item) => <article className="glass-card news-card" key={item.id || item.url}>
        <div className="news-card-top"><span className={`news-priority priority-${String(item.priority || "Medium").toLowerCase()}`}>{item.priority || "Medium"}</span><span>{item.source || "News"}</span></div>
        <h3>{item.title}</h3>
        {item.summary && <p>{item.summary}</p>}
        <div className="news-card-foot"><span><Clock3 size={13}/>{timeAgo(item.publishedAt)}</span>{item.url && <a href={item.url} target="_blank" rel="noreferrer">Read source →</a>}</div>
      </article>)}
      {!loading && !items.length && !error && <div className="glass-card news-empty">No stories matched this filter.</div>}
    </section>
  </main>;
}
