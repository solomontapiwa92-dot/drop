import { Loader2 } from 'lucide-react';

export default function CreatorPageLoading() {
  return (
    <div className="max-w-6xl mx-auto px-6 py-24 flex flex-col items-center justify-center gap-3 text-center">
      <Loader2 className="w-7 h-7 text-[#1877F2] animate-spin" />
      <p className="text-sm font-medium text-[#65676B]">Loading creator page...</p>
    </div>
  );
}
