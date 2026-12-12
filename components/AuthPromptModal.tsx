'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useDrop } from './DropProvider';

export function AuthPromptModal() {
  const { authPrompt, closeAuthPrompt, signInWithGoogle } = useDrop();
  const [signingIn, setSigningIn] = useState(false);

  if (!authPrompt.open) return null;

  const onSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1E21]/50 backdrop-blur-xs px-4 py-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white border border-[#DADDE1] rounded-xl p-5 sm:p-6 shadow-xl relative">
        <button
          type="button"
          onClick={closeAuthPrompt}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 p-2 text-[#65676B] hover:text-[#1C1E21] rounded-lg transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-2 pr-8">
          <div className="inline-flex items-center gap-1.5">
            <BrandLogo size="sm" />
            <p className="text-xs font-semibold text-[#1877F2]">Join DropCalendar</p>
          </div>
          <h2 id="auth-modal-title" className="font-display text-2xl font-bold text-[#1C1E21]">
            Continue with Google
          </h2>
          <p className="text-sm text-[#65676B] leading-relaxed">
            {authPrompt.reason ||
              'Sign in to hype upcoming drops, save release reminders, vote in fan polls, and get a personalized Discover feed.'}
          </p>
        </div>

        <div className="mt-6 space-y-3">
          <button
            type="button"
            disabled={signingIn}
            onClick={onSignIn}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 text-sm font-semibold text-white bg-[#1877F2] rounded-lg hover:bg-[#166FE5] disabled:opacity-60 transition-colors"
          >
            <svg className="w-4 h-4 bg-white rounded-full p-0.5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12Z"
              />
            </svg>
            <span>{signingIn ? 'Opening Google Sign-In...' : 'Sign in with Google'}</span>
          </button>
          <button
            type="button"
            onClick={closeAuthPrompt}
            className="w-full px-4 py-2 text-sm font-medium text-[#65676B] hover:text-[#1C1E21] transition-colors"
          >
            Keep browsing first
          </button>
        </div>
      </div>
    </div>
  );
}
