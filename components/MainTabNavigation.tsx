'use client';

import React, { useEffect, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

export const MAIN_TAB_PATHS = new Set(['/', '/for-you', '/studio', '/reminders']);

const TAB_LOADING_LABELS: Record<string, string> = {
  '/': 'Loading Discover...',
  '/for-you': 'Loading For You...',
  '/studio': 'Loading Creator Studio...',
  '/reminders': 'Loading Reminders...',
};

const NAV_EVENT = 'drop:nav';
const SPINNER_EVENT = 'drop:nav-spinner';

export interface NavigationPendingState {
  href: string;
  label: string;
  timed: boolean;
}

let currentNavPending: NavigationPendingState | null = null;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;

function isHomePath(pathname: string): boolean {
  return pathname === '/' || pathname === '';
}

let hasHomeBehindInSession = false;
let backFallbackTimer: ReturnType<typeof setTimeout> | null = null;

function clearBackFallbackTimer(): void {
  if (backFallbackTimer !== null) {
    clearTimeout(backFallbackTimer);
    backFallbackTimer = null;
  }
}

function emitNavChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(NAV_EVENT));
  }
}

function emitSpinnerChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SPINNER_EVENT));
  }
}

export function getDefaultTransitionLabel(href: string): string {
  if (TAB_LOADING_LABELS[href]) return TAB_LOADING_LABELS[href];
  if (href.startsWith('/c/')) {
    const username = decodeURIComponent(href.slice(3).split(/[?#]/)[0] || '');
    return username ? `Opening @${username}...` : 'Opening creator page...';
  }
  return 'Loading page...';
}

export function startNavigationSpinner(
  href: string,
  label?: string,
  autoClearMs?: number
): void {
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
  }
  const timed = typeof autoClearMs === 'number' && autoClearMs > 0;
  currentNavPending = {
    href,
    label: label || getDefaultTransitionLabel(href),
    timed,
  };
  emitSpinnerChange();

  const timeoutMs = timed ? autoClearMs : 10000;
  pendingTimer = setTimeout(() => {
    currentNavPending = null;
    pendingTimer = null;
    emitSpinnerChange();
  }, timeoutMs);
}

export function clearNavigationSpinner(): void {
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
  }
  if (currentNavPending !== null) {
    currentNavPending = null;
    emitSpinnerChange();
  }
}

function subscribeToNavigation(callback: () => void) {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const handlePopState = () => {
    clearBackFallbackTimer();
    if (isHomePath(window.location.pathname || '/')) {
      hasHomeBehindInSession = false;
    }
    callback();
  };
  window.addEventListener('popstate', handlePopState);
  window.addEventListener(NAV_EVENT, callback);
  return () => {
    window.removeEventListener('popstate', handlePopState);
    window.removeEventListener(NAV_EVENT, callback);
  };
}

function subscribeToSpinner(callback: () => void) {
  if (typeof window === 'undefined') {
    return () => {};
  }
  window.addEventListener(SPINNER_EVENT, callback);
  return () => {
    window.removeEventListener(SPINNER_EVENT, callback);
  };
}

export function useCurrentRoutePath(): string {
  const nextPathname = usePathname() || '/';
  return useSyncExternalStore(
    subscribeToNavigation,
    () => (typeof window !== 'undefined' ? window.location.pathname || '/' : nextPathname),
    () => nextPathname
  );
}

export function useNavigationPending(): NavigationPendingState | null {
  return useSyncExternalStore(
    subscribeToSpinner,
    () => currentNavPending,
    () => null
  );
}

function forceNavigateHome(
  router?: { replace: (href: string) => void },
  nextPathname?: string
): void {
  clearBackFallbackTimer();
  hasHomeBehindInSession = false;
  window.history.replaceState(null, '', '/');
  emitNavChange();
  if (router && nextPathname && !isHomePath(nextPathname)) {
    router.replace('/');
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

export function navigateMainTab(
  href: string,
  label?: string,
  router?: { replace: (href: string) => void },
  nextPathname?: string
): void {
  if (typeof window === 'undefined') return;
  clearBackFallbackTimer();
  const currentPath = window.location.pathname || '/';

  if (currentPath === href) {
    if (isHomePath(href) && router && nextPathname && !isHomePath(nextPathname)) {
      router.replace('/');
    }
    emitNavChange();
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }

  if (isHomePath(href)) {
    startNavigationSpinner('/', label, 200);
    if (hasHomeBehindInSession && window.history.length > 1) {
      window.history.back();
      window.scrollTo({ top: 0, behavior: 'instant' });
      backFallbackTimer = setTimeout(() => {
        if (!isHomePath(window.location.pathname || '/')) {
          forceNavigateHome(router, nextPathname);
        }
      }, 120);
      return;
    }

    forceNavigateHome(router, nextPathname);
    return;
  }

  startNavigationSpinner(href, label, 200);
  if (isHomePath(currentPath)) {
    hasHomeBehindInSession = true;
    window.history.pushState({ __dropInner: true }, '', href);
  } else {
    window.history.replaceState({ __dropInner: true }, '', href);
  }
  emitNavChange();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

export function navigateWithSpinner(
  router: { push: (href: string) => void; replace: (href: string) => void },
  href: string,
  nextPathname: string,
  label?: string
): void {
  if (typeof window === 'undefined') return;
  const currentPath = window.location.pathname || '/';
  if (currentPath === href) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }

  if (MAIN_TAB_PATHS.has(href)) {
    navigateMainTab(href, label, router, nextPathname);
    return;
  }

  clearBackFallbackTimer();
  const isCurrentlyHome = isHomePath(currentPath);

  if (decodeURIComponent(nextPathname) === decodeURIComponent(href)) {
    startNavigationSpinner(href, label, 200);
    if (isCurrentlyHome) {
      hasHomeBehindInSession = true;
      window.history.pushState({ __dropInner: true }, '', href);
    } else {
      window.history.replaceState({ __dropInner: true }, '', href);
    }
    emitNavChange();
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }

  startNavigationSpinner(href, label);
  if (isCurrentlyHome) {
    hasHomeBehindInSession = true;
    router.push(href);
  } else {
    router.replace(href);
  }
}

type MainTabLinkProps = React.ComponentProps<typeof Link> & {
  href: string;
  transitionLabel?: string;
};

export function MainTabLink({
  href,
  transitionLabel,
  onClick,
  ...props
}: MainTabLinkProps) {
  const router = useRouter();
  const nextPathname = usePathname() || '/';

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }

    e.preventDefault();
    navigateWithSpinner(router, href, nextPathname, transitionLabel);
  };

  return <Link href={href} onClick={handleClick} {...props} />;
}

export function NavigationIndicator() {
  const nextPathname = usePathname() || '/';
  const pending = useNavigationPending();

  useEffect(() => {
    if (
      pending &&
      !pending.timed &&
      decodeURIComponent(nextPathname) === decodeURIComponent(pending.href)
    ) {
      clearNavigationSpinner();
    }
  }, [nextPathname, pending]);

  if (!pending) return null;

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-50 h-[3px] bg-[#1877F2]/20 overflow-hidden pointer-events-none"
      >
        <div className="h-full w-2/3 bg-[#1877F2] animate-pulse rounded-r-full" />
      </div>
      <div
        role="status"
        aria-live="polite"
        className="fixed top-[110px] md:top-20 left-1/2 -translate-x-1/2 z-50 pointer-events-none inline-flex items-center gap-2.5 max-w-[calc(100vw-2rem)] px-4 py-2 rounded-xl bg-white/95 backdrop-blur-xs border border-[#DADDE1] shadow-lg text-xs sm:text-sm font-semibold text-[#1C1E21]"
      >
        <Loader2 className="w-4 h-4 text-[#1877F2] animate-spin shrink-0" />
        <span className="truncate">{pending.label}</span>
      </div>
    </>
  );
}
