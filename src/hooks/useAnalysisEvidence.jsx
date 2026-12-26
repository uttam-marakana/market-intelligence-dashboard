import { useCallback } from "react";
import { useAuth } from "../features/auth/hooks/useAuth";
import { listEvidence, addEvidence, replaceEvidence, updateScenarios, updateInvalidation } from "../services/supabase/repositories/analysisRepository";

export function useAnalysisEvidence() {
  const { user } = useAuth();
  return {
    listEvidence: useCallback((id) => listEvidence(id, user.id), [user?.id]),
    addEvidence: useCallback((id, payload) => addEvidence(id, payload, user.id), [user?.id]),
    replaceEvidence: useCallback((id, payload) => replaceEvidence(id, payload, user.id), [user?.id]),
    updateScenarios: useCallback((id, payload) => updateScenarios(id, payload, user.id), [user?.id]),
    updateInvalidation: useCallback((id, payload) => updateInvalidation(id, payload, user.id), [user?.id]),
  };
}
