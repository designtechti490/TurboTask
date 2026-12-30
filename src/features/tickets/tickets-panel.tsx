import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { canUseFeature, PLAN_LIMITS, type PlanTier } from "@/lib/plans";
import { TicketForm } from "@/features/tickets/ticket-form";
import { TicketList } from "@/features/tickets/ticket-list";
import type {
  Ticket,
  TicketPriority,
  TicketSector,
  TicketStatus,
} from "@/features/tickets/types";

interface TicketsPanelProps {
  userId: string;
  isIT: boolean;
  workspaceId: string | null;
  canManageWorkspace: boolean;
  plan?: PlanTier;
}

interface WorkspaceDepartment {
  id: string;
  name: string;
}

export function TicketsPanel({
  userId,
  isIT,
  workspaceId,
  canManageWorkspace,
  plan = "free",
}: TicketsPanelProps) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [sectorSelection, setSectorSelection] = useState<{
    workspaceId: string | null;
    sector: TicketSector | "";
  }>({ workspaceId, sector: "" });
  const sector =
    sectorSelection.workspaceId === workspaceId ? sectorSelection.sector : "";
  const setSector = (value: TicketSector | "") =>
    setSectorSelection({ workspaceId, sector: value });
  const [priority, setPriority] = useState<TicketPriority | "">("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const [departments, setDepartments] = useState<WorkspaceDepartment[]>([]);
  const [loadingDepartments, setLoadingDepartments] = useState(false);

  const ticketsAllowed = !!workspaceId && canUseFeature(plan, "tickets");

  useEffect(() => {
    if (!ticketsAllowed) {
      return;
    }

    const fetchTickets = async () => {
      const canViewAll = isIT || (!!workspaceId && canManageWorkspace);
      let ticketsQuery = supabase.from("tickets").select("*");
      ticketsQuery = workspaceId
        ? ticketsQuery.eq("workspace_id", workspaceId)
        : ticketsQuery.is("workspace_id", null);

      if (!canViewAll) {
        ticketsQuery = ticketsQuery.eq("user_id", userId);
      }

      const { data, error } = await ticketsQuery.order("created_at", {
        ascending: false,
      });

      if (error) {
        toast("Erro ao buscar chamados", {
          description: error.message,
          style: { background: "#7f1d1d", color: "white" },
        });
        return;
      }

      setTickets(
        (data ?? []).map((ticket) => ({
          id: ticket.id,
          title: ticket.title,
          sector: ticket.sector,
          description: ticket.description,
          priority: ticket.priority,
          status: ticket.status,
          createdAt: ticket.created_at,
        })),
      );
    };

    fetchTickets();
  }, [isIT, userId, workspaceId, canManageWorkspace, ticketsAllowed]);

  useEffect(() => {
    if (!workspaceId || !ticketsAllowed) {
      return;
    }

    let active = true;

    const fetchDepartments = async () => {
      setLoadingDepartments(true);
      const { data, error } = await supabase
        .from("workspace_departments")
        .select("id,name")
        .eq("workspace_id", workspaceId)
        .order("name", { ascending: true });

      if (!active) return;
      setLoadingDepartments(false);

      if (error) {
        toast("Erro ao carregar setores", {
          description: error.message,
          style: { background: "#7f1d1d", color: "white" },
        });
        setDepartments([]);
        return;
      }

      setDepartments((data ?? []) as WorkspaceDepartment[]);
    };

    void fetchDepartments();

    return () => {
      active = false;
    };
  }, [workspaceId, ticketsAllowed]);

  if (!ticketsAllowed) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center rounded-2xl border border-white/15 bg-blue-950/80 p-8 text-center shadow-2xl">
        <h2 className="text-xl font-black text-white">
          Chamados disponíveis nos planos Pro e Business
        </h2>
        <p className="mt-2 max-w-md text-sm text-blue-100/80">
          {workspaceId
            ? `O workspace atual está no plano ${PLAN_LIMITS[plan].label}. Faça upgrade para abrir e gerenciar chamados por setor.`
            : "No workspace pessoal (Free) você tem tarefas ilimitadas e Pomodoro. Para chamados, selecione um workspace empresarial Pro ou Business."}
        </p>
        <a
          href="/#planos"
          className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-white px-5 text-sm font-bold text-blue-950 transition hover:bg-blue-100"
        >
          Ver planos
        </a>
      </div>
    );
  }

  const createTicket = async () => {
    if (!title.trim() || !description.trim() || !sector || !priority) return;

    const { data, error } = await supabase
      .from("tickets")
      .insert([
        {
          user_id: userId,
          title,
          description,
          priority,
          sector,
          status: "aberto",
          workspace_id: workspaceId,
        },
      ])
      .select()
      .single();

    if (error) {
      toast("Erro ao criar chamado", {
        description: error.message,
        style: { background: "#7f1d1d", color: "white" },
      });
      return;
    }

    setTickets((previous) => [
      {
        id: data.id,
        title: data.title,
        sector: data.sector,
        description: data.description,
        priority: data.priority,
        status: data.status,
        createdAt: data.created_at,
      },
      ...previous,
    ]);
    setTitle("");
    setDescription("");
    setSector("");
    setPriority("");
    toast("Chamado criado", {
      description: "Seu chamado foi aberto com sucesso.",
    });
  };

  const updateTicketStatus = async (id: string, status: TicketStatus) => {
    if (!isIT && !(workspaceId && canManageWorkspace)) return;

    const { error } = await supabase
      .from("tickets")
      .update({ status })
      .eq("id", id);

    if (error) {
      toast("Erro ao atualizar status", {
        description: error.message,
        style: { background: "#7f1d1d", color: "white" },
      });
      return;
    }

    setTickets((previous) =>
      previous.map((ticket) =>
        ticket.id === id ? { ...ticket, status } : ticket,
      ),
    );
    toast("Status atualizado", {
      description: `O chamado foi marcado como ${status.replace("_", " ")}.`,
    });
  };

  const deleteTicket = async (id: string) => {
    const { error } = await supabase.from("tickets").delete().eq("id", id);

    if (error) {
      toast("Erro ao excluir chamado", {
        description: error.message,
        style: { background: "#7f1d1d", color: "white" },
      });
      return;
    }

    setTickets((previous) => previous.filter((ticket) => ticket.id !== id));
    toast("Chamado excluído", {
      description: "O chamado foi removido da fila.",
      style: { background: "#7f1d1d", color: "white" },
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <TicketForm
        title={title}
        onTitleChange={setTitle}
        sector={sector}
        onSectorChange={setSector}
        departments={workspaceId ? departments : []}
        loadingDepartments={!!workspaceId && loadingDepartments}
        priority={priority}
        onPriorityChange={setPriority}
        description={description}
        onDescriptionChange={setDescription}
        onSubmit={createTicket}
        ticketCount={tickets.length}
      />
      <TicketList
        tickets={tickets}
        isIT={isIT || (!!workspaceId && canManageWorkspace)}
        onStatusChange={updateTicketStatus}
        onDelete={deleteTicket}
      />
    </div>
  );
}
