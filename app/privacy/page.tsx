import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { MainTabLink } from '@/components/MainTabNavigation';
import { PrivacyPolicyContent } from '@/components/PrivacyPolicyContent';

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div>
        <MainTabLink
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#65676B] hover:text-[#1466D8] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Discover</span>
        </MainTabLink>
      </div>

      <PrivacyPolicyContent />
    </div>
  );
}
