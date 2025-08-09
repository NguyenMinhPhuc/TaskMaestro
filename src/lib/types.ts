
export type Priority = "high" | "medium" | "low";
export type Status = "pending" | "in-progress" | "completed";
export type Role = "admin" | "manager" | "member";

export interface Comment {
  id: string;
  text: string;
  createdAt: string | any; // ISO string or Firestore Timestamp
  userId: string;
  userName: string;
  userAvatar: string;
  likes: string[]; // Array of user IDs who liked the comment
}

export interface User {
  id: string; 
  email: string;
  username: string;
  name: string;
  avatar: string;
  // Password is now handled by Firebase Auth and not stored in the user document.
  role: Role;
  managedProjectIds?: string[]; // For managers
  projectIds: string[]; // For all users to know which projects they belong to
}

export interface Project {
  id: string;
  name:string;
  userIds: string[];
}

export interface Task {
  id: string;
  text: string;
  description?: string; // Optional detailed description
  priority: Priority;
  dueDate: string | null;
  status: Status;
  assigneeIds: string[];
  projectId: string;
  creatorId: string;
  createdAt: string; // ISO string
  comments: Comment[];
  isConfirmed?: boolean; // New field for manager confirmation
  acceptedByIds?: string[]; // New field for tracking task acceptance by assignees
  estimatedHours?: number; // New field for estimated hours
}
