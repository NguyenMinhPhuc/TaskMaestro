
"use client";

import { useData } from "@/hooks/use-data";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

// This component handles the logic of what to show based on the user's auth state.
export function GateKeeper({ children }: { children: React.ReactNode }) {
    const { loggedInUser, dataLoading } = useData();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        // If data is still loading, don't do anything yet.
        if (dataLoading) {
            return;
        }

        // If loading is finished and there's a user
        if (loggedInUser) {
            // If they are on the login page, redirect them to the home page.
            if (pathname === '/login') {
                router.replace('/');
            }
        } else {
            // If loading is finished and there's NO user
            // and they are NOT on the login page, redirect them to the login page.
            if (pathname !== '/login') {
                router.replace('/login');
            }
        }
    }, [loggedInUser, dataLoading, pathname, router]);


    // While data is loading, show a full-screen loading spinner.
    if (dataLoading) {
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
    
    // If the user is not logged in and is trying to access the login page, allow it.
    if (!loggedInUser && pathname === '/login') {
        return <>{children}</>;
    }
    
    // If the user is logged in and trying to access any page other than login, allow it.
    if(loggedInUser && pathname !== '/login') {
        return <>{children}</>;
    }
    
    // In other cases (like redirecting), return a loading state to avoid flashes of content.
    return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
             <div className="flex flex-col items-center gap-4">
                <svg className="animate-spin h-8 w-8 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <p className="text-muted-foreground">Đang chuyển hướng...</p>
            </div>
        </div>
    );
}
