
export type Priority = "high" | "medium" | "low";
export type Status = "pending" | "in-progress" | "completed";
export type Role = "admin" | "manager" | "member";

export interface Comment {
  id: string;
  text: string;
  createdAt: string; // ISO string
  userId: string;
  userName: string;
  userAvatar: string;
}

export interface User {
  id: string; 
  email: string;
  username: string;
  name: string;
  avatar: string;
  // Password is now handled by Firebase Auth and not stored in the user document.
  role: Role;
  managedGroupIds?: string[]; // For managers
  groupIds: string[]; // For all users to know which groups they belong to
}

export interface Group {
  id: string;
  name:string;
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
  createdAt: string; // ISO string
  comments: Comment[];
}
