
export type Priority = "high" | "medium" | "low";
export type Status = "pending" | "in-progress" | "completed";
export type Role = "admin" | "manager" | "member";

export interface User {
  id: string;
  username: string;
  name: string;
  avatar: string;
  password?: string; // In a real app, this should be a hash
  role: Role;
  managedGroupIds?: string[]; // For managers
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
  creatorId: string;
}
