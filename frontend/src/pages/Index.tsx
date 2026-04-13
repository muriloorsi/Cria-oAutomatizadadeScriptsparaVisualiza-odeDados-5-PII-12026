import { useState } from "react";
import { AppSidebar, type AppSection } from "@/components/AppSidebar";
import { AppHeader } from "@/components/AppHeader";
import { ChatArea } from "@/components/ChatArea";
import { SidebarProvider } from "@/components/ui/sidebar";
import { ConversationProvider } from "@/contexts/ConversationContext";

const Index = () => {
  const [darkMode, setDarkMode] = useState(true);
  const [activeSection, setActiveSection] = useState<AppSection>("consultas");

  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
    document.documentElement.classList.toggle("dark");
  };

  // Initialize dark mode
  useState(() => {
    document.documentElement.classList.add("dark");
  });

  return (
    <ConversationProvider>
      <SidebarProvider>
        <div className="min-h-screen flex w-full">
          <AppSidebar activeSection={activeSection} onSectionChange={setActiveSection} />
          <div className="flex-1 flex flex-col min-w-0">
            <AppHeader darkMode={darkMode} onToggleDarkMode={toggleDarkMode} />
            <ChatArea activeSection={activeSection} />
          </div>
        </div>
      </SidebarProvider>
    </ConversationProvider>
  );
};

export default Index;
