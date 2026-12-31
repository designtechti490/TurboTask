import { useEffect, useState, type ReactNode } from "react";
import {
  Building2,
  CircleHelp,
  ChevronDown,
  Inbox,
  ListChecks,
  LogOut,
  Menu,
  Plus,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Timer,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import {
  PLAN_LIMITS,
  canAddDepartment,
  canUseFeature,
  getEffectivePlan,
  type PlanTier,
  type WorkspaceSubscription,
} from "@/lib/plans";
import {
  TomatoPomodoro,
  playPomodoroAlarm,
  playPomodoroTick,
  primePomodoroAudio,
} from "@/components/TomatoPomodoro";
import { FaqPanel } from "@/components/faq-panel";
import {
  NotificationButton,
  disablePush,
} from "@/components/notification-button";

interface AppShellProps {
  userId: string;
  email: string;
  avatarUrl: string | null;
  initialTab?: "tasks" | "tickets" | "pomodoro" | "account" | "admin";
  initialAccountTarget?: "profile" | "settings" | "integrations";
  onSignOut: () => void;
  tasks: (workspaceId: string | null) => ReactNode;
  tickets: (
    workspaceId: string | null,
    canManageWorkspace: boolean,
    plan?: PlanTier,
  ) => ReactNode;
  account: (target?: "profile" | "settings" | "integrations") => ReactNode;
}

interface Workspace {
  id: string;
  name: string;
  owner_id: string;
}

interface WorkspaceMember {
  id: string;
  user_id: string | null;
  email: string;
  role: "owner" | "admin" | "member";
  status: "active" | "invited";
  created_at: string;
}

interface WorkspaceDepartment {
  id: string;
  workspace_id: string;
  name: string;
}

type ActiveTab = "tasks" | "tickets" | "pomodoro" | "account" | "admin" | "faq";

export function AppShell({
  userId,
  email,
  avatarUrl,
  initialTab = "tasks",
  initialAccountTarget,
  onSignOut,
  tasks,
  tickets,
  account,
}: AppShellProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);
  const [accountTarget, setAccountTarget] = useState<
    "profile" | "settings" | "integrations" | undefined
  >(initialAccountTarget);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.innerWidth <= 425,
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 768,
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [membersState, setMembersState] = useState<{
    workspaceId: string;
    members: WorkspaceMember[];
  } | null>(null);
  const members =
    membersState?.workspaceId === workspaceId ? membersState.members : [];
  const [departmentsState, setDepartmentsState] = useState<{
    workspaceId: string;
    departments: WorkspaceDepartment[];
  } | null>(null);
  const departments =
    departmentsState?.workspaceId === workspaceId
      ? departmentsState.departments
      : [];
  const [subscriptionState, setSubscriptionState] = useState<{
    workspaceId: string;
    subscription: WorkspaceSubscription | null;
  } | null>(null);
  const subscription =
    subscriptionState?.workspaceId === workspaceId
      ? subscriptionState.subscription
      : null;
  const [newDepartmentName, setNewDepartmentName] = useState("");
  const [savingDepartment, setSavingDepartment] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [savingInvite, setSavingInvite] = useState(false);
  const [pomodoroMode, setPomodoroMode] = useState<"focus" | "break">("focus");
  const FOCUS_SECONDS = 25 * 60;
  const SHORT_BREAK_SECONDS = 5 * 60;
  const LONG_BREAK_SECONDS = 10 * 60;
  const [pomodoroRunning, setPomodoroRunning] = useState(false);
  const [pomodoroSecondsLeft, setPomodoroSecondsLeft] = useState(25 * 60);
  const [pomodoroTotalSeconds, setPomodoroTotalSeconds] = useState(25 * 60);
  const [breakLeavesCount, setBreakLeavesCount] = useState(0);
  const [completedCycles, setCompletedCycles] = useState(0);

  const activeWorkspace =
    workspaces.find((workspace) => workspace.id === workspaceId) ?? null;
  const currentMember = members.find(
    (member) =>
      member.user_id === userId ||
      member.email.toLowerCase() === email.toLowerCase(),
  );
  const canManageWorkspace =
    !!activeWorkspace &&
    (activeWorkspace.owner_id === userId || currentMember?.role === "admin");
  const pomodoroTime = `${Math.floor(pomodoroSecondsLeft / 60)
    .toString()
    .padStart(2, "0")}:${(pomodoroSecondsLeft % 60)
    .toString()
    .padStart(2, "0")}`;

  const isWorkspaceOwner =
    !!activeWorkspace &&
    (activeWorkspace.owner_id === userId || currentMember?.role === "owner");

  const effectivePlan: PlanTier = workspaceId
    ? getEffectivePlan(subscription)
    : "free";
  const canUseTickets =
    !!workspaceId && canUseFeature(effectivePlan, "tickets");
  const departmentLimit = workspaceId
    ? (subscription?.department_limit ??
      PLAN_LIMITS[effectivePlan].maxDepartments)
    : 0;
  const canCreateDepartment =
    isWorkspaceOwner &&
    canAddDepartment(effectivePlan, departments.length, departmentLimit);

  useEffect(() => {
    const fetchWorkspaces = async () => {
      const { data, error } = await supabase
        .from("workspaces")
        .select("id,name,owner_id")
        .order("created_at", { ascending: true });

      if (error) {
        toast("Erro ao carregar workspaces", {
          description: error.message,
          style: { background: "#7f1d1d", color: "white" },
        });
        return;
      }
      setWorkspaces((data ?? []) as Workspace[]);
    };

    void fetchWorkspaces();
  }, [userId]);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 425;
      setIsMobile(mobile);
      if (window.innerWidth < 768) setSidebarCollapsed(true);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!pomodoroRunning) return;

    const timer = window.setInterval(() => {
      playPomodoroTick();
      setPomodoroSecondsLeft((seconds) => {
        if (seconds > 1) return seconds - 1;

        window.clearInterval(timer);
        setPomodoroRunning(false);
        playPomodoroAlarm();

        if (pomodoroMode === "focus") {
          setCompletedCycles((count) => Math.min(count + 1, 4));
          setPomodoroMode("break");
          const isLongBreak = breakLeavesCount >= 4;
          const breakSeconds = isLongBreak
            ? LONG_BREAK_SECONDS
            : SHORT_BREAK_SECONDS;
          setPomodoroTotalSeconds(breakSeconds);
          toast(isLongBreak ? "Pausa longa iniciada" : "Hora da pausa", {
            description: isLongBreak
              ? "Descanse por 10 minutos."
              : "Descanse por 5 minutos.",
          });
          return breakSeconds;
        }

        if (breakLeavesCount >= 4) {
          setBreakLeavesCount(0);
          setCompletedCycles(0);
        } else {
          setBreakLeavesCount((count) => Math.min(count + 1, 5));
        }
        setPomodoroMode("focus");
        setPomodoroTotalSeconds(FOCUS_SECONDS);
        toast("Pausa concluída", {
          description: "Seu próximo ciclo de foco está pronto.",
        });
        return FOCUS_SECONDS;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    FOCUS_SECONDS,
    LONG_BREAK_SECONDS,
    SHORT_BREAK_SECONDS,
    breakLeavesCount,
    pomodoroMode,
    pomodoroRunning,
  ]);

  const resetPomodoro = () => {
    setPomodoroRunning(false);
    setPomodoroMode("focus");
    setPomodoroTotalSeconds(FOCUS_SECONDS);
    setPomodoroSecondsLeft(FOCUS_SECONDS);
    setCompletedCycles(0);
    setBreakLeavesCount(0);
  };

  useEffect(() => {
    if (!workspaceId) return;

    let active = true;

    const fetchMembers = async () => {
      const { data, error } = await supabase
        .from("workspace_members")
        .select("workspace_id,user_id,email,role,status,created_at")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: true });

      if (!active) return;

      if (error) {
        toast("Erro ao carregar membros", {
          description: error.message,
          style: { background: "#7f1d1d", color: "white" },
        });
        return;
      }

      setMembersState({
        workspaceId,
        members: (data ?? []).map((member, index) => ({
          id: `${member.workspace_id}-${member.email}-${index}`,
          user_id: member.user_id,
          email: member.email,
          role: member.role,
          status: member.status,
          created_at: member.created_at,
        })),
      });
    };

    void fetchMembers();

    return () => {
      active = false;
    };
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;

    let active = true;

    const fetchDepartments = async () => {
      const { data, error } = await supabase
        .from("workspace_departments")
        .select("id,workspace_id,name")
        .eq("workspace_id", workspaceId)
        .order("name", { ascending: true });

      if (!active) return;

      if (error) {
        toast("Erro ao carregar setores", {
          description: error.message,
          style: { background: "#7f1d1d", color: "white" },
        });
        return;
      }

      setDepartmentsState({
        workspaceId,
        departments: (data ?? []) as WorkspaceDepartment[],
      });
    };

    const fetchSubscription = async () => {
      const { data, error } = await supabase
        .from("workspace_subscriptions")
        .select(
          "workspace_id,plan,status,member_limit,department_limit,storage_limit_mb,current_period_end",
        )
        .eq("workspace_id", workspaceId)
        .maybeSingle();

      if (!active) return;
      if (error) {
        return;
      }

      setSubscriptionState({
        workspaceId,
        subscription: (data as WorkspaceSubscription | null) ?? null,
      });
    };

    void fetchDepartments();
    void fetchSubscription();

    return () => {
      active = false;
    };
  }, [workspaceId]);

  const openAccount = (target: "profile" | "settings" | "integrations") => {
    setAccountTarget(target);
    setActiveTab("account");
    setAccountMenuOpen(false);
    if (isMobile) setSidebarCollapsed(true);
  };

  const createWorkspace = async () => {
    const name = newWorkspaceName.trim();
    if (!name) return;

    setCreatingWorkspace(true);
    const { data: workspace, error: workspaceError } = await supabase
      .from("workspaces")
      .insert([{ name, owner_id: userId }])
      .select("id,name,owner_id")
      .single();

    if (workspaceError || !workspace) {
      toast("Não foi possível criar o workspace", {
        description: workspaceError?.message ?? "Tente novamente.",
        style: { background: "#7f1d1d", color: "white" },
      });
      setCreatingWorkspace(false);
      return;
    }

    const { error: memberError } = await supabase
      .from("workspace_members")
      .insert([
        {
          workspace_id: workspace.id,
          user_id: userId,
          email,
          role: "owner",
          status: "active",
        },
      ]);

    if (memberError) {
      toast("Workspace criado, mas o membro owner não foi registrado", {
        description: memberError.message,
        style: { background: "#7f1d1d", color: "white" },
      });
    }

    setWorkspaces((previous) => [...previous, workspace as Workspace]);
    setWorkspaceId(workspace.id);
    setNewWorkspaceName("");
    setCreateOpen(false);
    setWorkspaceMenuOpen(false);
    setCreatingWorkspace(false);
    if (isMobile) setSidebarCollapsed(true);
    toast("Workspace criado", {
      description: `${workspace.name} está pronto para uso.`,
    });
  };

  const inviteMember = async () => {
    if (!workspaceId) return;
    const normalizedEmail = inviteEmail.trim().toLowerCase();
    if (!normalizedEmail) return;

    setSavingInvite(true);
    const { error } = await supabase.from("workspace_members").insert([
      {
        workspace_id: workspaceId,
        email: normalizedEmail,
        role: inviteRole,
        status: "active",
      },
    ]);

    if (error) {
      toast("Não foi possível convidar o membro", {
        description: error.message,
        style: { background: "#7f1d1d", color: "white" },
      });
      setSavingInvite(false);
      return;
    }

    setMembersState((previous) => ({
      workspaceId,
      members: [
        ...(previous?.workspaceId === workspaceId ? previous.members : []),
        {
          id: `${workspaceId}-${normalizedEmail}`,
          user_id: null,
          email: normalizedEmail,
          role: inviteRole,
          status: "active",
          created_at: new Date().toISOString(),
        },
      ],
    }));
    setInviteEmail("");
    setSavingInvite(false);
    toast("Convite registrado", {
      description: `${normalizedEmail} foi adicionada à fila de membros.`,
    });
  };

  const addDepartment = async () => {
    if (!workspaceId || !newDepartmentName.trim()) return;

    if (!canCreateDepartment) {
      toast("Limite de setores atingido", {
        description:
          effectivePlan === "free"
            ? "O plano Free não permite setores. Faça upgrade para o Pro ou Business."
            : `Seu plano permite até ${departmentLimit} setores neste workspace.`,
        style: { background: "#7f1d1d", color: "white" },
      });
      return;
    }

    setSavingDepartment(true);
    const name = newDepartmentName.trim();
    const { data, error } = await supabase
      .from("workspace_departments")
      .insert([{ workspace_id: workspaceId, name }])
      .select("id,workspace_id,name")
      .single();

    if (error) {
      toast("Não foi possível adicionar o setor", {
        description: error.message,
        style: { background: "#7f1d1d", color: "white" },
      });
      setSavingDepartment(false);
      return;
    }

    setDepartmentsState((previous) => ({
      workspaceId,
      departments: [
        ...(previous?.workspaceId === workspaceId ? previous.departments : []),
        data as WorkspaceDepartment,
      ],
    }));
    setNewDepartmentName("");
    setSavingDepartment(false);
  };

  const removeDepartment = async (departmentId: string) => {
    const { error } = await supabase
      .from("workspace_departments")
      .delete()
      .eq("id", departmentId);

    if (error) {
      toast("Não foi possível remover o setor", {
        description: error.message,
        style: { background: "#7f1d1d", color: "white" },
      });
      return;
    }

    if (!workspaceId) return;
    setDepartmentsState((previous) => ({
      workspaceId,
      departments:
        previous?.workspaceId === workspaceId
          ? previous.departments.filter(
              (department) => department.id !== departmentId,
            )
          : [],
    }));
  };

  return (
    <main className="flex min-h-screen bg-linear-to-br from-blue-600 via-indigo-600 to-purple-600 text-white">
      {isMobile && !sidebarCollapsed && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setSidebarCollapsed(true)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col overflow-hidden border-r border-white/10 bg-slate-950/90 py-5 backdrop-blur-xl transition-transform duration-200 min-[426px]:bg-slate-950/35 min-[426px]:transition-[width] ${
          sidebarCollapsed
            ? "w-72 -translate-x-full px-4 min-[426px]:w-20 min-[426px]:translate-x-0 min-[426px]:px-2"
            : "w-72 translate-x-0 px-4 shadow-2xl min-[426px]:shadow-none"
        }`}
      >
        <div
          className={`mb-5 flex min-h-10 items-center gap-2 ${
            sidebarCollapsed ? "min-[426px]:justify-center" : ""
          }`}
        >
          <button
            type="button"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white"
            aria-label={
              sidebarCollapsed
                ? "Expandir menu lateral"
                : "Minimizar menu lateral"
            }
            title={sidebarCollapsed ? "Expandir menu" : "Minimizar menu"}
          >
            {isMobile ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          {(!sidebarCollapsed || isMobile) && (
            <button
              type="button"
              onClick={() => {
                setActiveTab("tasks");
                if (isMobile) setSidebarCollapsed(true);
              }}
              className="flex min-w-0 items-center gap-2 px-1 text-left"
            >
              <span className="text-2xl">✅</span>
              <span className="truncate text-xl font-black italic tracking-tight">
                TurboTask
              </span>
            </button>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <div className="relative">
            <button
              type="button"
              onClick={() => setWorkspaceMenuOpen((open) => !open)}
              className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/10 px-3 py-2.5 text-left transition hover:bg-white/15"
              aria-expanded={workspaceMenuOpen}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/10">
                {activeWorkspace ? (
                  <Building2 className="size-5" />
                ) : (
                  <UserRound className="size-5" />
                )}
              </span>
              {(!sidebarCollapsed || isMobile) && (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">
                      {activeWorkspace?.name ?? "Pessoal"}
                    </span>
                    <span className="block text-[11px] text-white/55">
                      {activeWorkspace
                        ? `Workspace da empresa · ${PLAN_LIMITS[effectivePlan].label}`
                        : "Workspace pessoal"}
                    </span>
                  </span>
                  <ChevronDown className="size-4 text-white/60" />
                </>
              )}
            </button>

            {workspaceMenuOpen && (!sidebarCollapsed || isMobile) && (
              <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-xl border border-white/10 bg-slate-950 p-1.5 shadow-2xl">
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceId(null);
                    setWorkspaceMenuOpen(false);
                    setActiveTab("tasks");
                    if (isMobile) setSidebarCollapsed(true);
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm ${
                    !workspaceId ? "bg-white/10" : "hover:bg-white/5"
                  }`}
                >
                  <UserRound className="size-4" />
                  Pessoal
                </button>
                {workspaces.map((workspace) => (
                  <button
                    key={workspace.id}
                    type="button"
                    onClick={() => {
                      setWorkspaceId(workspace.id);
                      setWorkspaceMenuOpen(false);
                      setActiveTab("tasks");
                      if (isMobile) setSidebarCollapsed(true);
                    }}
                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm ${
                      workspaceId === workspace.id
                        ? "bg-white/10"
                        : "hover:bg-white/5"
                    }`}
                  >
                    <Building2 className="size-4" />
                    <span className="truncate">{workspace.name}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-white/10 px-3 py-2.5 text-sm font-semibold text-blue-200 hover:bg-white/5"
                >
                  <Plus className="size-4" />
                  Criar workspace
                </button>
              </div>
            )}
          </div>

          {activeWorkspace && canManageWorkspace && (
            <div className="mt-4">
              {(!sidebarCollapsed || isMobile) && (
                <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-wider text-white/45">
                  Administração
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setActiveTab("admin");
                  if (isMobile) setSidebarCollapsed(true);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                  activeTab === "admin"
                    ? "bg-white text-blue-950"
                    : "hover:bg-white/10"
                }`}
              >
                <ShieldCheck className="size-5" />
                {(!sidebarCollapsed || isMobile) && "Painel administrativo"}
              </button>
            </div>
          )}
        </div>

        <div className="relative mt-3 shrink-0">
          {accountMenuOpen && (!sidebarCollapsed || isMobile) && (
            <div className="absolute bottom-[calc(100%+8px)] left-0 right-0 z-50 rounded-xl border border-white/10 bg-slate-950 p-1.5 shadow-2xl">
              <button
                type="button"
                onClick={() => openAccount("profile")}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/10"
              >
                <UserRound className="size-4" />
                Configurações da conta
              </button>
              <button
                type="button"
                onClick={() => void disablePush().finally(onSignOut)}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-300 hover:bg-red-500/10"
              >
                <LogOut className="size-4" />
                Sair
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              if (sidebarCollapsed && !isMobile) {
                openAccount("profile");
              } else {
                setAccountMenuOpen((open) => !open);
              }
            }}
            className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-left transition hover:bg-white/10"
            aria-expanded={accountMenuOpen}
          >
            <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-blue-950/60">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt=""
                  className="size-full object-cover"
                />
              ) : (
                <UserRound className="size-5" />
              )}
            </span>
            {(!sidebarCollapsed || isMobile) && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {email}
                  </span>
                  <span className="block text-[11px] text-white/55">
                    Conta ativa
                  </span>
                </span>
                <ChevronDown className="size-4 text-white/60" />
              </>
            )}
          </button>
        </div>
      </aside>

      <section
        className={`min-w-0 flex-1 p-3 transition-[margin] duration-200 sm:p-6 ${
          sidebarCollapsed ? "ml-0 min-[426px]:ml-20" : "ml-0 min-[426px]:ml-72"
        }`}
      >
        <div className="mx-auto max-w-5xl">
          <div
            className={`mx-auto mb-6 max-w-3xl items-center gap-1.5 sm:gap-2 ${
              activeTab === "admin" ? "flex min-[426px]:hidden" : "flex"
            }`}
          >
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-950/50 text-white/80 transition hover:bg-blue-950/70 hover:text-white sm:size-11 min-[426px]:hidden"
              aria-label="Abrir menu lateral"
              title="Abrir menu"
            >
              <Menu className="size-5" />
            </button>
            <div className="grid min-w-0 flex-1 grid-cols-3 gap-1 rounded-xl bg-blue-950/50 p-1">
              <button
                type="button"
                onClick={() => setActiveTab("tasks")}
                className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-bold leading-tight transition sm:flex-row sm:gap-2 sm:px-2 sm:py-2 sm:text-sm ${
                  activeTab === "tasks"
                    ? "bg-white text-blue-950 shadow"
                    : "text-white/70 hover:text-white"
                }`}
              >
                <ListChecks className="size-3.5 shrink-0 sm:size-4" />
                <span className="truncate">Tarefas</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!canUseTickets) {
                    toast("Chamados disponíveis a partir do plano Pro", {
                      description: workspaceId
                        ? "Faça upgrade do workspace para abrir chamados."
                        : "Selecione um workspace empresarial Pro ou Business.",
                    });
                    return;
                  }
                  setActiveTab("tickets");
                }}
                className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-bold leading-tight transition sm:flex-row sm:gap-2 sm:px-2 sm:py-2 sm:text-sm ${
                  activeTab === "tickets"
                    ? "bg-white text-blue-950 shadow"
                    : canUseTickets
                      ? "text-white/70 hover:text-white"
                      : "cursor-not-allowed text-white/35"
                }`}
              >
                <span className="wrap-break-words text-center">Chamados</span>
                <span className="flex items-center gap-1">
                  <Inbox className="wrap-break-words size-3.5 shrink-0 sm:size-4" />
                  {!canUseTickets && (
                    <span className="rounded bg-white/10 px-1 py-0.5 text-[9px] font-extrabold uppercase text-blue-100 sm:text-[10px]">
                      Pro
                    </span>
                  )}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("pomodoro")}
                className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-[11px] font-bold leading-tight transition sm:flex-row sm:gap-2 sm:px-2 sm:py-2 sm:text-sm ${
                  activeTab === "pomodoro"
                    ? "bg-white text-blue-950 shadow"
                    : "text-white/70 hover:text-white"
                }`}
              >
                <Timer className="size-3.5 shrink-0 sm:size-4" />
                <span className="wrap-break-words text-center">Pomodoro</span>
              </button>
            </div>
            <NotificationButton userId={userId} />
            <button
              type="button"
              onClick={() => setActiveTab("faq")}
              className={`grid size-10 shrink-0 place-items-center rounded-xl transition sm:size-11 ${
                activeTab === "faq"
                  ? "bg-white text-blue-950"
                  : "bg-blue-950/50 text-white/70 hover:text-white"
              }`}
              aria-label="Ajuda e perguntas frequentes"
              title="Ajuda"
            >
              <CircleHelp className="size-5" />
            </button>
          </div>
          {activeTab === "tasks" && tasks(workspaceId)}
          {activeTab === "tickets" &&
            tickets(workspaceId, canManageWorkspace, effectivePlan)}
          {activeTab === "pomodoro" && (
            <div className="mx-auto mt-4 flex w-full max-w-xl flex-col items-center rounded-3xl border border-white/10 bg-slate-950/35 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
              <div className="mb-2 flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white/70">
                <Timer className="size-3.5" />
                {pomodoroMode === "focus" ? "Modo foco" : "Modo pausa"}
              </div>
              {pomodoroMode === "break" && (
                <span className="mb-1 text-xs text-white/55">
                  {pomodoroTotalSeconds === LONG_BREAK_SECONDS
                    ? "Pausa longa · 10 minutos"
                    : "Pausa curta · 5 minutos"}
                </span>
              )}

              <TomatoPomodoro
                secondsLeft={pomodoroSecondsLeft}
                totalSeconds={pomodoroTotalSeconds}
                mode={pomodoroMode}
                breakLeavesCount={breakLeavesCount}
                completedCycles={completedCycles}
              />

              <div className="mt-3 text-center">
                <p className="font-mono text-6xl font-black tracking-tight sm:text-7xl">
                  {pomodoroTime}
                </p>
                <p className="mt-2 text-sm text-white/60">
                  {pomodoroMode === "focus"
                    ? "Concentre-se em uma tarefa por vez."
                    : "Descanse antes do próximo ciclo."}
                </p>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (!pomodoroRunning) {
                      primePomodoroAudio();
                      playPomodoroTick();
                    }
                    setPomodoroRunning((running) => !running);
                  }}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 font-bold text-blue-950 shadow-lg transition hover:bg-blue-100"
                >
                  {pomodoroRunning ? (
                    <>
                      <Pause className="size-5" />
                      Pausar
                    </>
                  ) : (
                    <>
                      <Play className="size-5" />
                      Iniciar
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={resetPomodoro}
                  className="inline-flex size-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-white/20"
                  aria-label="Reiniciar Pomodoro"
                  title="Reiniciar"
                >
                  <RotateCcw className="size-5" />
                </button>
              </div>

              {breakLeavesCount === 5 && (
                <button
                  type="button"
                  onClick={() => {
                    setBreakLeavesCount(0);
                    setCompletedCycles(0);
                  }}
                  className="mt-5 text-xs font-semibold text-green-300 hover:text-green-200"
                >
                  Reiniciar folhas de pausa
                </button>
              )}
            </div>
          )}
          {activeTab === "faq" && <FaqPanel />}
          {activeTab === "account" && account(accountTarget)}
          {activeTab === "admin" && activeWorkspace && canManageWorkspace && (
            <div className="mx-auto mt-8 w-full max-w-3xl space-y-6">
              <div>
                <h1 className="text-2xl font-bold">Painel administrativo</h1>
                <p className="mt-1 text-sm text-white/70">
                  Gerencie membros e permissões de {activeWorkspace.name}.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-blue-950/70 p-6">
                <div className="mb-5 flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-white/10">
                    <Users className="size-5" />
                  </span>
                  <div>
                    <h2 className="font-bold">Membros</h2>
                    <p className="text-xs text-white/60">
                      {members.length} membros
                    </p>
                  </div>
                </div>
                <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_140px_auto]">
                  <Input
                    type="email"
                    value={inviteEmail}
                    onChange={(event) => setInviteEmail(event.target.value)}
                    placeholder="email@empresa.com"
                    className="border-white/20 bg-white/5 text-white"
                  />
                  <select
                    value={inviteRole}
                    onChange={(event) =>
                      setInviteRole(event.target.value as "admin" | "member")
                    }
                    className="h-9 rounded-md border border-white/20 bg-blue-950 px-3 text-sm"
                  >
                    <option value="member">Membro</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void inviteMember()}
                    disabled={savingInvite || !inviteEmail.trim()}
                    className="h-9 rounded-md bg-white px-4 text-sm font-bold text-blue-950 disabled:opacity-50"
                  >
                    Convidar
                  </button>
                </div>
                <div className="divide-y divide-white/10">
                  {members.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {member.email}
                        </p>
                        <p className="text-xs text-white/55">
                          {member.status === "invited" ? "Convidado" : "Ativo"}
                        </p>
                      </div>
                      <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase">
                        {member.role}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              {isWorkspaceOwner && (
                <div className="rounded-2xl border border-white/10 bg-blue-950/70 p-6">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-bold">Setores</h2>
                      <p className="text-xs text-white/60">
                        Cadastre os setores disponíveis na abertura e triagem de
                        chamados.
                      </p>
                    </div>
                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold">
                      {departments.length} / {departmentLimit ?? "∞"}
                    </span>
                  </div>
                  <div className="mb-4 flex gap-2">
                    <Input
                      value={newDepartmentName}
                      onChange={(event) =>
                        setNewDepartmentName(event.target.value)
                      }
                      placeholder="Ex.: Financeiro, RH, Infraestrutura"
                      className="border-white/20 bg-white/5 text-white"
                    />
                    <button
                      type="button"
                      onClick={() => void addDepartment()}
                      disabled={
                        savingDepartment ||
                        !newDepartmentName.trim() ||
                        !canCreateDepartment
                      }
                      className="h-9 shrink-0 rounded-md bg-white px-4 text-sm font-bold text-blue-950 disabled:opacity-50"
                    >
                      Adicionar
                    </button>
                  </div>
                  <div className="divide-y divide-white/10">
                    {departments.map((dept) => (
                      <div
                        key={dept.id}
                        className="flex items-center justify-between py-2.5"
                      >
                        <span className="text-sm font-medium">{dept.name}</span>
                        <button
                          type="button"
                          onClick={() => void removeDepartment(dept.id)}
                          className="text-xs font-semibold text-red-300 hover:text-red-200"
                        >
                          Remover
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-950 p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">Criar workspace</h2>
                <p className="text-sm text-white/60">
                  Dê um nome para sua empresa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="grid size-9 place-items-center rounded-lg bg-white/10"
                aria-label="Fechar"
              >
                <X className="size-4" />
              </button>
            </div>
            <Input
              autoFocus
              value={newWorkspaceName}
              onChange={(event) => setNewWorkspaceName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void createWorkspace();
              }}
              placeholder="Nome do workspace"
              className="border-white/20 bg-white/5 text-white"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="h-9 rounded-md px-4 text-sm hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void createWorkspace()}
                disabled={creatingWorkspace || !newWorkspaceName.trim()}
                className="h-9 rounded-md bg-white px-4 text-sm font-bold text-blue-950 disabled:opacity-50"
              >
                Criar
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
