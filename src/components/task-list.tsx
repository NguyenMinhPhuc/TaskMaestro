
"use client";

import type { Task, User, Status, Comment, Project } from "@/lib/types";
import { TaskItem, TaskItemContent } from "./task-item";
import { FileText } from "lucide-react";
import { Accordion } from "@/components/ui/accordion";
import { TaskComments } from "./task-comments";


interface TaskListProps {
  tasks: Task[];
  users: Record<string, User>;
  projects: Project[];
  loggedInUser: User;
  onTaskStatusChange: (taskId: string, status: Status) => void;
  onTaskDelete: (taskId: string) => void;
  onTaskEdit: (task: Task) => void;
  onTaskConfirm: (taskId: string) => void;
  onTaskUnconfirm: (taskId: string) => void;
  onCommentSubmit: (taskId: string, commentData: Omit<Comment, 'id' | 'createdAt' | 'likes'>) => Promise<void>;
  onCommentDelete: (taskId: string, commentId: string) => Promise<void>;
  onCommentLikeToggle: (taskId: string, commentId: string) => Promise<void>;
  onAcceptTask: (taskId: string) => Promise<void>;
  onConfirmOverdue: (taskId: string) => Promise<void>;
}

export function TaskList({ tasks, users, projects, loggedInUser, onTaskStatusChange, onTaskDelete, onTaskEdit, onTaskConfirm, onTaskUnconfirm, onCommentSubmit, onCommentDelete, onCommentLikeToggle, onAcceptTask, onConfirmOverdue }: TaskListProps) {

  if (!loggedInUser) return null;

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 text-center text-muted-foreground py-16">
        <FileText className="h-12 w-12" />
        <h3 className="text-lg font-semibold">No Tasks Found</h3>
        <p className="text-sm">Try adding a new task or adjusting your filters.</p>
      </div>
    );
  }
  
  const isLockedForMember = (task: Task) => task.isConfirmed && loggedInUser.role === 'member';

  const handleCommentSubmit = (taskId: string, commentData: Omit<Comment, 'id' | 'createdAt' | 'likes' | 'userId' | 'userName' | 'userAvatar'>) => {
    onCommentSubmit(taskId, {
        ...commentData,
        userId: loggedInUser.id,
        userName: loggedInUser.name,
        userAvatar: loggedInUser.avatar,
    });
  };

  return (
     <Accordion type="single" collapsible className="w-full space-y-4">
        {tasks.map(task => {
            const assignees = (task.assigneeIds || []).map(id => users[id]).filter(Boolean);
            return (
                <TaskItem
                    key={task.id}
                    task={task}
                    assignees={assignees}
                    allUsers={users}
                    allProjects={projects}
                    loggedInUser={loggedInUser}
                    onStatusChange={(status) => onTaskStatusChange(task.id, status)}
                    onDelete={() => onTaskDelete(task.id)}
                    onEdit={() => onTaskEdit(task)}
                    onConfirm={() => onTaskConfirm(task.id)}
                    onUnconfirm={() => onTaskUnconfirm(task.id)}
                    onAcceptTask={() => onAcceptTask(task.id)}
                    onConfirmOverdue={() => onConfirmOverdue(task.id)}
                    onCommentSubmit={(data) => handleCommentSubmit(task.id, data)}
                >
                    <TaskComments
                        task={task}
                        assignees={assignees}
                        comments={task.comments || []}
                        loggedInUser={loggedInUser}
                        onCommentSubmit={(data) => handleCommentSubmit(task.id, data)}
                        onCommentDelete={(commentId) => onCommentDelete(task.id, commentId)}
                        onCommentLikeToggle={(commentId) => onCommentLikeToggle(task.id, commentId)}
                        isLocked={isLockedForMember(task)}
                    />
                </TaskItem>
            );
        })}
    </Accordion>
  );
}
