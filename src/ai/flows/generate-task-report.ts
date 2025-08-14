
'use server';

/**
 * @fileOverview AI flow to generate a task summary report as a comment.
 *
 * - generateTaskReport - A function that creates a summary from task data.
 * - GenerateTaskReportInput - The input type for the function.
 * - GenerateTaskReportOutput - The return type for the function.
 */

import { ai } from '@/ai/genkit';
import { googleAI } from '@genkit-ai/googleai';
import type { Task, User } from '@/lib/types';
import { z } from 'genkit';

// Note: The schemas are defined using z.any() because passing complex objects
// with nested properties like Date/Timestamp from server actions to Genkit flows
// can sometimes cause serialization issues. The actual types are enforced
// by the TypeScript types below. The prompt itself receives the stringified JSON.
const GenerateTaskReportInputSchema = z.object({
  task: z.any().describe('The entire task object, including comments.'),
  assignees: z.any().describe('An array of user objects assigned to the task.'),
  template: z.string().optional().describe('An optional user-defined Handlebars template for the report.'),
});
export type GenerateTaskReportInput = {
    task: Task;
    assignees: User[];
    template?: string;
}


const GenerateTaskReportOutputSchema = z.object({
    summaryText: z.string().describe('A concise summary of the task and its discussion, formatted as plain text suitable for a comment.'),
});
export type GenerateTaskReportOutput = z.infer<typeof GenerateTaskReportOutputSchema>;

const prompt = ai.definePrompt({
  name: 'generateTaskReportPrompt',
  input: { schema: GenerateTaskReportInputSchema },
  output: { schema: GenerateTaskReportOutputSchema },
  model: googleAI.model('gemini-1.5-flash-latest'),
  prompt: `
      You are an expert project management assistant. Your task is to generate a concise summary of a project task to be posted as a final comment.

      The summary should be in plain text and act as a final report on the task.
      Analyze the entire task object, in JSON format, including its description and the comments, to provide a meaningful summary.

      {{#if template}}
      Please use the following template to structure your response. The template uses Handlebars syntax.
      Template:
      \`\`\`handlebars
      {{{template}}}
      \`\`\`
      {{else}}
      The summary must contain the following points:
      1.  **Final Status**: The task's final status (e.g., Completed, In Progress).
      2.  **Key Outcomes**: What was the result of the task?
      3.  **Discussion Highlights**: Briefly summarize the key points, decisions, or blockers from the comments section. Do not just list the comments verbatim.
      {{/if}}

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


export const generateTaskReport = ai.defineFlow(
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
