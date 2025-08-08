export type Priority = "high" | "medium" | "low";

export interface User {
  id: string;
  name: string;
  avatar: string;
}

export interface Group {
  id: string;
  name: string;
  userIds: string[];
}

export interface Task {
  id: string;
  text: string;
  priority: Priority;
  dueDate: string | null;
  completed: boolean;
  assigneeId?: string | null;
  groupId: string;
}
