
export type Priority = "high" | "medium" | "low";
export type Status = "pending" | "in-progress" | "completed";
export type Role = "admin" | "manager" | "member";

export interface User {
  id: string; // This will be the Firebase Auth UID
  email: string;
  username: string;
  name: string;
  avatar: string;
  password?: string; // Only used for initial creation, never stored in DB
  role: Role;
  managedGroupIds?: string[]; // For managers
  groupIds: string[]; // For all users to know which groups they belong to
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
