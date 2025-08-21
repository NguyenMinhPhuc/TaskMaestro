# Application Blueprint: TaskMaestro

This document provides an overview of the architecture, functionality, and technical structure of the TaskMaestro application.

## 1. Application Overview
 
**TaskMaestro** is a task and project management application designed to help teams collaborate effectively. It allows users to create, assign, and track tasks within various projects, with clearly defined user roles (Admin, Manager, Member). The application also integrates AI features to support work, such as suggesting due dates and summarizing discussions.

### Key Features

- **User Management:**
  - Add, edit, delete users.
  - Assign roles: `admin`, `manager`, `member`.
  - Admins (`admin`) have full permissions.
  - Managers (`manager`) can manage assigned projects and their members.
- **Project Management:**
  - Create, edit, delete projects.
  - Add/remove members from projects.
  - Assign managers to projects.
- **Task Management:**
  - Create, edit, delete tasks within a project.
  - Set priority levels (High, Medium, Low).
  - Set due dates and estimated hours.
  - Assign tasks to one or more members.
  - Update task status (Pending, In Progress, Completed).
- **Interaction and Collaboration:**
  - Discuss (comment) within each task.
  - "Like" comments.
  - Assigned members must "Accept" tasks.
  - Managers can "Confirm" tasks to lock them from member edits.
  - Task priorities (High, Medium, Low) are visually represented on task items.
  - Kanban board view for tasks (draggable between status columns).
- **AI Features (Genkit Integration):**
  - **Due Date Suggestion:** AI suggests a completion date based on the task name.
  - **Discussion Summary:** AI generates a summary report from the entire discussion history of a task.
- **Dashboard:**
  - Visual statistics on task distribution and member workloads.
  - Filter data by project or view an overview of all projects.

## 2. Technology Stack

- **Framework:** Next.js (with App Router)
- **Language:** TypeScript
- **User Interface (UI):** React
- **Component Library:** shadcn/ui
- **Styling:** Tailwind CSS
- **State Management:** React Hooks (Context API)
- **Database:** Firebase Firestore (NoSQL)
- **Authentication:** Firebase Authentication
- **AI Functionality:** Google Genkit
- **Form Management:** React Hook Form & Zod (for schema validation)
- **Data Fetching:** React Server Components and Server Actions

## 3. Directory Structure

```
/
├── public/                 # Static assets
├── src/
│   ├── app/                # Application pages and routes
│   │   ├── admin/          # Management pages for admin/manager
│   │   ├── dashboard/      # Statistics dashboard page
│   │   ├── actions.ts      # All Server Actions (communication with DB and AI)
│   │   ├── globals.css     # Global CSS and shadcn color variables
│   │   ├── layout.tsx      # Main application layout
│   │   ├── login/page.tsx  # Login page
│   ├── admin/data/page.tsx # Admin: Manage User Data
│   │   └── page.tsx        # Homepage (task list)
│   │
│   ├── components/         # Reusable React components
│   │   ├── ui/             # Basic components from shadcn/ui
│   │   ├── project-form.tsx # Form for creating/editing projects
│   │   ├── task-*.tsx      # Task-related components (list, item, form, etc.)
│   │   └── user-*.tsx      # User-related components (form, stats table)
│   │
│   ├── hooks/              # Custom React Hooks
│   │   ├── use-auth.tsx    # Hook for managing authentication state
│   │   ├── use-data.tsx    # Hook for managing and providing data from Firestore
│   │   └── use-toast.ts    # Hook for displaying toast notifications
│   │
│   ├── lib/                # Utilities, configurations, and definitions
│   │   ├── firebase.ts     # Client-side Firebase configuration and initialization
│   │   ├── types.ts        # Data type definitions (Task, User, Project, etc.)
│   │   └── utils.ts        # Utility functions (e.g., cn for class merging)
│   │
│   └── ai/                 # Genkit configuration and flows
│       ├── flows/          # AI flow definitions
│       │   ├── generate-task-report.ts
│       │   └── suggest-due-date.ts
│       ├── dev.ts          # File to run Genkit in dev environment
│       └── genkit.ts       # Central Genkit configuration
│
├── next.config.ts          # Next.js configuration file
├── tailwind.config.ts      # Tailwind CSS configuration file
└── tsconfig.json           # TypeScript configuration file
```

## 4. Data Flow and State Management

- **`useAuth` Hook:** Manages the user's login state via Firebase's `onAuthStateChanged`. It provides information about the `firebaseUser` and `authLoading` state.
- **`useData` Hook:** The heart of data management.
  - Listens for real-time changes from the `users`, `projects`, and `tasks` collections in Firestore using `onSnapshot`.
  - Provides data (users, projects, tasks) to the entire application.
  - Wraps Server Actions from `src/app/actions.ts` to provide functions (e.g., `addTask`, `editUser`) for components to use.
- **Server Actions (`src/app/actions.ts`):**
  - The single source of truth for logic that communicates with the database (Firestore) and server-side services (Genkit).
  - Securely initializes the Firebase Admin SDK to perform operations requiring administrative privileges (e.g., creating users, deleting projects).
  - Called directly from client-side components, eliminating the need to create manual API endpoints.

## 5. Styling and Interface

- **Shadcn/ui & Tailwind CSS:** The application uses a collection of pre-built components from `shadcn/ui`, which are easily customizable with Tailwind CSS.
- **Theme:** Primary, secondary, background colors, etc., are defined using CSS variables in `src/app/globals.css`. This allows for consistent theming across the entire application, including Light/Dark modes.
- **Layout:** The interface is designed with a Card-based style, focusing on clarity and ease of use.

    