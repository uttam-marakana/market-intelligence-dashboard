const INDIA_TZ = "Asia/Kolkata";

export function getIndiaMarketSession(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-IN", {
    timeZone: INDIA_TZ,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const weekday = map.weekday;
  const minutes = Number(map.hour) * 60 + Number(map.minute);
  const weekdayOpen = !["Sat", "Sun"].includes(weekday);
  if (!weekdayOpen) return { status: "closed", label: "MARKET CLOSED" };
  if (minutes < 540) return { status: "preopen", label: "PRE-OPEN" };
  if (minutes < 930) return { status: "open", label: "MARKET OPEN" };
  return { status: "closed", label: "MARKET CLOSED" };
}
