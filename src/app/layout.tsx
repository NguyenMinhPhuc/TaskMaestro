
'use client'

import { Inter } from 'next/font/google'
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { AuthProvider } from '@/hooks/use-auth';
import { DataProvider } from '@/hooks/use-data';
import { cn } from '@/lib/utils';
import { GateKeeper } from './gate-keeper';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export default function RootLayout({
  children,
}: Readonly<{
  children: React.React.Node;
}>) {
  return (
    <html lang="en">
      <body className={cn("font-sans antialiased", inter.variable)}>
        <AuthProvider>
          <DataProvider>
            <GateKeeper>
              {children}
            </GateKeeper>
            <Toaster />
          </DataProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
