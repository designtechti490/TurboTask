import { useState } from "react";
import { AppShell } from "@/components/app-shell";
import { AuthPage } from "@/features/auth/auth-page";
import { useAuth } from "@/features/auth/use-auth";
import { AccountPanel } from "@/features/account/account-panel";
import { LandingPage } from "@/features/landing/landing-page";
import { TasksPanel } from "@/features/tasks/tasks-panel";
import { TicketsPanel } from "@/features/tickets/tickets-panel";

function App() {
  const auth = useAuth();
  const [showAuth, setShowAuth] = useState(false);
  const [initialTab, setInitialTab] = useState<
    "tasks" | "tickets" | "account"
  >("tasks");
  const [accountTarget, setAccountTarget] = useState<
    "profile" | "settings" | undefined
  >();

  if (auth.loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-linear-to-r from-blue-500 to-purple-500 p-4 text-white">
        <p>Carregando sessão...</p>
      </main>
    );
  }

  if (!auth.session) {
    return showAuth ? (
      <AuthPage auth={auth} onBack={() => setShowAuth(false)} />
    ) : (
      <LandingPage
        onEnter={() => {
          setInitialTab("tasks");
          setAccountTarget(undefined);
          setShowAuth(true);
        }}
        onAccountEnter={(target) => {
          setInitialTab("account");
          setAccountTarget(target);
          setShowAuth(true);
        }}
      />
    );
  }

  const { user } = auth.session;
  const isIT = user.app_metadata.role === "it";

  return (
    <AppShell
      email={user.email ?? ""}
      avatarUrl={auth.avatarUrl}
      initialTab={initialTab}
      onSignOut={auth.signOut}
      tasks={<TasksPanel userId={user.id} />}
      tickets={<TicketsPanel userId={user.id} isIT={isIT} />}
      account={
        <AccountPanel
          user={user}
          avatarUrl={auth.avatarUrl}
          target={accountTarget}
        />
      }
    />
  );
}

export default App;
