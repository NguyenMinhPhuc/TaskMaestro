
"use client";

import { useData } from "@/hooks/use-data";
import LoginPage from "./login/page";
import { Skeleton } from "@/components/ui/skeleton";

// This component is the single source of truth for what to display to the user.
// It ensures that we only show the main app content AFTER auth is resolved and
// the necessary data is loaded.
export function GateKeeper({ children }: { children: React.ReactNode }) {
    const { loggedInUser, dataLoading } = useData();

    if (dataLoading) {
        // Show a loading screen while auth state is being determined and initial data is being fetched.
        // This is the central loading state for the entire app.
        return (
            <div className="min-h-screen bg-background flex items-center justify-center p-4">
                <div className="flex flex-col items-center gap-4">
                    <svg className="animate-spin h-8 w-8 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <p className="text-muted-foreground">Đang tải dữ liệu...</p>
                </div>
            </div>
        );
    }
    
    if (!loggedInUser) {
        // If loading is finished and there's no logged-in user, render the LoginPage.
        // The LoginPage component itself handles the sign-in logic.
        return <LoginPage />;
    }
    
    // If we are here, it means dataLoading is false and loggedInUser exists.
    // So we can safely show the children (the actual page content, e.g., Home).
    return <>{children}</>;
}
