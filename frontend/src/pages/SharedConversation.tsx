import { useParams } from "react-router-dom";
import { ChatMessage } from "@/components/ChatMessage";
import { Sparkles } from "lucide-react";
import type { Conversation } from "@/contexts/ConversationContext";

const STORAGE_KEY = "datalens_conversations";

function loadConversation(id: string): Conversation | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const convos: Conversation[] = raw ? JSON.parse(raw) : [];
    return convos.find((c) => c.id === id) ?? null;
  } catch {
    return null;
  }
}

export default function SharedConversation() {
  const { id } = useParams<{ id: string }>();
  const conversation = id ? loadConversation(id) : null;

  if (!conversation) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <div className="text-center space-y-3">
          <Sparkles className="h-10 w-10 text-muted-foreground mx-auto" />
          <h1 className="text-xl font-semibold">Conversa não encontrada</h1>
          <p className="text-muted-foreground text-sm">Este link de compartilhamento é inválido ou a conversa foi removida.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="h-14 border-b border-border flex items-center px-4 bg-card/50 backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="font-semibold text-base text-foreground tracking-tight">DataLens AI</span>
          <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full ml-2">Somente leitura</span>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <div className="space-y-1">
          <h1 className="text-lg font-semibold text-foreground">{conversation.title}</h1>
          <p className="text-xs text-muted-foreground">
            Compartilhado em {new Date(conversation.createdAt).toLocaleDateString("pt-BR")}
          </p>
        </div>
        {conversation.messages.map((msg) => (
          <ChatMessage key={msg.id} message={msg} />
        ))}
      </div>
    </div>
  );
}
