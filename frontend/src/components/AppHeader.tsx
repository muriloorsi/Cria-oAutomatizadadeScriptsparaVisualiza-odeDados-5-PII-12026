import { Download, Share2, Copy, Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useConversation } from "@/contexts/ConversationContext";
import { exportCSV, exportPDF } from "@/lib/export";
import { useToast } from "@/hooks/use-toast";

interface AppHeaderProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function AppHeader({ darkMode, onToggleDarkMode }: AppHeaderProps) {
  const { activeMessages, activeConversationId } = useConversation();
  const { toast } = useToast();

  const handleExportCSV = () => {
    if (activeMessages.length === 0) {
      toast({ title: "Nenhum dado", description: "Faça uma consulta primeiro.", variant: "destructive" });
      return;
    }
    exportCSV(activeMessages);
    toast({ title: "CSV exportado", description: "Download iniciado." });
  };

  const handleExportPDF = () => {
    if (activeMessages.length === 0) {
      toast({ title: "Nenhum dado", description: "Faça uma consulta primeiro.", variant: "destructive" });
      return;
    }
    exportPDF(activeMessages);
  };

  const handleCopySQL = async () => {
    const sqlMessage = activeMessages.find((m) => m.role === "assistant" && m.sql);
    if (!sqlMessage?.sql) {
      toast({ title: "Nenhum SQL disponível", description: "Faça uma consulta primeiro.", variant: "destructive" });
      return;
    }
    await navigator.clipboard.writeText(sqlMessage.sql);
    toast({ title: "SQL copiado com sucesso", description: "O SQL foi copiado para a área de transferência." });
  };

  const handleShare = async () => {
    if (!activeConversationId) {
      toast({ title: "Nenhuma conversa ativa", description: "Inicie uma consulta primeiro.", variant: "destructive" });
      return;
    }
    const shareUrl = `${window.location.origin}/shared/${activeConversationId}`;
    await navigator.clipboard.writeText(shareUrl);
    toast({ title: "Link copiado para compartilhamento", description: "Envie o link para que outros visualizem esta conversa." });
  };

  return (
    <header className="h-14 border-b border-border flex items-center justify-between px-4 bg-card/50 backdrop-blur-sm shrink-0">
      <div className="flex items-center gap-2">
        <SidebarTrigger className="text-muted-foreground hover:text-foreground" />
        <span className="text-sm font-medium text-muted-foreground hidden sm:inline">
          DataLens AI
        </span>
      </div>

      <div className="flex items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground">
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Exportar</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={handleExportCSV}>Exportar como CSV</DropdownMenuItem>
            <DropdownMenuItem onClick={handleExportPDF}>Exportar como PDF</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground" onClick={handleShare}>
          <Share2 className="h-4 w-4" />
          <span className="hidden sm:inline">Compartilhar</span>
        </Button>

        <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-foreground" onClick={handleCopySQL}>
          <Copy className="h-4 w-4" />
          <span className="hidden sm:inline">Copiar SQL</span>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-foreground"
          onClick={onToggleDarkMode}
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>
    </header>
  );
}
