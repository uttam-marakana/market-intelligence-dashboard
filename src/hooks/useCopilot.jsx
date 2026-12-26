import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../features/auth/hooks/useAuth';
import { askCopilot } from '../services/copilot/copilotService';
import { listConversations, createConversation, updateConversation, deleteConversation } from '../services/supabase/repositories/copilotRepository';

export function useCopilot() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const rows = await listConversations(user?.id);
      setConversations(rows || []);
      setActiveId((current) => current || rows?.[0]?.id || null);
      setError(null);
    } catch (e) {
      setConversations([]);
      setError(e);
    } finally {
      setLoadingHistory(false);
    }
  }, [user?.id]);

  useEffect(() => { void load(); }, [load]);

  const ask = useCallback(async (args) => {
    const question = String(args.question || '').trim();
    if (!question) {
      const e = new Error('Enter a question first.');
      setError(e);
      throw e;
    }

    setLoading(true);
    setError(null);

    try {
      const current = conversations.find((item) => item.id === activeId);
      const history = Array.isArray(current?.messages) ? current.messages.slice(-12) : [];
      const output = await askCopilot({ ...args, history });
      const now = new Date().toISOString();
      const messages = [
        ...history,
        { role: 'user', content: question, createdAt: now },
        { role: 'assistant', content: output, createdAt: new Date().toISOString() },
      ];

      if (user) {
        try {
          if (activeId && !String(activeId).startsWith('local-')) {
            const saved = await updateConversation(
              activeId,
              { messages, title: current?.title || question.slice(0, 70), updated_at: new Date().toISOString() },
              user.id,
            );
            setConversations((items) => items.map((item) => item.id === activeId ? saved : item));
          } else {
            const saved = await createConversation({ title: question.slice(0, 70), messages }, user.id);
            if (saved) {
              setConversations((items) => [saved, ...items.filter((item) => item.id !== activeId)]);
              setActiveId(saved.id);
            }
          }
        } catch (persistError) {
          console.warn('Copilot response generated but history persistence failed:', persistError);
          const localId = activeId && String(activeId).startsWith('local-') ? activeId : `local-${Date.now()}`;
          const localConversation = {
            id: localId,
            title: current?.title || question.slice(0, 70),
            messages,
            updated_at: new Date().toISOString(),
            localOnly: true,
          };
          setConversations((items) => {
            const exists = items.some((item) => item.id === localId);
            return exists
              ? items.map((item) => item.id === localId ? localConversation : item)
              : [localConversation, ...items];
          });
          setActiveId(localId);
        }
      } else {
        const localConversation = {
          id: activeId || `local-${Date.now()}`,
          title: current?.title || question.slice(0, 70),
          messages,
          updated_at: new Date().toISOString(),
          localOnly: true,
        };
        setConversations((items) => {
          const exists = items.some((item) => item.id === localConversation.id);
          return exists
            ? items.map((item) => item.id === localConversation.id ? localConversation : item)
            : [localConversation, ...items];
        });
        setActiveId(localConversation.id);
      }

      return output;
    } catch (e) {
      setError(e);
      throw e;
    } finally {
      setLoading(false);
    }
  }, [activeId, conversations, user]);

  const startNew = useCallback(() => {
    setActiveId(null);
    setError(null);
  }, []);

  const remove = useCallback(async (id) => {
    if (user && !String(id).startsWith('local-')) await deleteConversation(id, user.id);
    setConversations((items) => items.filter((item) => item.id !== id));
    if (activeId === id) setActiveId(null);
  }, [activeId, user]);

  const active = conversations.find((item) => item.id === activeId) || null;
  return { conversations, active, activeId, setActiveId, ask, startNew, remove, loading, loadingHistory, error, reload: load };
}
