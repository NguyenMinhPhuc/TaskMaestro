
'use client'

import { Inter } from 'next/font/google'
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { AuthProvider } from '@/hooks/use-auth';
import { DataProvider, useData } from '@/hooks/use-data';
import { cn } from '@/lib/utils';
import LoginPage from './login/page';
import { usePathname } from 'next/navigation';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

function AppContent({ children }: { children: React.ReactNode }) {
    const { loggedInUser, dataLoading } = useData();
    const pathname = usePathname();

    if (dataLoading) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center p-4">
                <div className="flex flex-col items-center gap-4">
                    <svg className="animate-spin h-8 w-8 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <p className="text-muted-foreground">Loading...</p>
                </div>
            </div>
        );
    }

    if (!loggedInUser) {
        // If user is not logged in, only allow access to the login page itself.
        // For any other route, render the LoginPage component.
        if (pathname === '/login') {
            return <>{children}</>;
        }
        return <LoginPage />;
    }
    
    // If user is logged in, but somehow on the login page, don't render anything.
    // The router.push('/') from the login page will handle the redirect.
    if (pathname === '/login') {
        return null;
    }

    // If user is logged in and not on the login page, show the actual content.
    return <>{children}</>;
}


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={cn("font-sans antialiased", inter.variable)}>
        <AuthProvider>
          <DataProvider>
            <AppContent>
                {children}
            </AppContent>
            <Toaster />
          </DataProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
