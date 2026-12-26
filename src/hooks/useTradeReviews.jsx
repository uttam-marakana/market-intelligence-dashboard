import { useCallback } from "react";
import { useAuth } from "../features/auth/hooks/useAuth";
import { createReview, getReview, deleteReview } from "../services/supabase/repositories/tradeRepository";

export function useTradeReviews() {
  const { user } = useAuth();
  const get = useCallback((tradePlanId) => getReview(tradePlanId, user.id), [user?.id]);
  const save = useCallback((tradePlanId, payload) => createReview(tradePlanId, payload, user.id), [user?.id]);
  const remove = useCallback((tradePlanId) => deleteReview(tradePlanId, user.id), [user?.id]);
  return { getReview: get, saveReview: save, deleteReview: remove };
}
