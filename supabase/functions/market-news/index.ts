import { corsHeaders, json, requireUser } from "../_shared/upstox.ts";

const TOPICS: Record<string, string[]> = {
  markets: ["India stock market Nifty Sensex", "global stock markets"],
  macro: ["India RBI inflation GDP macroeconomy", "global markets macroeconomy inflation GDP"],
  "central-banks": ["RBI central bank India rates", "Federal Reserve ECB BOJ central banks markets"],
  commodities: ["India crude oil gold commodities", "global oil gold commodities markets"],
  geopolitics: ["India geopolitics markets", "global geopolitics markets economy"],
};

function esc(value: string) { return value.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/<!\[CDATA\[/g, "").replace(/\]\]>/g, ""); }
function tag(xml: string, name: string) { const match = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i")); return match ? esc(match[1].trim()) : ""; }
function classify(title: string) { const t = title.toLowerCase(); if (/war|attack|sanction|crisis|emergency|surge|crash/.test(t)) return "High"; if (/rbi|fed|ecb|rate|inflation|cpi|gdp|oil|gold/.test(t)) return "Medium"; return "Medium"; }
async function fetchFeed(query: string) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`;
  const response = await fetch(url, { headers: { Accept: "application/rss+xml, application/xml, text/xml" } });
  if (!response.ok) throw new Error(`News source returned ${response.status}.`);
  const xml = await response.text();
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map((m) => {
    const item = m[1]; const title = tag(item, "title"); const url = tag(item, "link"); const publishedAt = tag(item, "pubDate");
    const source = tag(item, "source"); const description = tag(item, "description").replace(/<[^>]+>/g, "").trim();
    return { title, url, publishedAt: publishedAt ? new Date(publishedAt).toISOString() : new Date().toISOString(), source: source || "Google News", summary: description.slice(0, 360), priority: classify(title) };
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
  try {
    await requireUser(request);
    const body = await request.json().catch(() => ({}));
    const scope = body?.scope === "global" ? "global" : "india";
    const category = TOPICS[body?.category] ? body.category : "markets";
    const limit = Math.min(60, Math.max(10, Number(body?.limit || 30)));
    const queries = TOPICS[category].map((q) => scope === "global" ? q.replace(/^India /i, "") : q);
    const batches = await Promise.allSettled(queries.map(fetchFeed));
    const items = batches.flatMap((result) => result.status === "fulfilled" ? result.value : []);
    const unique = new Map<string, any>();
    for (const item of items) { if (item.title && item.url) unique.set(item.url, item); }
    const sorted = [...unique.values()].sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()).slice(0, limit);
    return json({ scope, category, items: sorted, updatedAt: new Date().toISOString() }, 200, request);
  } catch (error) { return json({ error: error instanceof Error ? error.message : "Market news error." }, 500, request); }
});
