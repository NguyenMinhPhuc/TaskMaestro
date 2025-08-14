import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/googleai';

// This file is the single source of truth for Genkit configuration.
// It is used by both the Next.js app and the Genkit CLI.

export const ai = genkit({
  plugins: [
    googleAI({apiKey: process.env.GEMINI_API_KEY}),
    // next() plugin is temporarily removed to address a compatibility issue with Next.js 15.
  ],
});
