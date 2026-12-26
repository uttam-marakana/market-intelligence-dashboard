import { supabase } from "../client";
import { ensureConfigured, requireUserId, fetchMany, fetchOne } from "./_helpers";
const select = "*,instruments(id,symbol,name,exchange,instrument_type),analysis_evidence(*)";
const toDbAnalysis = (analysis, userId) => ({
  user_id: userId,
  instrument_id: analysis.instrumentId ?? analysis.instrument_id ?? null,
  market_snapshot_id: analysis.marketSnapshotId ?? analysis.market_snapshot_id ?? null,
  analysis_timeframe: analysis.timeframe ?? analysis.analysisTimeframe ?? null,
  spot_price: analysis.spotPrice ?? analysis.spot_price ?? null,
  market_regime: analysis.marketRegime ?? analysis.market_regime ?? null,
  bias: analysis.bias ?? null,
  confidence: analysis.confidence ?? null,
  thesis: analysis.thesis ?? null,
  invalidation: analysis.invalidation ?? null,
  scenario: analysis.scenarios ?? analysis.scenario ?? {},
});
const toDbEvidence = (analysisId, item) => ({
  analysis_id: analysisId,
  evidence_type: item.evidenceType ?? item.evidence_type ?? "general",
  title: item.title ?? null,
  description: item.description ?? null,
  source_reference: item.sourceReference ?? item.source_reference ?? item.source ?? null,
  snapshot_id: item.snapshotId ?? item.snapshot_id ?? null,
  metadata: item.metadata ?? {},
});
function fromRow(row) { if (!row) return row; return { ...row, timeframe: row.analysis_timeframe, instrumentType: row.instruments?.instrument_type ?? null }; }
export async function list(userId, { instrumentId, limit = 100 } = {}) { if (!supabase) return []; const id = await requireUserId(userId); let q=supabase.from("analyses").select(select).eq("user_id",id).order("created_at",{ascending:false}).limit(limit); if(instrumentId) q=q.eq("instrument_id",instrumentId); return (await fetchMany(q)).map(fromRow); }
export async function get(id,userId){ensureConfigured();const ownerId=await requireUserId(userId);return fromRow(await fetchOne(supabase.from("analyses").select(select).eq("id",id).eq("user_id",ownerId).maybeSingle()));}
export async function create(analysis,userId){ensureConfigured();const ownerId=await requireUserId(userId);const evidence=analysis.evidence??[];const {data,error}=await supabase.from("analyses").insert(toDbAnalysis(analysis,ownerId)).select(select).single();if(error)throw error;if(evidence.length)await replaceEvidence(data.id,evidence,ownerId);return get(data.id,ownerId);}
export async function update(id,changes,userId){ensureConfigured();const ownerId=await requireUserId(userId);const payload=toDbAnalysis(changes,ownerId);delete payload.user_id;Object.keys(payload).forEach(k=>payload[k]===undefined&&delete payload[k]);const evidence=changes.evidence;const {error}=await supabase.from("analyses").update(payload).eq("id",id).eq("user_id",ownerId);if(error)throw error;if(evidence)await replaceEvidence(id,evidence,ownerId);return get(id,ownerId);}
export async function remove(id,userId){ensureConfigured();const ownerId=await requireUserId(userId);const {error}=await supabase.from("analyses").delete().eq("id",id).eq("user_id",ownerId);if(error)throw error;}
export async function listEvidence(analysisId,userId){ensureConfigured();const ownerId=await requireUserId(userId);if(!(await get(analysisId,ownerId)))return [];return fetchMany(supabase.from("analysis_evidence").select("*").eq("analysis_id",analysisId).order("created_at",{ascending:true}));}
export async function addEvidence(analysisId,evidence,userId){ensureConfigured();const ownerId=await requireUserId(userId);if(!(await get(analysisId,ownerId)))throw new Error("Analysis not found.");const {data,error}=await supabase.from("analysis_evidence").insert(toDbEvidence(analysisId,evidence)).select().single();if(error)throw error;return data;}
export async function replaceEvidence(analysisId,evidence,userId){ensureConfigured();const ownerId=await requireUserId(userId);if(!(await get(analysisId,ownerId)))throw new Error("Analysis not found.");const {error:de}=await supabase.from("analysis_evidence").delete().eq("analysis_id",analysisId);if(de)throw de;if(!evidence.length)return [];const {data,error}=await supabase.from("analysis_evidence").insert(evidence.map(x=>toDbEvidence(analysisId,x))).select();if(error)throw error;return data;}
export async function updateScenarios(id,scenarios,userId){return update(id,{scenario:scenarios},userId);}
export async function updateInvalidation(id,invalidation,userId){return update(id,{invalidation},userId);}
