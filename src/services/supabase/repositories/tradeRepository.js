import { supabase } from "../client";
import { ensureConfigured, requireUserId, fetchMany, fetchOne } from "./_helpers";

const INSTRUMENT_ALIASES = { "NIFTY 50": "NIFTY", "BANK NIFTY": "BANKNIFTY" };

const planSelect = "*,instruments(id,symbol,name,exchange,instrument_type,currency,lot_size,tick_size),trade_reviews(*)";

const toDbPlan = (plan, userId) => ({
  id: plan.id && !String(plan.id).startsWith("trade-") ? plan.id : undefined,
  user_id: userId,
  analysis_id: plan.analysisId ?? null,
  instrument_id: plan.instrumentId ?? null,
  direction: String(plan.direction || "long").toLowerCase(),
  setup_type: plan.setup ?? plan.setupType ?? "Other",
  status: ({ open: "active", active: "active" }[String(plan.status || "planned").toLowerCase()] || String(plan.status || "planned").toLowerCase()),
  entry_price: Number(plan.entryPrice ?? plan.entry),
  stop_price: Number(plan.stopPrice ?? plan.stop),
  target_price: Number(plan.targetPrice ?? plan.target),
  quantity: Number(plan.quantity),
  planned_risk: Number(plan.plannedRisk ?? 0),
  planned_reward: Number(plan.plannedReward ?? 0),
  planned_rr: Number(plan.plannedRr ?? plan.rr ?? 0),
  risk_snapshot: plan.riskSnapshot ?? {},
  thesis: plan.thesis ?? null,
  invalidation: plan.invalidation ?? null,
  evidence: plan.evidence ?? [],
  emotions: plan.emotions ?? [],
  mistakes: plan.mistakes ?? [],
  notes: plan.notes ?? null,
  planned_at: plan.plannedAt ?? undefined,
});

export function fromDbPlan(row) {
  if (!row) return null;
  const review = Array.isArray(row.trade_reviews) ? row.trade_reviews[0] : row.trade_reviews;
  return {
    ...row,
    instrument: row.instruments?.symbol ?? row.instrument ?? "—",
    instrumentId: row.instrument_id,
    analysisId: row.analysis_id,
    direction: row.direction === "long" ? "Long" : "Short",
    instrumentType: row.instruments?.instrument_type ?? null,
    status: row.status.charAt(0).toUpperCase() + row.status.slice(1),
    setup: row.setup_type ?? row.setup,
    entry: Number(row.entry_price),
    stop: Number(row.stop_price),
    target: Number(row.target_price),
    quantity: Number(row.quantity),
    plannedRisk: Number(row.planned_risk),
    plannedReward: Number(row.planned_reward),
    rr: Number(row.planned_rr),
    riskSnapshot: row.risk_snapshot ?? {},
    pnl: review?.realized_pnl ?? null,
    outcome: review?.outcome ? review.outcome.charAt(0).toUpperCase() + review.outcome.slice(1) : null,
    createdAt: row.created_at,
    evidence: row.evidence ?? [],
    invalidation: row.invalidation,
    emotions: row.emotions ?? [],
    mistakes: row.mistakes ?? [],
    notes: row.notes,
    review,
  };
}

export async function list(userId, { status, limit = 100 } = {}) {
  if (!supabase) return [];
  const id = await requireUserId(userId);
  let query = supabase.from("trade_plans").select(planSelect).eq("user_id", id).order("created_at", { ascending: false }).limit(limit);
  if (status) query = query.eq("status", String(status).toLowerCase());
  return (await fetchMany(query)).map(fromDbPlan);
}

export async function get(id, userId) {
  ensureConfigured();
  const ownerId = await requireUserId(userId);
  const row = await fetchOne(supabase.from("trade_plans").select(planSelect).eq("id", id).eq("user_id", ownerId).maybeSingle());
  return fromDbPlan(row);
}

export async function create(plan, userId) {
  ensureConfigured();
  const id = await requireUserId(userId);
  const payload = toDbPlan(plan, id);
  if (!payload.instrument_id) {
    const raw = String(plan.instrument || "").trim().toUpperCase();
    const symbol = INSTRUMENT_ALIASES[raw] || raw;
    if (symbol) {
      const { data: instrument, error: instrumentError } = await supabase.from("instruments").select("id").eq("symbol", symbol).maybeSingle();
      if (instrumentError) throw instrumentError;
      if (instrument?.id) payload.instrument_id = instrument.id;
    }
  }
  if (!payload.instrument_id) throw new Error(`Instrument "${plan.instrument || ""}" could not be resolved.`);
  if (!payload.id) delete payload.id;
  if (!payload.planned_at) delete payload.planned_at;
  const { data, error } = await supabase.from("trade_plans").insert(payload).select(planSelect).single();
  if (error) throw error;
  return fromDbPlan(data);
}

export async function update(id, changes, userId) {
  ensureConfigured();
  const ownerId = await requireUserId(userId);
  const payload = toDbPlan(changes, ownerId);
  if (!payload.instrument_id && changes.instrument) {
    const raw = String(changes.instrument).trim().toUpperCase();
    const symbol = INSTRUMENT_ALIASES[raw] || raw;
    const { data: instrument, error: instrumentError } = await supabase.from("instruments").select("id").eq("symbol", symbol).maybeSingle();
    if (instrumentError) throw instrumentError;
    if (instrument?.id) payload.instrument_id = instrument.id;
  }
  delete payload.id;
  delete payload.user_id;
  Object.keys(payload).forEach((key) => payload[key] === undefined && delete payload[key]);
  const { data, error } = await supabase.from("trade_plans").update(payload).eq("id", id).eq("user_id", ownerId).select(planSelect).single();
  if (error) throw error;
  return fromDbPlan(data);
}

export async function remove(id, userId) {
  ensureConfigured();
  const ownerId = await requireUserId(userId);
  const { error } = await supabase.from("trade_plans").delete().eq("id", id).eq("user_id", ownerId);
  if (error) throw error;
}

export async function createReview(tradePlanId, review, userId) {
  ensureConfigured();
  const ownerId = await requireUserId(userId);
  const { data, error } = await supabase.from("trade_reviews").upsert({ trade_plan_id: tradePlanId, ...review }).select().single();
  if (error) throw error;
  // RLS validates ownership through trade_plans; fetch the plan to return a consistent shape.
  return get(tradePlanId, ownerId).then((plan) => ({ ...plan, review: data }));
}

export async function getReview(tradePlanId, userId) {
  ensureConfigured();
  const ownerId = await requireUserId(userId);
  const plan = await get(tradePlanId, ownerId);
  if (!plan) return null;
  return fetchOne(supabase.from("trade_reviews").select("*").eq("trade_plan_id", tradePlanId).maybeSingle());
}

export async function deleteReview(tradePlanId, userId) {
  ensureConfigured();
  await requireUserId(userId);
  const { error } = await supabase.from("trade_reviews").delete().eq("trade_plan_id", tradePlanId);
  if (error) throw error;
}
