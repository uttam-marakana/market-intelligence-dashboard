import {supabase} from "../client";
import {requireUserId} from "./_helpers";
export async function list(userId,{limit=25}={}){if(!supabase)return [];const id=await requireUserId(userId);const {data,error}=await supabase.from("backtest_runs").select("*").eq("user_id",id).order("created_at",{ascending:false}).limit(limit);if(error)throw error;return data||[];}
export async function create(result,userId){if(!supabase)return null;const id=await requireUserId(userId);const {data,error}=await supabase.from("backtest_runs").insert({user_id:id,instrument_id:result.config.instrumentId||null,strategy:result.config.strategy,config:result.config,metrics:result.metrics,trades:result.trades,equity_curve:result.equityCurve}).select().single();if(error)throw error;return data;}
