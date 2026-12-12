'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Bell, Loader2, LogOut, Menu, Shield, Trash2, UserCog, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useDrop } from './DropProvider';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';
import {
  MainTabLink,
  useCurrentRoutePath,
  useNavigationPending,
} from './MainTabNavigation';

export function TopBar() {
  const pathname = useCurrentRoutePath();
  const pendingNav = useNavigationPending();
  const {
    user,
    myCreatorProfile,
    unreadReminderCount,
    unreadFollowedCreatorIds,
    openAuthPrompt,
    openProfileModal,
    signOutUser,
    deleteAccount,
  } = useDrop();

  const [menuOpen, setMenuOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!deleteConfirmOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deletingAccount) {
        setDeleteConfirmOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [deleteConfirmOpen, deletingAccount]);

  const handleConfirmDeleteAccount = async () => {
    setDeleteError(null);
    setDeletingAccount(true);
    try {
      const deleted = await deleteAccount();
      if (deleted) {
        setDeleteConfirmOpen(false);
      }
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Could not delete your account. Please try again.'
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  const navItems = [
    { href: '/', label: 'Discover' },
    {
      href: '/for-you',
      label:
        unreadFollowedCreatorIds.size > 0
          ? `For You (${unreadFollowedCreatorIds.size})`
          : 'For You',
    },
    { href: '/studio', label: 'Creator Studio' },
  ];
  const remindersAriaLabel =
    unreadReminderCount > 0 ? `Reminders (${unreadReminderCount} unread)` : 'Reminders';

  const myCreatorHref = myCreatorProfile ? `/c/${myCreatorProfile.username}` : null;
  const isOpeningMyProfile = Boolean(myCreatorHref && pendingNav?.href === myCreatorHref);

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-[#DADDE1]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-6">
          {/* Zone 1: Single-element Brand Wordmark */}
          <MainTabLink
            href="/"
            className="inline-flex items-center gap-1.5 sm:gap-2 font-display text-base min-[375px]:text-lg sm:text-xl lg:text-2xl font-bold tracking-tight text-[#1877F2] whitespace-nowrap shrink-0"
          >
            <BrandLogo size="md" />
            <span>DropCalendar</span>
          </MainTabLink>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-4 lg:gap-7 text-sm font-medium text-[#65676B]"
          >
            {navItems.map((item) => {
              const active = pathname === item.href;
              const isLoading = pendingNav?.href === item.href;
              return (
                <MainTabLink
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1 transition-colors ${
                    active
                      ? 'text-[#1877F2] font-semibold underline decoration-[#1877F2] decoration-2 underline-offset-8'
                      : 'hover:text-[#1877F2] hover:underline hover:decoration-[#1877F2]/40 hover:underline-offset-8'
                  }`}
                >
                  <span>{item.label}</span>
                  {isLoading && <Loader2 className="w-3.5 h-3.5 text-[#1877F2] animate-spin shrink-0" />}
                </MainTabLink>
              );
            })}
            <MainTabLink
              href="/reminders"
              aria-label={remindersAriaLabel}
              title={remindersAriaLabel}
              className={`inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 p-1.5 rounded-lg transition-colors ${
                pathname === '/reminders'
                  ? 'text-[#1877F2] bg-[#E7F3FF]'
                  : 'text-[#65676B] hover:text-[#1877F2] hover:bg-[#F0F2F5]'
              }`}
            >
              {pendingNav?.href === '/reminders' ? (
                <Loader2 className="w-[18px] h-[18px] text-[#1877F2] animate-spin shrink-0" />
              ) : (
                <Bell className="w-[18px] h-[18px] shrink-0" />
              )}
              {unreadReminderCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[16px] h-4 px-1 text-[10px] font-bold leading-none tabular-nums text-white bg-[#1877F2] rounded-full">
                  {unreadReminderCount > 99 ? '99+' : unreadReminderCount}
                </span>
              )}
            </MainTabLink>
          </nav>

          {/* Zone 3: 1 Primary Action / Account Menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            {!user ? (
              <button
                type="button"
                onClick={() =>
                  openAuthPrompt(
                    'Sign in with Google to hype drops, save reminders, vote in polls, or register your creator page.'
                  )
                }
                className="px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white bg-[#1877F2] rounded-lg hover:bg-[#166FE5] transition-colors whitespace-nowrap shrink-0"
              >
                Sign in
              </button>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
                {myCreatorProfile && myCreatorHref ? (
                  <MainTabLink
                    href={myCreatorHref}
                    transitionLabel={`Opening @${myCreatorProfile.username}...`}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#1C1E21] hover:text-[#1877F2] transition-colors whitespace-nowrap shrink-0 max-w-[88px] min-[375px]:max-w-[115px] sm:max-w-[150px] md:max-w-[125px] lg:max-w-[180px]"
                  >
                    {isOpeningMyProfile && (
                      <Loader2 className="w-3.5 h-3.5 text-[#1877F2] animate-spin shrink-0" />
                    )}
                    <span className="truncate">@{myCreatorProfile.username}</span>
                  </MainTabLink>
                ) : (
                  <button
                    type="button"
                    onClick={openProfileModal}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#1C1E21] hover:text-[#1877F2] transition-colors whitespace-nowrap shrink-0 max-w-[88px] min-[375px]:max-w-[115px] sm:max-w-[150px] md:max-w-[125px] lg:max-w-[180px]"
                  >
                    <span className="truncate">{user.displayName || 'Account'}</span>
                  </button>
                )}

                <div ref={menuContainerRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setMenuOpen((prev) => !prev)}
                    aria-label="Account menu"
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    className={`p-2 rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      menuOpen
                        ? 'bg-[#E7F3FF] border-[#1877F2] text-[#1466D8]'
                        : 'bg-[#F0F2F5] border-[#CED0D4] text-[#1C1E21] hover:bg-[#E4E6EB]'
                    }`}
                  >
                    <Menu className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
                  </button>

                  <AnimatePresence>
                    {menuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -4, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.98 }}
                        transition={{ duration: 0.14 }}
                        role="menu"
                        aria-label="Account options"
                        className="absolute right-0 top-full mt-2 w-56 bg-white border border-[#DADDE1] rounded-xl shadow-lg p-1.5 z-50 space-y-0.5"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            openProfileModal();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-[#1C1E21] hover:bg-[#F0F2F5] rounded-lg transition-colors text-left"
                        >
                          <UserCog className="w-4 h-4 text-[#1877F2] shrink-0" />
                          <span>Profile &amp; Platforms</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            setPrivacyModalOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-[#1C1E21] hover:bg-[#F0F2F5] rounded-lg transition-colors text-left"
                        >
                          <Shield className="w-4 h-4 text-[#1877F2] shrink-0" />
                          <span>Privacy Policy</span>
                        </button>

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            void signOutUser();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-[#1C1E21] hover:bg-[#F0F2F5] rounded-lg transition-colors text-left"
                        >
                          <LogOut className="w-4 h-4 text-[#65676B] shrink-0" />
                          <span>Sign out</span>
                        </button>

                        <div className="my-1 border-t border-[#E4E6EB]" />

                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMenuOpen(false);
                            setDeleteError(null);
                            setDeleteConfirmOpen(true);
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors text-left"
                        >
                          <Trash2 className="w-4 h-4 shrink-0" />
                          <span>Delete account</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mobile compact secondary navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-[#DADDE1] px-3 sm:px-4 py-1.5 flex items-center justify-start min-[380px]:justify-between gap-1 min-[375px]:gap-2 overflow-x-auto text-[11px] min-[375px]:text-xs font-medium text-[#65676B]"
        >
          {navItems.map((item) => {
            const active = pathname === item.href;
            const isLoading = pendingNav?.href === item.href;
            return (
              <MainTabLink
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1 px-2 min-[375px]:px-2.5 py-1.5 rounded-md whitespace-nowrap shrink-0 ${
                  active ? 'bg-[#1877F2] text-white' : 'hover:text-[#1877F2]'
                }`}
              >
                <span>{item.label}</span>
                {isLoading && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
              </MainTabLink>
            );
          })}
          <MainTabLink
            href="/reminders"
            aria-label={remindersAriaLabel}
            title={remindersAriaLabel}
            className={`inline-flex items-center justify-center gap-1 px-2 min-[375px]:px-2.5 py-1.5 rounded-md whitespace-nowrap shrink-0 transition-colors ${
              pathname === '/reminders'
                ? 'bg-[#1877F2] text-white'
                : 'hover:text-[#1877F2]'
            }`}
          >
            {pendingNav?.href === '/reminders' ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Bell className="w-4 h-4 shrink-0" />
            )}
            {unreadReminderCount > 0 && (
              <span
                className={`inline-flex items-center justify-center min-w-[15px] h-[15px] px-1 text-[10px] font-bold leading-none tabular-nums rounded-full ${
                  pathname === '/reminders'
                    ? 'bg-white text-[#1877F2]'
                    : 'bg-[#1877F2] text-white'
                }`}
              >
                {unreadReminderCount > 99 ? '99+' : unreadReminderCount}
              </span>
            )}
          </MainTabLink>
        </nav>
      </header>

      {/* Delete Account Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirmOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => {
              if (!deletingAccount) setDeleteConfirmOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1E21]/50 backdrop-blur-xs px-4 py-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-modal-title"
          >
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white border border-[#DADDE1] rounded-2xl p-5 sm:p-6 shadow-xl relative space-y-4"
            >
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteConfirmOpen(false)}
                aria-label="Close delete account confirmation"
                className="absolute top-4 right-4 p-2 text-[#65676B] hover:text-[#1C1E21] rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-start gap-3 pr-8">
                <div className="p-2.5 rounded-xl bg-red-50 text-red-600 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1.5">
                  <h2
                    id="delete-account-modal-title"
                    className="font-display text-xl font-bold text-[#1C1E21]"
                  >
                    Delete your account?
                  </h2>
                  <p className="text-sm text-[#65676B] leading-relaxed">
                    This permanently deletes your DropCalendar account, including your creator profile,{' '}
                    <span className="font-mono text-[#1C1E21]">
                      {myCreatorProfile ? `@${myCreatorProfile.username}` : 'username'}
                    </span>
                    , scheduled drops, fan polls, reminders, and follows. This action cannot be undone.
                  </p>
                </div>
              </div>

              {deleteError && (
                <p className="text-sm font-medium text-red-600">{deleteError}</p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E4E6EB]">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setDeleteConfirmOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-[#1C1E21] bg-[#F0F2F5] border border-[#CED0D4] rounded-xl hover:bg-[#E4E6EB] disabled:opacity-60 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={handleConfirmDeleteAccount}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 disabled:opacity-60 transition-colors"
                >
                  {deletingAccount && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{deletingAccount ? 'Deleting...' : 'Delete account'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <PrivacyPolicyModal
        open={privacyModalOpen}
        onClose={() => setPrivacyModalOpen(false)}
      />
    </>
  );
}
