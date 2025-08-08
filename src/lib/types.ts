
export type Priority = "high" | "medium" | "low";
export type Status = "pending" | "in-progress" | "completed";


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
  status: Status;
  assigneeId?: string | null;
  groupId: string;
}
