
'use server';

/**
 * @fileOverview AI flow to generate a task summary report as a comment.
 *
 * - generateTaskReport - A function that creates a summary from task data.
 * - GenerateTaskReportInput - The input type for the function.
 * - GenerateTaskReportOutput - The return type for the function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const GenerateTaskReportInputSchema = z.object({
  task: z.string().describe('The entire task object, including comments, as a JSON string.'),
  assignees: z.string().describe('An array of user objects assigned to the task, as a JSON string.'),
});
export type GenerateTaskReportInput = z.infer<typeof GenerateTaskReportInputSchema>;


const GenerateTaskReportOutputSchema = z.object({
    summaryText: z.string().describe('A concise summary of the task and its discussion, formatted as plain text suitable for a comment.'),
});
export type GenerateTaskReportOutput = z.infer<typeof GenerateTaskReportOutputSchema>;


export async function generateTaskReport(input: GenerateTaskReportInput): Promise<GenerateTaskReportOutput> {
  return generateTaskReportFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateTaskReportPrompt',
  input: { schema: GenerateTaskReportInputSchema },
  output: { schema: GenerateTaskReportOutputSchema },
  prompt: `
      You are an expert project management assistant. Your task is to generate a concise summary of a project task to be posted as a final comment.

      The summary should be in plain text and act as a final report on the task.
      Analyze the entire task object, including its description and the comments, to provide a meaningful summary.

      The summary must contain the following points:
      1.  **Final Status**: The task's final status (e.g., Completed, In Progress).
      2.  **Key Outcomes**: What was the result of the task?
      3.  **Discussion Highlights**: Briefly summarize the key points, decisions, or blockers from the comments section. Do not just list the comments verbatim.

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


const generateTaskReportFlow = ai.defineFlow(
  {
    name: 'generateTaskReportFlow',
    inputSchema: GenerateTaskReportInputSchema,
    outputSchema: GenerateTaskReportOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    return output!;
  }
);
