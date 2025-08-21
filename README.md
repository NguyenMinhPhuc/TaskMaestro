# TaskMaestro

TaskMaestro is a **task and project management application** designed to help teams collaborate effectively. It supports project organization, task tracking, and team communication with AI-assisted features such as due date suggestions and discussion summarization.

---

## 🚀 Features

### 👥 User Management
- Add, edit, and delete users.
- Assign roles:
  - **Admin** (`admin`): Full permissions.
  - **Manager** (`manager`): Manage assigned projects and members.
  - **Member** (`member`): Contribute to assigned projects.
  
### 📂 Project Management
- Create, edit, delete projects.
- Assign managers.
- Add/remove members to/from projects.

### ✅ Task Management
- Create, edit, delete tasks within projects.
- Task attributes:
  - Priority: **High, Medium, Low**.
  - Due date & estimated hours.
  - Assignment to one or multiple members.
- Task workflow:
  - Status: **Pending → In Progress → Completed**.
  - Members **accept** tasks before starting.
  - Managers **confirm** tasks (locks editing).
- Visual Kanban board with drag & drop tasks.

### 💬 Collaboration
- Comment on tasks.
- "Like" comments.
- AI-powered discussion summaries.

### 🤖 AI Features (via Google Genkit)
- **Due Date Suggestion**: AI suggests task deadlines based on task name.
- **Discussion Summary**: AI generates summaries from task discussions.

### 📊 Dashboard
- Visual insights:
  - Task distribution.
  - Member workloads.
- Filter by project or view all projects.

---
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

## 🛠️ Tech Stack

- **Framework:** [Next.js](https://nextjs.org/) (App Router)
- **Language:** TypeScript
- **UI Library:** React + [shadcn/ui](https://ui.shadcn.com/)
- **Styling:** [Tailwind CSS](https://tailwindcss.com/)
- **State Management:** React Context API & Hooks
- **Database:** [Firebase Firestore](https://firebase.google.com/docs/firestore)
- **Authentication:** [Firebase Authentication](https://firebase.google.com/docs/auth)
- **AI Services:** [Google Genkit](https://firebase.google.com/products/genkit)
- **Forms & Validation:** React Hook Form + Zod
- **Data Fetching:** React Server Components & Server Actions

---


## 🔄 Data Flow & State Management

- **`useAuth` Hook**  
  Handles authentication via Firebase.  
  Provides `firebaseUser` and `authLoading`.

- **`useData` Hook**  
  Core data provider:
  - Listens to Firestore (`users`, `projects`, `tasks`) with `onSnapshot`.
  - Provides real-time data across the app.
  - Wraps **Server Actions** for CRUD operations.

- **Server Actions (`src/app/actions.ts`)**  
  - Handles all Firestore + Genkit operations.
  - Uses Firebase Admin SDK for privileged tasks (e.g., user creation, project deletion).
  - Provides API-like functions for the frontend without extra endpoints.

---

## 🎨 UI & Styling

- **Component System:** [shadcn/ui](https://ui.shadcn.com/)  
- **Theme Management:** CSS variables in `globals.css` for easy Light/Dark mode.  
- **Design Style:** Card-based, clean, and responsive with priority color indicators.  

---

## ⚙️ Installation & Setup

### 1️⃣ Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended)
- [Firebase Project](https://firebase.google.com/) with Firestore + Authentication enabled
- [Google Genkit](https://firebase.google.com/products/genkit) account for AI features

### 2️⃣ Clone Repository
```bash
git clone https://github.com/your-username/taskmaestro.git
cd taskmaestro


## 📂 Project Structure

