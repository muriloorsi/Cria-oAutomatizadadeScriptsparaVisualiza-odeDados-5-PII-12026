import { type ComponentType, useState } from "react";
import {
  MessageSquarePlus,
  LayoutDashboard,
  Search,
  FileText,
  Star,
  LogOut,
  Clock,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  SidebarHeader,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useConversation } from "@/contexts/ConversationContext";

export type AppSection = "dashboard" | "consultas" | "relatorios" | "favoritos";

const navItems: { key: AppSection; title: string; icon: ComponentType<{ className?: string }> }[] = [
  { key: "dashboard", title: "Dashboard", icon: LayoutDashboard },
  { key: "consultas", title: "Consultas", icon: Search },
  { key: "relatorios", title: "Relatórios", icon: FileText },
  { key: "favoritos", title: "Favoritos", icon: Star },
];

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Agora";
  if (mins < 60) return `${mins}min atrás`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h atrás`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Ontem";
  return `${days} dias atrás`;
}

interface AppSidebarProps {
  activeSection: AppSection;
  onSectionChange: (section: AppSection) => void;
}

export function AppSidebar({ activeSection, onSectionChange }: AppSidebarProps) {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const navigate = useNavigate();
  const { conversations, activeConversationId, startNewConversation, openConversation, deleteConversation } = useConversation();
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const handleLogout = () => {
    localStorage.removeItem("datalens_auth");
    navigate("/login");
  };

  const confirmDelete = () => {
    if (deleteTarget) {
      deleteConversation(deleteTarget);
      setDeleteTarget(null);
    }
  };

  return (
    <>
      <Sidebar collapsible="icon" className="border-r border-sidebar-border">
        <SidebarHeader className="p-4">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center shrink-0">
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            </div>
            {!collapsed && (
              <span className="font-semibold text-base text-foreground tracking-tight">
                DataLens AI
              </span>
            )}
          </div>
        </SidebarHeader>

        <SidebarContent className="scrollbar-thin">
          <div className="px-3 mb-1">
            <Button
              variant="outline"
              className="w-full justify-start gap-2 border-dashed border-border hover:bg-secondary"
              size={collapsed ? "icon" : "default"}
              onClick={() => {
                onSectionChange("consultas");
                startNewConversation();
              }}
            >
              <MessageSquarePlus className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Nova consulta</span>}
            </Button>
          </div>

          <SidebarGroup>
            <SidebarGroupLabel className="text-muted-foreground text-xs uppercase tracking-wider">
              Navegação
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {navItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      className={`hover:bg-secondary ${activeSection === item.key ? "bg-secondary text-foreground" : ""}`}
                      onClick={() => onSectionChange(item.key)}
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span>{item.title}</span>}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <Separator className="mx-3 w-auto" />

          {!collapsed && (
            <SidebarGroup>
              <SidebarGroupLabel className="text-muted-foreground text-xs uppercase tracking-wider">
                <Clock className="h-3 w-3 mr-1 inline" />
                Histórico
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {conversations.length === 0 ? (
                    <p className="text-xs text-muted-foreground px-3 py-2">Nenhuma consulta ainda</p>
                  ) : (
                    conversations.map((conv) => (
                      <SidebarMenuItem key={conv.id}>
                        <SidebarMenuButton
                          className={`hover:bg-secondary h-auto py-2 group/item ${conv.id === activeConversationId ? "bg-secondary text-foreground" : ""}`}
                          onClick={() => openConversation(conv.id)}
                        >
                          <div className="flex items-center justify-between w-full min-w-0 gap-1">
                            <div className="flex flex-col items-start gap-0.5 min-w-0 flex-1">
                              <span className="text-sm truncate w-full">{conv.title}</span>
                              <span className="text-xs text-muted-foreground">{timeAgo(conv.createdAt)}</span>
                            </div>
                            <button
                              className="opacity-0 group-hover/item:opacity-100 transition-opacity p-1 rounded hover:bg-destructive/10 hover:text-destructive shrink-0"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTarget(conv.id);
                              }}
                              title="Excluir conversa"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))
                  )}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
        </SidebarContent>

        <SidebarFooter className="p-3 border-t border-sidebar-border">
          <div className="flex items-center gap-2.5">
            <Avatar className="h-8 w-8 shrink-0">
              <AvatarFallback className="bg-primary/15 text-primary text-xs font-medium">
                MC
              </AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate text-foreground">Maria Costa</p>
                <p className="text-xs text-muted-foreground truncate">maria@empresa.com</p>
              </div>
            )}
            {!collapsed && (
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground" onClick={handleLogout} title="Sair">
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        </SidebarFooter>
      </Sidebar>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir conversa</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir esta conversa? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
