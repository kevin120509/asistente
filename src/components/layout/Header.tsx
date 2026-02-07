'use client';

import { Bell, Search } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';

interface HeaderProps {
  title: string;
  subtitle?: string;
}

export function Header({ title, subtitle }: HeaderProps) {
  const { user } = useAuth();

  // Get initials from email
  const initials = user?.email
    ? user.email.substring(0, 2).toUpperCase()
    : 'US';

  return (
    <header className="sticky top-0 z-30 bg-gray-950/80 backdrop-blur-xl border-b border-gray-800 pt-[env(safe-area-inset-top)]">
      <div className="flex items-center justify-between h-16 px-6">
        {/* Title */}
        <div className="pl-14 lg:pl-0">
          <h1 className="text-xl font-semibold text-gray-100">{title}</h1>
          {subtitle && (
            <p className="text-sm text-gray-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        {/* Right section - Empty for now but kept for alignment if needed */}
        <div className="flex items-center gap-4">
        </div>
      </div>
    </header>
  );
}
