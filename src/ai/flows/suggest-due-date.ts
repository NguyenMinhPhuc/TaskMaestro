'use server';

/**
 * @fileOverview AI flow to suggest a due date for a task based on its description.
 *
 * - suggestDueDate - A function that suggests a due date for a task.
 * - SuggestDueDateInput - The input type for the suggestDueDate function.
 * - SuggestDueDateOutput - The return type for the suggestDueDate function.
 */

import {ai} from '@/ai/genkit';
import { googleAI } from '@genkit-ai/googleai';
import {z} from 'genkit';

const SuggestDueDateInputSchema = z.object({
  taskDescription: z
    .string()
    .describe('The description of the task for which to suggest a due date.'),
});

export type SuggestDueDateInput = z.infer<typeof SuggestDueDateInputSchema>;

const SuggestDueDateOutputSchema = z.object({
  suggestedDueDate: z
    .string()
    .describe(
      'The suggested due date for the task, in ISO 8601 format (YYYY-MM-DD).'
    ),
});

export type SuggestDueDateOutput = z.infer<typeof SuggestDueDateOutputSchema>;

export async function suggestDueDate(input: SuggestDueDateInput): Promise<SuggestDueDateOutput> {
  return suggestDueDateFlow(input);
}

const prompt = ai.definePrompt({
  name: 'suggestDueDatePrompt',
  input: {schema: SuggestDueDateInputSchema},
  output: {schema: SuggestDueDateOutputSchema},
  model: googleAI.model('gemini-1.5-flash-latest'),
  prompt: `Given the following task description, suggest a due date in ISO 8601 format (YYYY-MM-DD). Consider the complexity and urgency of the task when suggesting the date.\n\nTask Description: {{{taskDescription}}}`,
});

const suggestDueDateFlow = ai.defineFlow(
  {
    name: 'suggestDueDateFlow',
    inputSchema: SuggestDueDateInputSchema,
    outputSchema: SuggestDueDateOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
