
"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { useData } from '@/hooks/use-data';
import { Skeleton } from '@/components/ui/skeleton';

export default function AdminRootPage() {
    const router = useRouter();
    const { authLoading } = useAuth();
    const { loggedInUser } = useData();

    useEffect(() => {
        // Redirect to the user management page by default for admins/managers
        if (!authLoading && loggedInUser) {
             if (loggedInUser.role === 'admin' || loggedInUser.role === 'manager') {
                router.replace('/admin/users');
            } else {
                // If a non-admin/manager somehow lands here, send them home
                router.replace('/');
            }
        }
         if (!authLoading && !loggedInUser) {
            // This case is handled by RootLayout, but as a fallback:
            router.replace('/login');
        }
    }, [router, loggedInUser, authLoading]);

    // Show a loading skeleton while the redirect is happening
    return (
         <div className="min-h-screen bg-background p-4 sm:p-6 md:p-8 flex items-center justify-center">
            <div className="mx-auto max-w-4xl w-full">
                <Skeleton className="h-48 w-full" />
            </div>
        </div>
    );
}
