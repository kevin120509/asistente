'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  ShoppingCart,
  Receipt,
  Package,
  Users,
  BarChart3,
  Settings,
  LogOut,
  Store,
  Wifi,
  WifiOff,
  Menu,
  X,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuth } from '@/providers/AuthProvider';
import { useBusiness } from '@/providers/BusinessProvider';

const navItems = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Ventas', href: '/ventas', icon: ShoppingCart },
  { name: 'Gastos', href: '/gastos', icon: Receipt },
  { name: 'Reportes', href: '/reportes', icon: BarChart3 },
  { name: 'Inventario', href: '/inventario', icon: Package },
  { name: 'Clientes', href: '/clientes', icon: Users },
  
];

export function Sidebar() {
  const pathname = usePathname();
  const { signOut, user } = useAuth();
  const { business } = useBusiness();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  // Check online status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    setIsOnline(navigator.onLine);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileOpen(false);
  }, [pathname]);

  const handleSignOut = async () => {
    await signOut();
  };

  return (
    <>
      {/* Mobile menu button - Only visible when menu is closed */}
      {!isMobileOpen && (
        <button
          onClick={() => setIsMobileOpen(true)}
          className="lg:hidden fixed top-4 left-4 z-50 p-2.5 bg-gray-800 rounded-lg text-gray-300 hover:text-white transition-colors border border-gray-700 shadow-lg mt-[env(safe-area-inset-top)]"
          aria-label="Abrir menú"
        >
          <Menu className="w-6 h-6" />
        </button>
      )}

      {/* Mobile overlay */}
      {isMobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/60 z-40 backdrop-blur-sm"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 z-50 h-screen
          bg-gray-900 border-r border-gray-800
          transition-transform duration-300 ease-in-out
          pt-[env(safe-area-inset-top)]
          ${isCollapsed ? 'w-20' : 'w-64'}
          ${isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between h-16 px-4 border-b border-gray-800">
            <Link href="/dashboard" className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <Store className="w-6 h-6 text-white" />
              </div>
              {!isCollapsed && (
                <span className="text-xl font-bold bg-gradient-to-r from-emerald-400 to-emerald-500 bg-clip-text text-transparent">
                  Asistente
                </span>
              )}
            </Link>
            
            {/* Desktop Collapse Button */}
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="hidden lg:block p-1.5 hover:bg-gray-800 rounded-lg transition-colors text-gray-400 hover:text-gray-200"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Mobile Close Button */}
            <button
              onClick={() => setIsMobileOpen(false)}
              className="lg:hidden p-1.5 hover:bg-gray-800 rounded-lg transition-colors text-gray-400 hover:text-white"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Business name */}
          {!isCollapsed && business && (
            <div className="px-4 py-3 border-b border-gray-800">
              <p className="text-xs text-gray-500 uppercase tracking-wider">
                Negocio actual
              </p>
              <p className="text-sm font-medium text-gray-200 truncate mt-0.5">
                {business.name}
              </p>
              {user?.email && (
                <p className="text-xs text-gray-500 truncate mt-0.5" title={user.email}>
                  {user.email}
                </p>
              )}
            </div>
          )}

          {/* Navigation */}
          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href || pathname.startsWith(item.href + '/');

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`
                    flex items-center gap-3 px-3 py-2.5 rounded-lg
                    transition-all duration-200
                    ${isActive 
                      ? 'bg-emerald-600/10 text-emerald-400 border border-emerald-500/20' 
                      : 'text-gray-400 hover:text-gray-100 hover:bg-gray-800'}
                    ${isCollapsed ? 'justify-center' : ''}
                  `}
                  title={isCollapsed ? item.name : undefined}
                >
                  <Icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-emerald-400' : ''}`} />
                  {!isCollapsed && (
                    <span className="font-medium">{item.name}</span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Bottom section */}
          <div className="p-3 border-t border-gray-800 space-y-1">
            {/* Online status indicator */}
            <div
              className={`
                flex items-center gap-3 px-3 py-2 rounded-lg
                ${isOnline ? 'text-emerald-400' : 'text-amber-400'}
                ${isCollapsed ? 'justify-center' : ''}
              `}
              title={isCollapsed ? (isOnline ? 'En línea' : 'Sin conexión') : undefined}
            >
              {isOnline ? (
                <Wifi className="w-5 h-5 flex-shrink-0" />
              ) : (
                <WifiOff className="w-5 h-5 flex-shrink-0" />
              )}
              {!isCollapsed && (
                <span className="text-sm">
                  {isOnline ? 'En línea' : 'Sin conexión'}
                </span>
              )}
            </div>

            {/* Settings */}
            <Link
              href="/settings"
              className={`
                flex items-center gap-3 px-3 py-2.5 rounded-lg
                text-gray-400 hover:text-gray-100 hover:bg-gray-800
                transition-all duration-200
                ${isCollapsed ? 'justify-center' : ''}
              `}
              title={isCollapsed ? 'Configuración' : undefined}
            >
              <Settings className="w-5 h-5 flex-shrink-0" />
              {!isCollapsed && <span className="font-medium">Configuración</span>}
            </Link>

            {/* Logout */}
            <button
              onClick={handleSignOut}
              className={`
                w-full flex items-center gap-3 px-3 py-2.5 rounded-lg
                text-gray-400 hover:text-red-400 hover:bg-red-500/10
                transition-all duration-200
                ${isCollapsed ? 'justify-center' : ''}
              `}
              title={isCollapsed ? 'Cerrar sesión' : undefined}
            >
              <LogOut className="w-5 h-5 flex-shrink-0" />
              {!isCollapsed && <span className="font-medium">Cerrar sesión</span>}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
