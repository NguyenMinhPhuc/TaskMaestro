
"use server";

import { generateTaskReport } from "@/ai/flows/generate-task-report";
import { suggestDueDate as suggestDueDateFlow } from "@/ai/flows/suggest-due-date";
import type { User, Task } from "@/lib/types";

// --- AI Flow Action ---
export async function getSuggestedDueDate(taskDescription: string): Promise<{ suggestedDueDate?: string; error?: string }> {
  if (!taskDescription.trim()) {
    return { error: "Task description cannot be empty." };
  }

  try {
    const result = await suggestDueDateFlow({ taskDescription });
    return { suggestedDueDate: result.suggestedDueDate };
  } catch (error) {
    console.error("Error suggesting due date:", error);
    return { error: "Failed to suggest a due date. Please try again." };
  }
}

export async function generateTaskSummary(task: Task, assignees: User[]): Promise<{ summaryText?: string; error?: string }> {
    console.log("1. [Server Action] generateTaskSummary called with task:", task.text);
    if (!task) {
        return { error: "Dữ liệu công việc không hợp lệ."};
    }

    try {
        console.log("2. [Server Action] Calling AI flow with stringified data...");
        const result = await generateTaskReport({
            task: JSON.stringify(task),
            assignees: JSON.stringify(assignees),
        });
        console.log("3. [Server Action] AI flow returned:", result);
        
        return { summaryText: result.summaryText };

    } catch (error: any) {
        console.error("4. [Server Action] CRITICAL ERROR generating summary:", error);
        return { error: `Không thể tạo báo cáo tóm tắt. Lỗi: ${error.message}` };
    }
}
