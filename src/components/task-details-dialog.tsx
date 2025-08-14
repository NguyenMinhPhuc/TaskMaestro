
"use client";

import { useState } from 'react';
import type { Task, User, Project, Status, Comment } from "@/lib/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { TaskItem } from "./task-item";
import { TaskComments } from "./task-comments";
import { Accordion } from './ui/accordion';

interface TaskDetailsDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  task: Task | null;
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

export function TaskDetailsDialog({
  isOpen,
  onOpenChange,
  task,
  users,
  projects,
  loggedInUser,
  onTaskStatusChange,
  onTaskDelete,
  onTaskEdit,
  onTaskConfirm,
  onTaskUnconfirm,
  onCommentSubmit,
  onCommentDelete,
  onCommentLikeToggle,
  onAcceptTask,
  onConfirmOverdue,
}: TaskDetailsDialogProps) {
  
  const [commentTexts, setCommentTexts] = useState<Record<string, string>>({});

  if (!task) return null;

  const handleCommentTextChange = (taskId: string, text: string) => {
    setCommentTexts(prev => ({ ...prev, [taskId]: text }));
  };
  
  const handleCommentSubmit = (taskId: string, text: string) => {
    if (!loggedInUser) return;
    onCommentSubmit(taskId, {
        text,
        userId: loggedInUser.id,
        userName: loggedInUser.name,
        userAvatar: loggedInUser.avatar,
    });
    handleCommentTextChange(taskId, ''); // Clear input after submit
  };
  
  const isLockedForMember = task.isConfirmed && loggedInUser.role === 'member';

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{task.text}</DialogTitle>
          <DialogDescription>
            Xem chi tiết, thảo luận và cập nhật trạng thái công việc.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
            <Accordion type="single" collapsible defaultValue={task.id} className="w-full">
                <TaskItem
                    task={task}
                    assignees={(task.assigneeIds || []).map(id => users[id]).filter(Boolean)}
                    allUsers={users}
                    allProjects={projects}
                    loggedInUser={loggedInUser}
                    onStatusChange={(status) => onTaskStatusChange(task.id, status)}
                    onDelete={() => {
                        onTaskDelete(task.id);
                        onOpenChange(false);
                    }}
                    onEdit={() => onTaskEdit(task)}
                    onConfirm={() => onTaskConfirm(task.id)}
                    onUnconfirm={() => onTaskUnconfirm(task.id)}
                    onGeneratedSummary={(summary) => handleCommentTextChange(task.id, summary)}
                    onAcceptTask={() => onAcceptTask(task.id)}
                    onConfirmOverdue={() => onConfirmOverdue(task.id)}
                >
                    <TaskComments
                        taskId={task.id}
                        comments={task.comments || []}
                        loggedInUser={loggedInUser}
                        commentText={commentTexts[task.id] || ''}
                        onCommentTextChange={(text) => handleCommentTextChange(task.id, text)}
                        onCommentSubmit={(text) => handleCommentSubmit(task.id, text)}
                        onCommentDelete={(commentId) => onCommentDelete(task.id, commentId)}
                        onCommentLikeToggle={(commentId) => onCommentLikeToggle(task.id, commentId)}
                        isLocked={isLockedForMember}
                    />
                </TaskItem>
            </Accordion>
        </div>
      </DialogContent>
    </Dialog>
  );
}
