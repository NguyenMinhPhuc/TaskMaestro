
"use server";

import { suggestDueDate as suggestDueDateFlow } from "@/ai/flows/suggest-due-date";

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
