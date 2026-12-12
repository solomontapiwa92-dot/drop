'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { MainTabLink, useCurrentRoutePath } from './MainTabNavigation';

export function Footer() {
  const pathname = useCurrentRoutePath();
  const isDiscover = pathname === '/';
  const [aboutOpen, setAboutOpen] = useState(false);

  useEffect(() => {
    if (!aboutOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAboutOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [aboutOpen]);

  return (
    <>
      <footer className="border-t border-[#DADDE1] bg-white mt-12 sm:mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col items-center justify-center gap-2">
          <div className="flex items-center justify-center gap-2">
            <BrandLogo size="sm" />
            <span className="font-display font-bold text-[#1877F2] text-base tracking-tight">
              DropCalendar
            </span>
          </div>

          <div className="flex items-center justify-center gap-3">
            {isDiscover && (
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="px-3 py-1 text-xs font-medium text-[#65676B] hover:text-[#1466D8] hover:bg-[#F0F2F5] rounded-lg transition-colors"
              >
                About
              </button>
            )}
            <MainTabLink
              href="/privacy"
              className="px-3 py-1 text-xs font-medium text-[#65676B] hover:text-[#1466D8] hover:bg-[#F0F2F5] rounded-lg transition-colors"
            >
              Privacy Policy
            </MainTabLink>
          </div>
        </div>
      </footer>

      {aboutOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setAboutOpen(false);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1E21]/50 backdrop-blur-xs px-4 py-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-drop-title"
        >
          <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white border border-[#DADDE1] rounded-xl p-5 sm:p-6 shadow-xl relative space-y-5">
            <button
              type="button"
              onClick={() => setAboutOpen(false)}
              aria-label="Close About DropCalendar dialog"
              className="absolute top-4 right-4 p-2 text-[#65676B] hover:text-[#1C1E21] rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-2 pr-8">
              <div className="inline-flex items-center gap-1.5">
                <BrandLogo size="sm" />
                <p className="text-xs font-semibold text-[#1877F2]">About DropCalendar</p>
              </div>
              <h2
                id="about-drop-title"
                className="font-display text-xl sm:text-2xl font-bold text-[#1C1E21]"
              >
                One schedule for every creator drop
              </h2>
              <p className="text-sm text-[#65676B] leading-relaxed">
                DropCalendar brings upcoming videos, livestreams, and fan polls from creators across platforms into one organized place.
              </p>
            </div>

            <div className="space-y-3 pt-3 border-t border-[#E4E6EB] text-sm text-[#1C1E21]">
              <div>
                <p className="font-semibold">For fans</p>
                <p className="text-[#65676B] text-xs sm:text-sm leading-relaxed mt-0.5">
                  Track upcoming releases with live countdowns, hype drops you are excited for, vote in creator polls, and get notified before release time.
                </p>
              </div>
              <div>
                <p className="font-semibold">For creators</p>
                <p className="text-[#65676B] text-xs sm:text-sm leading-relaxed mt-0.5">
                  Publish your release schedule across connected platforms, share one clean creator link, and let fans vote on what you create next.
                </p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="w-full sm:w-auto px-5 py-2.5 text-sm font-semibold text-white bg-[#1877F2] rounded-lg hover:bg-[#166FE5] transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
