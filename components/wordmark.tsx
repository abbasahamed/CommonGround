export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`headline inline-flex items-center gap-2 text-[17px] ${className}`}
    >
      <svg aria-hidden viewBox="0 0 20 20" className="size-5">
        <circle
          cx="7.5"
          cy="10"
          r="5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <circle
          cx="12.5"
          cy="10"
          r="5.5"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.8"
        />
      </svg>
      CommonGround
    </span>
  );
}
