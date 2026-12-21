import { useState, type ReactNode } from "react";
import { Inbox, ListChecks, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

interface AppShellProps {
  email: string;
  avatarUrl: string | null;
  initialTab?: "tasks" | "tickets" | "account";
  onSignOut: () => void;
  tasks: ReactNode;
  tickets: ReactNode;
  account: ReactNode;
}

export function AppShell({
  email,
  avatarUrl,
  initialTab = "tasks",
  onSignOut,
  tasks,
  tickets,
  account,
}: AppShellProps) {
  const [activeTab, setActiveTab] = useState<
    "tasks" | "tickets" | "account"
  >(initialTab);

  return (
    <main className="flex min-h-screen flex-col bg-linear-to-r from-blue-500 to-purple-500 p-8 text-white">
      <header
        id="inicio"
        className="mx-auto mb-8 flex w-full max-w-5xl flex-col items-center justify-between gap-4 sm:flex-row"
      >
        <h1 className="text-5xl font-bold italic tracking-tighter">
          ✅ TurboTask
        </h1>
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-white/30 bg-blue-950/40 text-white">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="size-full object-cover" />
            ) : (
              <UserRound aria-hidden="true" className="size-5" />
            )}
          </span>
          <span className="max-w-56 truncate text-xs text-white/80">
            {email}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-white/40 bg-blue-950/30 text-white hover:bg-white/10 hover:text-white"
            onClick={onSignOut}
          >
            Sair
          </Button>
        </div>
      </header>

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          if (value === "tasks" || value === "tickets" || value === "account") {
            setActiveTab(value);
          }
        }}
        className="w-full flex-1"
      >
        <TabsList className="mx-auto grid w-full max-w-3xl grid-cols-3 bg-blue-950/50">
          <TabsTrigger value="tasks">
            <ListChecks /> Tarefas
          </TabsTrigger>
          <TabsTrigger value="tickets">
            <Inbox /> Chamados
          </TabsTrigger>
          <TabsTrigger value="account">
            <UserRound /> Conta
          </TabsTrigger>
        </TabsList>
        <TabsContent
          value="tasks"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          {tasks}
        </TabsContent>
        <TabsContent
          value="tickets"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          {tickets}
        </TabsContent>
        <TabsContent
          value="account"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          {account}
        </TabsContent>
      </Tabs>
    </main>
  );
}
