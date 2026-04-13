import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import type { Message } from "@/components/ChatMessage";

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: string;
}

interface ConversationContextType {
  conversations: Conversation[];
  activeConversationId: string | null;
  activeMessages: Message[];
  startNewConversation: () => void;
  addMessage: (message: Message) => void;
  openConversation: (id: string) => void;
  deleteConversation: (id: string) => void;
}

const ConversationContext = createContext<ConversationContextType | null>(null);

const STORAGE_KEY = "datalens_conversations";

function generateTitle(text: string): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const words = cleaned.split(" ");
  if (words.length <= 8) return cleaned;
  return words.slice(0, 7).join(" ") + "…";
}

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveConversations(convos: Conversation[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(convos));
}

export function ConversationProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>(loadConversations);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  const activeMessages = conversations.find((c) => c.id === activeConversationId)?.messages ?? [];

  const startNewConversation = useCallback(() => {
    setActiveConversationId(null);
  }, []);

  const addMessage = useCallback((message: Message) => {
    setConversations((prev) => {
      if (!message._convId && message.role === "user") {
        const newId = crypto.randomUUID();
        message._convId = newId;
        const newConvo: Conversation = {
          id: newId,
          title: generateTitle(message.content),
          messages: [message],
          createdAt: new Date().toISOString(),
        };
        setTimeout(() => setActiveConversationId(newId), 0);
        return [newConvo, ...prev];
      }

      const convId = message._convId;
      return prev.map((c) =>
        c.id === convId ? { ...c, messages: [...c.messages, message] } : c
      );
    });
  }, []);

  const openConversation = useCallback((id: string) => {
    setActiveConversationId(id);
  }, []);

  const deleteConversation = useCallback((id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    setActiveConversationId((current) => (current === id ? null : current));
  }, []);

  return (
    <ConversationContext.Provider
      value={{
        conversations,
        activeConversationId,
        activeMessages,
        startNewConversation,
        addMessage,
        openConversation,
        deleteConversation,
      }}
    >
      {children}
    </ConversationContext.Provider>
  );
}

export function useConversation() {
  const ctx = useContext(ConversationContext);
  if (!ctx) throw new Error("useConversation must be used within ConversationProvider");
  return ctx;
}
