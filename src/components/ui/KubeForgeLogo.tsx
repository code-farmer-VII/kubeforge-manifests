import React from "react";

interface KubeForgeLogoProps {
  className?: string;
}

/**
 * Formal architectural KubeForge emblem: an isometric container prism
 * whose right elevation forms a precision-cut "F" (Forge).
 */
export function KubeForgeLogo({ className = "h-9 w-9" }: KubeForgeLogoProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="0.75"
        y="0.75"
        width="34.5"
        height="34.5"
        rx="6"
        fill="#0f172a"
        stroke="#2c3e5e"
        strokeWidth="1.5"
      />
      {/* Top isometric plane */}
      <path d="M18 8L26 12.5L18 17L10 12.5L18 8Z" fill="#f1f5f9" />
      {/* Left structural elevation */}
      <path d="M10 14.2L17.1 18.2V26.8L10 22.8V14.2Z" fill="#326ce5" />
      {/* Right elevation — forged stacked plates forming an architectural F */}
      <path d="M26 14.2L18.9 18.2V21.4L26 17.4V14.2Z" fill="#93c5fd" />
      <path d="M26 19.2L18.9 23.2V26.8L26 22.8V19.2Z" fill="#60a5fa" />
    </svg>
  );
}
