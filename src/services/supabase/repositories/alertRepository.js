import { supabase } from "../client";
import { ensureConfigured, requireUserId, fetchMany, fetchOne } from "./_helpers";

const select = "*,instruments(id,symbol,name,exchange,instrument_type)";
const CONDITION_VALUES = new Set(["above","below","crosses_above","crosses_below","percent_change","oi_change","pcr_above","pcr_below","iv_above","iv_below"]);

function normalizeCondition(condition) {
  const raw = typeof condition === "object" && condition ? condition : {};
  const operator = String(raw.operator ?? raw.condition ?? condition ?? "above").toLowerCase();
  return CONDITION_VALUES.has(operator) ? operator : "above";
}
function conditionPayload(alert) {
  return {
    operator: normalizeCondition(alert.condition),
    threshold: Number(alert.threshold ?? alert.value ?? 0),
    timeframe: alert.timeframe ?? null,
    cooldownSeconds: Number(alert.cooldownSeconds ?? alert.cooldown_seconds ?? 300),
    metadata: alert.metadata ?? {},
  };
}
function inferType(alert) {
  const condition = normalizeCondition(alert.condition);
  if (condition.startsWith("pcr")) return "pcr";
  if (condition.startsWith("iv")) return "iv";
  if (condition.includes("oi")) return "open_interest";
  if (condition.includes("volume")) return "volume";
  return "price";
}
function toAlert(row) {
  if (!row) return row;
  const condition = row.condition || {};
  return {
    ...row,
    assetClass: row.instruments?.instrument_type ?? null,
    condition: normalizeCondition(condition),
    threshold: Number(condition.threshold ?? 0),
    timeframe: condition.timeframe ?? null,
    cooldown_seconds: Number(condition.cooldownSeconds ?? condition.cooldown_seconds ?? 300),
    metadata: condition.metadata ?? row.metadata ?? {},
    status: row.is_enabled ? "active" : "disabled",
    alert_type: row.alert_type,
  };
}

export async function list(userId, { status, limit = 100 } = {}) {
  if (!supabase) return [];
  const id = await requireUserId(userId);
  let query = supabase.from("alerts").select(select).eq("user_id", id).order("created_at", { ascending: false }).limit(limit);
  if (status === "active") query = query.eq("is_enabled", true);
  if (status === "disabled") query = query.eq("is_enabled", false);
  return (await fetchMany(query)).map(toAlert);
}
export async function get(id, userId) {
  ensureConfigured(); const ownerId = await requireUserId(userId);
  return toAlert(await fetchOne(supabase.from("alerts").select(select).eq("id", id).eq("user_id", ownerId).maybeSingle()));
}
export async function create(alert, userId) {
  ensureConfigured(); const id = await requireUserId(userId);
  const payload = {
    user_id: id,
    instrument_id: alert.instrumentId ?? alert.instrument_id ?? null,
    name: alert.name,
    alert_type: inferType(alert),
    condition: conditionPayload(alert),
    is_enabled: alert.status !== "disabled",
  };
  const { data, error } = await supabase.from("alerts").insert(payload).select(select).single();
  if (error) throw error; return toAlert(data);
}
export async function update(id, changes, userId) {
  ensureConfigured(); const ownerId = await requireUserId(userId); const payload = {};
  if (changes.name !== undefined) payload.name = changes.name;
  if (changes.instrumentId !== undefined) payload.instrument_id = changes.instrumentId;
  if (changes.status !== undefined) payload.is_enabled = String(changes.status).toLowerCase() === "active";
  if (changes.condition !== undefined || changes.threshold !== undefined || changes.timeframe !== undefined || changes.cooldownSeconds !== undefined || changes.metadata !== undefined) {
    const current = await get(id, ownerId); if (!current) throw new Error("Alert not found.");
    payload.condition = conditionPayload({ ...current, ...changes });
    payload.alert_type = inferType({ ...current, ...changes });
  }
  if (changes.lastTriggeredAt !== undefined) payload.last_triggered_at = changes.lastTriggeredAt;
  const { data, error } = await supabase.from("alerts").update(payload).eq("id", id).eq("user_id", ownerId).select(select).single();
  if (error) throw error; return toAlert(data);
}
export async function remove(id, userId) {
  ensureConfigured(); const ownerId = await requireUserId(userId);
  const { error } = await supabase.from("alerts").delete().eq("id", id).eq("user_id", ownerId); if (error) throw error;
}
export async function listEvents(alertId, userId, { limit = 100 } = {}) {
  ensureConfigured(); const ownerId = await requireUserId(userId); if (!(await get(alertId, ownerId))) return [];
  return fetchMany(supabase.from("alert_events").select("*").eq("alert_id", alertId).order("triggered_at", { ascending: false }).limit(limit));
}
export async function listRecentEvents(userId, { limit = 50, unreadOnly = false } = {}) {
  ensureConfigured(); const ownerId = await requireUserId(userId); const alerts = await list(ownerId, { limit: 200 }); if (!alerts.length) return [];
  const ids = alerts.map(a => a.id); let query = supabase.from("alert_events").select("*").in("alert_id", ids).order("triggered_at", { ascending: false }).limit(limit);
  if (unreadOnly) query = query.is("acknowledged_at", null);
  const events = await fetchMany(query); const byId = new Map(alerts.map(a => [a.id, a]));
  return events.map(event => ({ ...event, alerts: { id: event.alert_id, name: byId.get(event.alert_id)?.name || "Market alert", condition: byId.get(event.alert_id)?.condition || "" } }));
}
export async function markEventRead(eventId, userId) {
  ensureConfigured(); const ownerId = await requireUserId(userId); const events = await listRecentEvents(ownerId, { limit: 200 }); if (!events.some(e => e.id === eventId)) throw new Error("Alert event not found.");
  const { data, error } = await supabase.from("alert_events").update({ acknowledged_at: new Date().toISOString(), status: "acknowledged" }).eq("id", eventId).select().single(); if (error) throw error; return data;
}
export async function resolveEvent(eventId, userId) { return markEventRead(eventId, userId); }
export async function createEvent(alertId, event, userId) {
  ensureConfigured(); const ownerId = await requireUserId(userId); if (!(await get(alertId, ownerId))) throw new Error("Alert not found.");
  const payload = { alert_id: alertId, trigger_value: event.observedValue ?? event.observed_value ?? null, message: event.message ?? null, metadata: event.metadata ?? {}, status: "triggered" };
  if (event.triggeredAt || event.triggered_at) payload.triggered_at = event.triggeredAt ?? event.triggered_at;
  const { data, error } = await supabase.from("alert_events").insert(payload).select().single(); if (error) throw error; return data;
}
