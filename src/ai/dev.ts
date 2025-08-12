import { config } from 'dotenv';
config();

// This file is used to start Genkit in development mode.
// Genkit flows are now loaded dynamically via server actions.
// This prevents the Next.js dev server from watching server-only
// files and restarting unnecessarily.
import './flows/generate-task-report';
import './flows/suggest-due-date';
