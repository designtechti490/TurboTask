export type PlanTier = "free" | "pro" | "business";
export type SubscriptionStatus =
  | "active"
  | "trialing"
  | "past_due"
  | "canceled";

export interface WorkspaceSubscription {
  workspace_id: string;
  plan: PlanTier;
  status: SubscriptionStatus;
  member_limit: number | null;
  department_limit: number | null;
  storage_limit_mb: number | null;
  current_period_end: string | null;
}

export type PlanFeature =
  | "tickets"
  | "attachments"
  | "workspaces"
  | "departments"
  | "admin_role"
  | "desktop_app"
  | "mcp";

export interface PlanLimits {
  label: string;
  maxWorkspaces: number | null; // null = ilimitado
  maxMembersPerWorkspace: number;
  maxDepartments: number | null; // null = ilimitado
  maxAttachmentMb: number; // 0 = sem anexos
  features: Record<PlanFeature, boolean>;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  free: {
    label: "Free",
    maxWorkspaces: 0,
    maxMembersPerWorkspace: 1,
    maxDepartments: 0,
    maxAttachmentMb: 0,
    features: {
      tickets: false,
      attachments: false,
      workspaces: false,
      departments: false,
      admin_role: false,
      desktop_app: false,
      mcp: false,
    },
  },
  pro: {
    label: "Pro",
    maxWorkspaces: 1,
    maxMembersPerWorkspace: 5,
    maxDepartments: 3,
    maxAttachmentMb: 10,
    features: {
      tickets: true,
      attachments: true,
      workspaces: true,
      departments: true,
      admin_role: false,
      desktop_app: true,
      mcp: true,
    },
  },
  business: {
    label: "Business",
    maxWorkspaces: null,
    maxMembersPerWorkspace: 20,
    maxDepartments: null,
    maxAttachmentMb: 50,
    features: {
      tickets: true,
      attachments: true,
      workspaces: true,
      departments: true,
      admin_role: true,
      desktop_app: true,
      mcp: true,
    },
  },
};

export function getEffectivePlan(
  subscription: WorkspaceSubscription | null | undefined,
): PlanTier {
  if (!subscription) return "free";
  if (subscription.status === "active" || subscription.status === "trialing") {
    return subscription.plan;
  }
  return "free";
}

export function canUseFeature(
  plan: PlanTier,
  feature: PlanFeature,
): boolean {
  return PLAN_LIMITS[plan].features[feature];
}

export function canAddDepartment(
  plan: PlanTier,
  currentCount: number,
  overrideLimit?: number | null,
): boolean {
  const limit =
    overrideLimit !== undefined ? overrideLimit : PLAN_LIMITS[plan].maxDepartments;
  if (limit === null) return true;
  return currentCount < limit;
}

export function canInviteMember(
  plan: PlanTier,
  currentCount: number,
  overrideLimit?: number | null,
): boolean {
  const limit =
    overrideLimit !== undefined
      ? overrideLimit
      : PLAN_LIMITS[plan].maxMembersPerWorkspace;
  if (limit === null) return true;
  return currentCount < limit;
}