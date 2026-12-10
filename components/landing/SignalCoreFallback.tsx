import React from "react";

/**
 * Static SVG/CSS fallback of the final ordered "signal" state.
 * Rendered when WebGL is unavailable, prefers-reduced-motion is enabled,
 * or navigator.hardwareConcurrency <= 4.
 */
export function SignalCoreFallback({ label }: { label?: string }) {
  return (
    <div
      className="relative flex h-full w-full items-center justify-center bg-[#07090C]"
      aria-hidden="true"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, rgba(14, 59, 58, 0.42) 0%, rgba(7, 9, 12, 0) 64%)",
        }}
      />
      <svg
        viewBox="0 0 460 460"
        className="relative h-full w-full max-h-[420px] max-w-[420px]"
        fill="none"
      >
        <circle
          cx="230"
          cy="230"
          r="192"
          stroke="#6EE7D8"
          strokeOpacity="0.16"
          strokeWidth="1"
          strokeDasharray="3 6"
        />
        <ellipse
          cx="230"
          cy="230"
          rx="174"
          ry="68"
          transform="rotate(-24 230 230)"
          stroke="#6EE7D8"
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />
        <ellipse
          cx="230"
          cy="230"
          rx="164"
          ry="60"
          transform="rotate(30 230 230)"
          stroke="#0E3B3A"
          strokeWidth="1.5"
        />
        <circle
          cx="230"
          cy="230"
          r="116"
          stroke="#6EE7D8"
          strokeOpacity="0.24"
          strokeWidth="1"
        />

        {/* Ordered icosahedral lattice */}
        <polygon
          points="230,118 326,184 290,308 170,308 134,184"
          fill="#0E3B3A"
          fillOpacity="0.32"
          stroke="#6EE7D8"
          strokeOpacity="0.68"
          strokeWidth="1.4"
        />
        <polygon
          points="230,118 290,308 134,184"
          stroke="#6EE7D8"
          strokeOpacity="0.38"
          strokeWidth="1"
        />
        <polygon
          points="230,118 326,184 170,308"
          stroke="#6EE7D8"
          strokeOpacity="0.38"
          strokeWidth="1"
        />
        <line
          x1="134"
          y1="184"
          x2="326"
          y2="184"
          stroke="#6EE7D8"
          strokeOpacity="0.28"
          strokeWidth="1"
        />

        {/* Bright saffron signal core */}
        <circle cx="230" cy="224" r="34" fill="#FFB020" fillOpacity="0.18" />
        <circle
          cx="230"
          cy="224"
          r="16"
          fill="#FFB020"
          fillOpacity="0.45"
          stroke="#FFB020"
          strokeWidth="1.5"
        />
        <circle cx="230" cy="224" r="7" fill="#FFB020" />

        {/* Ordered lattice nodes */}
        <circle cx="230" cy="118" r="3.5" fill="#6EE7D8" />
        <circle cx="326" cy="184" r="3.5" fill="#6EE7D8" />
        <circle cx="290" cy="308" r="3.5" fill="#6EE7D8" />
        <circle cx="170" cy="308" r="3.5" fill="#6EE7D8" />
        <circle cx="134" cy="184" r="3.5" fill="#6EE7D8" />
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </div>
  );
}
