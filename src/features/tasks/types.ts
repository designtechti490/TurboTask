export interface Task {
  id: string;
  text: string;
  completed: boolean;
  sortOrder: number;
}

export type TaskFilter = "todas" | "pendentes" | "concluidas";
