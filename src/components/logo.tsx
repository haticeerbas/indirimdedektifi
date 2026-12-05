/** Logo: büyüteç camının içinde fiyat etiketi. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="13.5" cy="13.5" r="10" fill="#FFC93C" stroke="#14213D" strokeWidth="2.5" />
      <path d="M21 21 L29 29" stroke="#14213D" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M8.5 13.5 L11.5 10 H18.5 V17 H11.5 Z" fill="#14213D" />
      <circle cx="12.4" cy="13.5" r="1.2" fill="#FFC93C" />
    </svg>
  );
}
