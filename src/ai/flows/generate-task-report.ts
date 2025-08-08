
'use server';

/**
 * @fileOverview AI flow to generate a task report summary.
 *
 * - generateTaskReport - A function that creates a report from task data.
 * - GenerateTaskReportInput - The input type for the function.
 * - GenerateTaskReportOutput - The return type for the function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import type { Task, User } from '@/lib/types';

// We define the input schema inline for the prompt, but define the Zod schema for type safety.
const GenerateTaskReportInputSchema = z.object({
  task: z.any().describe('The entire task object, including comments.'),
  assignees: z.array(z.any()).describe('An array of user objects assigned to the task.'),
  managerName: z.string().describe('The name of the manager to whom the report is addressed.'),
});
export type GenerateTaskReportInput = z.infer<typeof GenerateTaskReportInputSchema>;


const GenerateTaskReportOutputSchema = z.object({
    emailSubject: z.string().describe('A concise and professional email subject line for the report.'),
    reportHtml: z.string().describe('A comprehensive task report formatted in clean, modern HTML. This will be the body of an email.')
});
export type GenerateTaskReportOutput = z.infer<typeof GenerateTaskReportOutputSchema>;

// We don't need a separate flow for this simple case. 
// We can define the prompt and export a function that calls it directly.
export async function generateTaskReport(input: GenerateTaskReportInput): Promise<GenerateTaskReportOutput> {
  const prompt = ai.definePrompt({
    name: 'generateTaskReportPrompt',
    input: { schema: GenerateTaskReportInputSchema },
    output: { schema: GenerateTaskReportOutputSchema },
    prompt: `
        You are an expert project management assistant. Your task is to generate a concise and professional project task report in HTML format, along with a suitable email subject line.

        The report should be suitable for the body of an email to a manager. This report is being prepared for {{managerName}}.
        Use modern styling with TailwindCSS classes if possible, but embed them as inline styles for email compatibility if necessary. Use HSL values for colors that match the app's theme (e.g., primary: 262 52% 47%, accent: 174 100% 29.2%).

        The report must contain the following sections based on the provided JSON data:
        1.  **Task Title**: The main title of the task.
        2.  **Summary**: A brief overview including:
            *   **Status**: Current status (e.g., Completed, In Progress).
            *   **Priority**: Task priority.
            *   **Assigned To**: List of assignee names.
            *   **Due Date**: The task's due date.
        3.  **Description**: The full description of the task.
        4.  **Discussion Summary**: A bulleted list summarizing the key points from the comments. Analyze the conversation and extract meaningful updates, decisions, or blockers. Do not just list the comments verbatim.

        Here is the task and user data:
        Task:
        \`\`\`json
        {{{json task}}}
        \`\`\`

        Assignees:
        \`\`\`json
        {{{json assignees}}}
        \`\`\`
    `,
  });

  const { output } = await prompt(input);
  return output!;
}
