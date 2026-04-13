import { useState, useRef, useEffect } from "react";
import { ChatInput } from "@/components/ChatInput";
import { ChatMessage, type Message } from "@/components/ChatMessage";
import { SuggestionChips } from "@/components/SuggestionChips";
import { Sparkles } from "lucide-react";
import { useConversation } from "@/contexts/ConversationContext";
import { buildFallbackSql, executeQuery, generateSql } from "@/lib/api";
import type { AppSection } from "@/components/AppSidebar";

const INITIAL_SUGGESTIONS = [
  "Qual o total de vendas dos últimos 3 meses?",
  "Mostre o ticket médio por região",
  "Compare a receita mensal deste ano",
  "Top 10 produtos mais vendidos",
  "Taxa de conversão do funil de vendas",
  "Distribuição de clientes por segmento",
];

interface ChatAreaProps {
  activeSection: AppSection;
}

export function ChatArea({ activeSection }: ChatAreaProps) {
  const { activeConversationId, activeMessages, addMessage } = useConversation();
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const convIdRef = useRef<string | null>(activeConversationId);

  useEffect(() => {
    convIdRef.current = activeConversationId;
  }, [activeConversationId]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [activeMessages]);

  const handleSend = async (text: string) => {
    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: text,
      timestamp: new Date(),
      _convId: convIdRef.current ?? undefined,
    };

    addMessage(userMessage);
    setIsLoading(true);

    // aguarda contexto definir id da conversa em novos chats
    await new Promise((resolve) => setTimeout(resolve, 80));

    const currentConvId = convIdRef.current || userMessage._convId || "default";

    try {
      const generated = await generateSql(text, currentConvId);

      if (generated.ok) {
        addMessage({
          id: (Date.now() + 1).toString(),
          role: "assistant",
          content: generated.explanation || "Consulta executada com sucesso.",
          timestamp: new Date(),
          sql: generated.query,
          result: generated,
          _convId: currentConvId,
        });
        return;
      }

      // fallback para manter o front validavel quando a IA estiver sem quota/chave
      if (generated.error.code === "AI_QUOTA_EXCEEDED" || generated.error.code === "REQUEST_FAILED") {
        const fallbackSql = buildFallbackSql(text);
        const fallback = await executeQuery(fallbackSql, currentConvId);

        if (fallback.ok) {
          addMessage({
            id: (Date.now() + 1).toString(),
            role: "assistant",
            content:
              "IA indisponivel no momento. Executei uma consulta de fallback para manter a analise funcionando.",
            timestamp: new Date(),
            sql: fallback.query,
            result: fallback,
            _convId: currentConvId,
          });
          return;
        }
      }

      addMessage({
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: `Erro: ${generated.error.message}`,
        timestamp: new Date(),
        _convId: currentConvId,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Falha inesperada na requisicao.";
      addMessage({
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: `Erro: ${errorMessage}`,
        timestamp: new Date(),
        _convId: currentConvId,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const isEmpty = activeMessages.length === 0;
  const lastAssistantMessage = [...activeMessages].reverse().find((msg) => msg.role === "assistant");

  if (activeSection === "dashboard") {
    return (
      <div className="flex-1 p-6 overflow-y-auto">
        <div className="max-w-4xl mx-auto space-y-4">
          <h2 className="text-xl font-semibold">Dashboard</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-lg border border-border p-4 bg-card">
              <p className="text-xs text-muted-foreground uppercase">Mensagens</p>
              <p className="text-2xl font-semibold mt-1">{activeMessages.length}</p>
            </div>
            <div className="rounded-lg border border-border p-4 bg-card">
              <p className="text-xs text-muted-foreground uppercase">Consultas com SQL</p>
              <p className="text-2xl font-semibold mt-1">{activeMessages.filter((m) => m.sql).length}</p>
            </div>
            <div className="rounded-lg border border-border p-4 bg-card">
              <p className="text-xs text-muted-foreground uppercase">Linhas no ultimo resultado</p>
              <p className="text-2xl font-semibold mt-1">{lastAssistantMessage?.result?.rowCount ?? 0}</p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            Use a aba <strong>Consultas</strong> para executar perguntas e preencher este painel.
          </p>
        </div>
      </div>
    );
  }

  if (activeSection === "relatorios") {
    return (
      <div className="flex-1 p-6 overflow-y-auto">
        <div className="max-w-4xl mx-auto space-y-4">
          <h2 className="text-xl font-semibold">Relatórios</h2>
          {!lastAssistantMessage?.result ? (
            <p className="text-sm text-muted-foreground">
              Nenhum relatório disponível ainda. Faça uma consulta na aba <strong>Consultas</strong>.
            </p>
          ) : (
            <ChatMessage message={lastAssistantMessage} />
          )}
        </div>
      </div>
    );
  }

  if (activeSection === "favoritos") {
    return (
      <div className="flex-1 p-6 overflow-y-auto">
        <div className="max-w-4xl mx-auto space-y-3">
          <h2 className="text-xl font-semibold">Favoritos</h2>
          <p className="text-sm text-muted-foreground">
            Funcionalidade pronta para a proxima etapa. No momento, use o histórico para revisitar consultas.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {isEmpty ? (
        <div className="flex-1 flex flex-col items-center justify-center px-4 animate-fade-in">
          <div className="max-w-2xl w-full text-center space-y-8">
            <div className="space-y-3">
              <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
                <Sparkles className="h-8 w-8 text-primary" />
              </div>
              <h1 className="text-3xl font-semibold tracking-tight text-foreground">
                Como posso ajudar?
              </h1>
              <p className="text-muted-foreground text-base max-w-md mx-auto">
                Faça perguntas sobre seus dados em linguagem natural. Eu gero análises, gráficos e relatórios instantaneamente.
              </p>
            </div>

            <SuggestionChips
              suggestions={INITIAL_SUGGESTIONS}
              onSelect={handleSend}
            />

            <div className="max-w-xl mx-auto w-full">
              <ChatInput onSend={handleSend} isLoading={isLoading} />
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto scrollbar-thin px-4 py-6">
            <div className="max-w-4xl mx-auto space-y-6">
              {activeMessages.map((msg) => (
                <ChatMessage key={msg.id} message={msg} />
              ))}
              {isLoading && (
                <div className="flex items-start gap-3 animate-fade-in">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Sparkles className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex items-center gap-1.5 pt-2">
                    <div className="h-2 w-2 rounded-full bg-primary animate-typing-dot-1" />
                    <div className="h-2 w-2 rounded-full bg-primary animate-typing-dot-2" />
                    <div className="h-2 w-2 rounded-full bg-primary animate-typing-dot-3" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          <div className="border-t border-border p-4 bg-card/30 backdrop-blur-sm">
            <div className="max-w-4xl mx-auto">
              <ChatInput onSend={handleSend} isLoading={isLoading} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
