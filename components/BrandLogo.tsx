import Image from 'next/image';

const SIZE_CLASSES = {
  sm: 'w-7 h-7',
  md: 'w-7 h-7 sm:w-9 sm:h-9',
} as const;

export function BrandLogo({ size = 'md' }: { size?: keyof typeof SIZE_CLASSES }) {
  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 ${SIZE_CLASSES[size]}`}
      aria-hidden="true"
    >
      <Image
        src="/assets/drop-logo.png"
        alt="DropCalendar logo"
        width={96}
        height={96}
        priority
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain select-none"
      />
    </span>
  );
}
