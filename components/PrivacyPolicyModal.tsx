'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { PrivacyPolicyContent } from './PrivacyPolicyContent';

export function PrivacyPolicyModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 w-full flex flex-col bg-[#F0F2F5]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-policy-modal-title"
        >
          <header className="w-full bg-white border-b border-[#DADDE1] shrink-0">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-start justify-between gap-4">
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-semibold text-[#1466D8]">Legal</p>
                <h2
                  id="privacy-policy-modal-title"
                  className="font-display text-xl sm:text-2xl font-bold text-[#1C1E21]"
                >
                  Privacy Policy
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Privacy Policy"
                className="p-2 text-[#65676B] hover:text-[#1C1E21] hover:bg-[#F0F2F5] rounded-lg transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto overscroll-contain">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
              <PrivacyPolicyContent />
            </div>
          </div>

          <footer className="w-full bg-white border-t border-[#DADDE1] shrink-0">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2 text-sm font-semibold text-white bg-[#1877F2] rounded-xl hover:bg-[#166FE5] transition-colors"
              >
                Close
              </button>
            </div>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
