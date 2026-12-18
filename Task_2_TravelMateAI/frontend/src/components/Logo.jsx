export function Logo({ className = 'w-9 h-9' }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Chat bubble base */}
      <path
        d="M20 4C11.163 4 4 10.626 4 18.8C4 22.86 5.774 26.535 8.65 29.21L7.1 35.2L13.36 32.36C15.41 33.16 17.65 33.6 20 33.6C28.837 33.6 36 26.974 36 18.8C36 10.626 28.837 4 20 4Z"
        fill="#0B1F3A"
      />
      <path
        d="M20 6C12.268 6 6 11.73 6 18.8C6 22.45 7.67 25.73 10.35 28.06L9.4 31.85L13.25 30.1C15.27 31.05 17.56 31.6 20 31.6C27.732 31.6 34 25.87 34 18.8C34 11.73 27.732 6 20 6Z"
        fill="#2563EB"
      />
      {/* Compass ring */}
      <circle cx="20" cy="18.8" r="8.5" stroke="#38BDF8" strokeWidth="1.6" strokeDasharray="2 2" />
      {/* Airplane / compass pointer */}
      <path
        d="M26.2 12.6L18.2 16.4L13.8 18.2L17.4 20L19.2 23.6L21 19.2L26.2 12.6Z"
        fill="#FFFFFF"
      />
      {/* Teal accent dot */}
      <circle cx="26.5" cy="12.3" r="2.2" fill="#14B8A6" />
    </svg>
  );
}
