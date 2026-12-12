'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { REMINDER_RETENTION_MS, useDrop } from '@/components/DropProvider';
import { DropCard } from '@/components/DropCard';
import { MainTabLink } from '@/components/MainTabNavigation';
import { getLivestreamEndMs, isLivestreamEnded } from '@/lib/validation';

function formatAutoDeleteLabel(notifiedAtMs: number, nowMs: number): string {
  const remainingMs = Math.max(0, notifiedAtMs + REMINDER_RETENTION_MS - nowMs);
  const remainingDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  if (remainingDays <= 1) {
    const remainingHours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
    return remainingHours < 24 ? `Deletes in ${remainingHours}h` : 'Deletes in 1d';
  }
  return `Deletes in ${remainingDays}d`;
}

export function RemindersView() {
  const {
    user,
    drops,
    myNotifyDropIds,
    myNotifyPreNotifiedAtMs,
    myNotifyNotifiedAtMs,
    myNotifyClickedAtMs,
    unreadReminderCount,
    preferences,
    setBrowserPushEnabled,
    removeReminder,
    markRemindersSeen,
    openAuthPrompt,
    showToast,
  } = useDrop();

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const currentNow = Date.now();
    let soonestDelayMs = Number.POSITIVE_INFINITY;

    for (const drop of drops) {
      if (!myNotifyDropIds.has(drop.id)) continue;
      const candidates = [drop.scheduledAtMs];
      if (drop.contentType === 'livestream') {
        candidates.push(getLivestreamEndMs(drop));
      } else {
        const notifiedAt = myNotifyNotifiedAtMs[drop.id] ?? 0;
        if (notifiedAt > 0) {
          candidates.push(notifiedAt + REMINDER_RETENTION_MS);
        }
      }

      for (const ts of candidates) {
        const delay = ts - currentNow;
        if (delay > 0 && delay < soonestDelayMs) {
          soonestDelayMs = delay;
        }
      }
    }

    if (!Number.isFinite(soonestDelayMs) || soonestDelayMs > 24 * 60 * 60 * 1000) {
      return;
    }

    const exactTimer = setTimeout(() => {
      setNowMs(Date.now());
    }, Math.max(25, soonestDelayMs + 25));

    return () => clearTimeout(exactTimer);
  }, [drops, myNotifyDropIds, myNotifyNotifiedAtMs, nowMs]);

  useEffect(() => {
    if (!user || unreadReminderCount === 0) return;
    let cancelled = false;
    void (async () => {
      if (cancelled) return;
      await markRemindersSeen();
    })();
    return () => {
      cancelled = true;
    };
  }, [user, unreadReminderCount, markRemindersSeen]);

  const savedDrops = useMemo(() => {
    const filtered = drops.filter((d) => {
      if (!myNotifyDropIds.has(d.id)) return false;
      if (isLivestreamEnded(d, nowMs)) return false;
      const notifiedAt = myNotifyNotifiedAtMs[d.id] ?? 0;
      if (notifiedAt > 0 && nowMs - notifiedAt >= REMINDER_RETENTION_MS) {
        return false;
      }
      return true;
    });

    const getGroupRank = (d: (typeof filtered)[number]) => {
      if (d.scheduledAtMs <= nowMs) {
        return d.contentType === 'livestream' ? 0 : 1;
      }
      return 2;
    };

    return filtered.sort((a, b) => {
      const rankA = getGroupRank(a);
      const rankB = getGroupRank(b);
      if (rankA !== rankB) return rankA - rankB;
      if (rankA === 1) {
        return b.scheduledAtMs - a.scheduledAtMs;
      }
      return a.scheduledAtMs - b.scheduledAtMs;
    });
  }, [drops, myNotifyDropIds, myNotifyNotifiedAtMs, nowMs]);

  const toggleBrowserAlerts = async () => {
    if (!user) {
      openAuthPrompt('Sign in with Google to save release alerts.');
      return;
    }
    if (!preferences.browserPushEnabled && typeof window !== 'undefined' && 'Notification' in window) {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        await setBrowserPushEnabled(true);
        new Notification('DropCalendar Reminders Active', {
          body: 'You will be alerted when your saved drops are about to release.',
        });
      } else {
        showToast('Browser notifications blocked by browser settings');
      }
      return;
    }
    await setBrowserPushEnabled(!preferences.browserPushEnabled);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8 sm:space-y-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 sm:gap-6 pb-6 sm:pb-8 border-b border-[#DADDE1]">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold text-[#1466D8]">Release Watchlist</p>
          <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#1C1E21]">
            Reminders
          </h1>
          <p className="text-sm sm:text-base text-[#65676B] leading-relaxed">
            Every release you clicked Notify me on. You&apos;ll get a 5-minute heads-up and a final alert at the exact drop time.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleBrowserAlerts}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 self-start md:self-auto ${
            preferences.browserPushEnabled
              ? 'bg-[#1877F2] text-white border-[#1877F2] hover:bg-[#166FE5]'
              : 'bg-white text-[#1C1E21] border-[#CED0D4] hover:border-[#1877F2]/60 hover:bg-[#F0F2F5]'
          }`}
        >
          {preferences.browserPushEnabled ? (
            <BellRing className="w-4 h-4" />
          ) : (
            <Bell className="w-4 h-4" />
          )}
          <span>
            {preferences.browserPushEnabled ? 'Browser Alerts On' : 'Enable Browser Alerts'}
          </span>
        </button>
      </div>

      {!user ? (
        <div className="bg-white border border-[#DADDE1] rounded-2xl p-6 sm:p-10 text-center space-y-4">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1C1E21]">
            Sign in to view your saved reminders
          </h2>
          <p className="text-sm text-[#65676B] max-w-md mx-auto">
            Click Notify me on any Drop card after signing in to track upcoming premieres and livestreams here.
          </p>
          <button
            type="button"
            onClick={() => openAuthPrompt('Sign in with Google to save and view drop reminders.')}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1877F2] rounded-xl hover:bg-[#166FE5] transition-colors"
          >
            Sign in with Google
          </button>
        </div>
      ) : (
        <section className="space-y-5">
          <h2 className="font-display text-2xl font-bold text-[#1C1E21]">
            Saved Reminders ({savedDrops.length})
          </h2>

          {savedDrops.length === 0 ? (
            <div className="bg-white border border-[#DADDE1] rounded-xl p-10 text-center space-y-3">
              <p className="font-display text-lg font-semibold text-[#1C1E21]">
                No reminders saved yet
              </p>
              <p className="text-sm text-[#65676B]">
                Browse Discover and click Notify me on any upcoming video, stream, or release.
              </p>
              <MainTabLink
                href="/"
                className="inline-block px-4 py-2 text-xs font-semibold text-white bg-[#1877F2] rounded-lg hover:bg-[#166FE5] transition-colors"
              >
                Explore Drops
              </MainTabLink>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {savedDrops.map((drop) => {
                const isOut = drop.scheduledAtMs <= nowMs;
                const isClicked = (myNotifyClickedAtMs[drop.id] ?? 0) > 0;
                const preNotifiedAt = myNotifyPreNotifiedAtMs[drop.id] ?? 0;
                const notifiedAt = myNotifyNotifiedAtMs[drop.id] ?? nowMs;

                let reminderMetaText: string | undefined;
                if (!isOut && preNotifiedAt > 0) {
                  reminderMetaText = '5m alert sent';
                } else if (isOut && drop.contentType !== 'livestream') {
                  reminderMetaText = formatAutoDeleteLabel(notifiedAt, nowMs);
                }

                return (
                  <DropCard
                    key={drop.id}
                    drop={drop}
                    showOutIndicatorDot={!isClicked}
                    reminderMetaText={reminderMetaText}
                    onDismissReminder={isOut ? removeReminder : undefined}
                  />
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
