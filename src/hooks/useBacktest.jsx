import {useCallback,useState} from "react";
import {useAuth} from "../features/auth/hooks/useAuth";
import {executeBacktest} from "../services/backtest/backtestService";
import * as repository from "../services/supabase/repositories/backtestRepository";
export function useBacktest(){const {user}=useAuth();const [state,setState]=useState({loading:false,error:null,result:null});const run=useCallback(async(config)=>{setState({loading:true,error:null,result:null});try{const result=await executeBacktest(config);if(user?.id)await repository.create(result,user.id);setState({loading:false,error:null,result});return result;}catch(error){setState({loading:false,error:error.message||"Backtest failed.",result:null});throw error;}},[user?.id]);return {...state,runBacktest:run};}
