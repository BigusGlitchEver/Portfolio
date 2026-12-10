import React from 'react';
import { ChevronDown } from 'lucide-react';

// A tap-to-open "Details" drop-down. With `desktopOpen`, wide screens show the
// content as-is and only phones get the drop-down.
export default function MobileDetails({
  children,
  label = 'Details',
  desktopOpen = false,
  className = '',
}: {
  children: React.ReactNode;
  label?: string;
  desktopOpen?: boolean;
  className?: string;
}) {
  const dropdown = (
    <details className={`group ${desktopOpen ? 'md:hidden' : ''} ${className}`}>
      <summary className="flex items-center gap-1 cursor-pointer select-none list-none text-sm text-blue-300 hover:text-white [&::-webkit-details-marker]:hidden">
        {label}
        <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
  if (!desktopOpen) return dropdown;
  return (
    <>
      <div className="hidden md:block">{children}</div>
      {dropdown}
    </>
  );
}
