'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { Bell, ChevronLeft, ChevronRight, LogOut, Menu, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { LocaleSwitcher } from '@/components/ui/locale-switcher';
import { Logo } from '@/components/ui/logo';
import type { User } from '@/db/schema';
import { cn, getUserDisplayName, getUserInitials } from '@/lib/utils';

export interface PortalLink {
  name: string;
  href: string;
  icon: ReactNode;
  /** Highlights the link only on its own page, not on the pages below it. */
  exact?: boolean;
}

interface PortalShellProps {
  children: ReactNode;
  user: Pick<User, 'firstName' | 'lastName' | 'email' | 'avatar'>;
  /** Name of the area, such as the organization. */
  title: string;
  home: string;
  navigation: PortalLink[];
  /** Notices the person has not read. */
  unread: number;
}

/** Frame shared by the administration, organization and personal areas. */
export function PortalShell({ children, user, title, home, navigation, unread }: PortalShellProps) {
  const t = useTranslations('Navigation');
  const [collapsed, setCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const displayName = getUserDisplayName(user);

  return (
    <div className="min-h-screen bg-linear-to-br from-slate-50 via-white to-slate-100">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 hidden flex-col bg-gradient-dark-page transition-[width] duration-300 lg:flex',
          collapsed ? 'w-20' : 'w-[280px]',
        )}
      >
        <Navigation title={title} home={home} navigation={navigation} collapsed={collapsed} />
        <Button
          variant="ghost"
          size="icon"
          className="absolute -right-3 top-24 h-6 w-6 rounded-full border border-primary-dark bg-dark-card text-neutral-300 shadow-lg hover:bg-primary-brand hover:text-white"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? t('expandSidebar') : t('collapseSidebar')}
        >
          {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
        </Button>
      </aside>

      <div
        className={cn(
          'transition-[padding] duration-300',
          collapsed ? 'lg:pl-20' : 'lg:pl-[280px]',
        )}
      >
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-neutral-200/50 bg-white/80 px-4 backdrop-blur-xl lg:h-20 lg:px-8">
          <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <Dialog.Trigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t('openMenu')}>
                <Menu className="h-5 w-5" />
              </Button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 lg:hidden" />
              <Dialog.Content
                aria-describedby={undefined}
                className="fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] flex-col bg-gradient-dark-page lg:hidden"
              >
                <Dialog.Title className="sr-only">{t('navigation')}</Dialog.Title>
                <Navigation
                  title={title}
                  home={home}
                  navigation={navigation}
                  onNavigate={() => setMenuOpen(false)}
                />
                <Dialog.Close asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-2 top-5 text-neutral-300 hover:bg-white/10 hover:text-white"
                    aria-label={t('closeMenu')}
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </Dialog.Close>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>

          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-neutral-900 lg:text-base">
            {title}
          </p>
          <LocaleSwitcher />
          <Button variant="ghost" size="icon" className="relative" asChild>
            <Link href="/user/notifications" aria-label={t('notifications', { count: unread })}>
              <Bell className="h-5 w-5" />
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-brand px-1 text-xs font-bold text-white">
                  {unread > 99 ? '99+' : unread}
                </span>
              )}
            </Link>
          </Button>
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-brand text-sm font-bold text-white">
              {user.avatar ? (
                <Image src={user.avatar} alt="" fill className="object-cover" unoptimized />
              ) : (
                <span aria-hidden="true">{getUserInitials(user)}</span>
              )}
            </div>
            <p className="hidden max-w-48 truncate text-sm font-semibold text-neutral-900 md:block">
              {displayName}
            </p>
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

function Navigation({
  title,
  home,
  navigation,
  collapsed = false,
  onNavigate,
}: Pick<PortalShellProps, 'title' | 'home' | 'navigation'> & {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const t = useTranslations('Navigation');
  const pathname = usePathname();
  const itemClass = cn(
    'flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors [&_svg]:h-5 [&_svg]:w-5 [&_svg]:shrink-0',
    collapsed && 'justify-center px-3',
  );

  return (
    <>
      <div className="flex h-20 shrink-0 items-center border-b border-white/5 px-5">
        <Logo size="md" showText={!collapsed} tagline={title} href={home} />
      </div>

      <nav aria-label={t('navigation')} className="flex-1 space-y-1 overflow-y-auto px-4 py-6">
        {navigation.map((item) => {
          const active =
            pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              title={collapsed ? item.name : undefined}
              className={cn(
                itemClass,
                active
                  ? 'bg-primary-brand/30 text-white [&_svg]:text-primary-highlight'
                  : 'text-neutral-300 hover:bg-white/5 hover:text-white',
              )}
            >
              {item.icon}
              <span className={cn(collapsed && 'sr-only')}>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      <form action="/auth/signout" method="post" className="border-t border-white/5 p-4">
        <button
          type="submit"
          title={collapsed ? t('signOut') : undefined}
          className={cn(itemClass, 'text-neutral-300 hover:bg-white/5 hover:text-white')}
        >
          <LogOut />
          <span className={cn(collapsed && 'sr-only')}>{t('signOut')}</span>
        </button>
      </form>
    </>
  );
}
