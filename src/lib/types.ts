export type Priority = "high" | "medium" | "low";

export interface Task {
  id: string;
  text: string;
  priority: Priority;
  dueDate: string | null;
  completed: boolean;
}
