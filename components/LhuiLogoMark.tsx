export function LhuiLogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="12" fill="#0B5ED7" />
      <circle cx="20" cy="17" r="7" fill="#FFFFFF" />
      <path
        d="M11 30C11 25.5817 15.0294 22 20 22C24.9706 22 29 25.5817 29 30"
        stroke="#F5B700"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="20" cy="17" r="3" fill="#0B5ED7" />
    </svg>
  );
}
