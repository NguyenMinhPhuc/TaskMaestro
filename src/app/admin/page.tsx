"use client";

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { Skeleton } from '@/components/ui/skeleton';

export default function AdminRootPage() {
    const router = useRouter();
    const { appUser, loading } = useAuth();

    useEffect(() => {
        // Redirect to the user management page by default for admins/managers
        if (!loading && appUser) {
             if (appUser.role === 'admin' || appUser.role === 'manager') {
                router.replace('/admin/users');
            } else {
                // If a non-admin/manager somehow lands here, send them home
                router.replace('/');
            }
        }
         if (!loading && !appUser) {
            router.replace('/login');
        }
    }, [router, appUser, loading]);

    // Show a loading skeleton while the redirect is happening
    return (
         <div className="min-h-screen bg-background p-4 sm:p-6 md:p-8 flex items-center justify-center">
            <div className="mx-auto max-w-4xl w-full">
                <Skeleton className="h-48 w-full" />
            </div>
        </div>
    );
}
