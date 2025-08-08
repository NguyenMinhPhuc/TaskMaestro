export type Priority = "high" | "medium" | "low";

export interface User {
  id: string;
  name: string;
  avatar: string;
}

export interface Task {
  id: string;
  text: string;
  priority: Priority;
  dueDate: string | null;
  completed: boolean;
  assigneeId?: string | null;
}