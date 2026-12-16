export function BrandMark({ small = false }: { small?: boolean }) {
  return (
    <span className={small ? "brand-mark brand-mark--small" : "brand-mark"} aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none">
        <path
          d="M5.5 8.5h15.6l5 6.2"
          stroke="currentColor"
          strokeWidth="2.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M21.1 8.5v15" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" />
        <path
          d="M21.1 23.5c0 3-2.4 5.4-5.4 5.4s-5.4-2.4-5.4-5.4"
          stroke="currentColor"
          strokeWidth="2.7"
          strokeLinecap="round"
        />
        <circle cx="21.1" cy="8.5" r="2.3" fill="currentColor" />
      </svg>
    </span>
  );
}
