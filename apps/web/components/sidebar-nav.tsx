'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard,
  Gift,
  Inbox,
  Settings,
  Users,
  Hash,
  Clock,
  LogOut,
  Menu,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { signOut } from 'next-auth/react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

interface User {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

interface SidebarNavProps {
  user: User;
  isAdmin: boolean;
  pendingDmCount?: number;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean }>;
}

const dashboardNav: NavItem[] = [
  { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Given', href: '/dashboard/given', icon: Gift },
  { label: 'Received', href: '/dashboard/received', icon: Inbox },
];

const adminNav: NavItem[] = [
  { label: 'Group Settings', href: '/admin/settings', icon: Settings },
  { label: 'Members', href: '/admin/settings#members', icon: Users },
  { label: 'Channel', href: '/admin/settings#channel', icon: Hash },
  { label: 'Summary Config', href: '/admin/settings#summary', icon: Clock },
  { label: 'Deploy to Teams', href: '/admin/deployment', icon: ShieldCheck },
];

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors"
      style={{
        height: '44px',
        color: isActive ? 'var(--color-accent)' : 'var(--color-text)',
        backgroundColor: isActive ? 'transparent' : 'transparent',
        borderLeft: isActive ? '3px solid var(--color-accent)' : '3px solid transparent',
      }}
      onMouseEnter={(e) => {
        if (!isActive) {
          (e.currentTarget as HTMLAnchorElement).style.backgroundColor = '#E8E3DB';
        }
      }}
      onMouseLeave={(e) => {
        if (!isActive) {
          (e.currentTarget as HTMLAnchorElement).style.backgroundColor = 'transparent';
        }
      }}
    >
      <Icon size={16} aria-hidden={true} />
      <span>{item.label}</span>
    </Link>
  );
}

function SidebarContent({ user, isAdmin, pendingDmCount, pathname }: SidebarNavProps & { pathname: string }) {
  const initials = user.name
    ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : '?';

  return (
    <div
      className="flex h-full flex-col"
      style={{
        width: '240px',
        backgroundColor: 'var(--color-secondary)',
        borderRight: '1px solid var(--color-border)',
      }}
    >
      {/* Briq wordmark */}
      <div className="flex items-center px-4 py-5">
        <span className="text-lg font-semibold" style={{ color: 'var(--color-text)' }}>
          Briq
        </span>
      </div>

      {/* User avatar and display name */}
      <div className="flex items-center gap-3 px-4 pb-4">
        <Avatar className="h-8 w-8">
          <AvatarImage src={user.image ?? undefined} alt={user.name ?? 'User'} />
          <AvatarFallback style={{ backgroundColor: 'var(--color-accent-surface)', color: 'var(--color-accent)' }}>
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex flex-col min-w-0">
          <span className="text-sm font-medium truncate" style={{ color: 'var(--color-text)' }}>
            {user.name ?? 'User'}
          </span>
          {user.email && (
            <span className="text-xs truncate" style={{ color: 'var(--color-muted)' }}>
              {user.email}
            </span>
          )}
        </div>
      </div>

      <Separator style={{ backgroundColor: 'var(--color-border)' }} />

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Main navigation">
        {/* Dashboard section */}
        <div className="mb-1 px-3 pb-1">
          <span
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: 'var(--color-muted)', fontSize: '12px', fontWeight: 600 }}
          >
            Dashboard
          </span>
        </div>
        <ul className="space-y-0.5 mb-4">
          {dashboardNav.map((item) => (
            <li key={item.href}>
              <NavLink item={item} pathname={pathname} />
            </li>
          ))}
        </ul>

        {/* Admin section — only for admins */}
        {isAdmin && (
          <>
            <Separator className="mb-3" style={{ backgroundColor: 'var(--color-border)' }} />
            <div className="mb-1 px-3 pb-1">
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--color-muted)', fontSize: '12px', fontWeight: 600 }}
              >
                Admin
              </span>
            </div>
            <ul className="space-y-0.5">
              {adminNav.map((item) => (
                <li key={item.href}>
                  <NavLink item={item} pathname={pathname} />
                </li>
              ))}
            </ul>
          </>
        )}
      </nav>

      {/* DM delivery health indicator — only shown to admins when there are pending messages */}
      {isAdmin && pendingDmCount !== undefined && pendingDmCount > 0 && (
        <div className="px-2 pb-1">
          <Link
            href="/admin/deployment"
            className="flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors"
            style={{
              color: 'var(--color-accent)',
              backgroundColor: 'var(--color-accent-surface)',
            }}
          >
            <AlertCircle size={14} aria-hidden={true} />
            <span>{pendingDmCount} pending</span>
          </Link>
        </div>
      )}

      <Separator style={{ backgroundColor: 'var(--color-border)' }} />

      {/* Sign Out */}
      <div className="p-2">
        <button
          onClick={() => signOut({ callbackUrl: '/sign-in' })}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer"
          style={{
            height: '44px',
            color: 'var(--color-muted)',
            backgroundColor: 'transparent',
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLButtonElement).style.backgroundColor = '#E8E3DB';
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLButtonElement).style.backgroundColor = 'transparent';
          }}
          aria-label="Sign out"
        >
          <LogOut size={16} aria-hidden={true} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}

export function SidebarNav({ user, isAdmin, pendingDmCount }: SidebarNavProps) {
  const pathname = usePathname();

  return (
    <>
      {/* Desktop sidebar — hidden on mobile */}
      <aside
        className="hidden md:flex flex-col"
        style={{
          width: '240px',
          minHeight: '100vh',
          flexShrink: 0,
        }}
        aria-label="Sidebar navigation"
      >
        <SidebarContent user={user} isAdmin={isAdmin} pendingDmCount={pendingDmCount} pathname={pathname} />
      </aside>

      {/* Mobile hamburger + sheet drawer */}
      <div className="md:hidden fixed top-0 left-0 z-50 p-3">
        <Sheet>
          <SheetTrigger
            className="rounded-md p-2 cursor-pointer"
            style={{ backgroundColor: 'var(--color-secondary)', color: 'var(--color-text)' }}
            aria-label="Open navigation menu"
          >
            <Menu size={20} aria-hidden={true} />
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-60">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SidebarContent user={user} isAdmin={isAdmin} pendingDmCount={pendingDmCount} pathname={pathname} />
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}
