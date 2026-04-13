import { useState } from "react";
import { Sparkles, Copy, Check, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataChart } from "@/components/DataChart";
import { DataTable } from "@/components/DataTable";
import type { QuerySuccess } from "@/lib/api";

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  sql?: string;
  result?: QuerySuccess;
  _convId?: string;
}

interface ChatMessageProps {
  message: Message;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const [sqlExpanded, setSqlExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const copySQL = () => {
    if (message.sql) {
      navigator.clipboard.writeText(message.sql);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (message.role === "user") {
    return (
      <div className="flex justify-end animate-fade-in">
        <div className="max-w-lg bg-primary text-primary-foreground rounded-2xl rounded-br-md px-4 py-3 text-sm">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 animate-slide-up">
      <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
        <Sparkles className="h-4 w-4 text-primary" />
      </div>

      <div className="flex-1 min-w-0 space-y-4">
        <div className="text-sm text-foreground leading-relaxed">
          <p>{message.content}</p>
        </div>

        {message.result && (
          <>
            <DataChart data={message.result.data} visualization={message.result.visualization} />
            <DataTable columns={message.result.columns} data={message.result.data} />
          </>
        )}

        {message.result?.explanation && (
          <div className="bg-primary/5 border border-primary/15 rounded-lg p-3 text-sm">
            <p className="text-primary font-medium text-xs uppercase tracking-wider mb-1">Explicacao</p>
            <p className="text-foreground/80">{message.result.explanation}</p>
          </div>
        )}

        {message.sql && (
          <div className="rounded-lg border border-border overflow-hidden">
            <button
              onClick={() => setSqlExpanded(!sqlExpanded)}
              className="w-full flex items-center justify-between px-3 py-2 bg-muted/50 hover:bg-muted transition-colors text-xs font-medium text-muted-foreground"
            >
              <span>SQL Gerado</span>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={(e) => {
                    e.stopPropagation();
                    copySQL();
                  }}
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-success" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </Button>
                {sqlExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </div>
            </button>
            {sqlExpanded && (
              <pre className="p-3 text-xs font-mono bg-muted/30 text-foreground/80 overflow-x-auto">
                {message.sql}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
