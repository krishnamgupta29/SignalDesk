import React from "react";

/**
 * Lightweight, accessible static SVG fallback for the Signal Core visual.
 * Rendered during lazy-load, on narrow mobile viewports, under prefers-reduced-motion,
 * or when WebGL is unavailable.
 */
export function SignalCoreFallback({ label }: { label?: string }) {
  return (
    <div
      className="relative flex h-full w-full items-center justify-center"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 420 420"
        className="h-full w-full max-h-[380px] max-w-[380px]"
        fill="none"
      >
        {/* Fine architectural grid circles */}
        <circle
          cx="210"
          cy="210"
          r="172"
          stroke="#CFC7B4"
          strokeWidth="1"
          strokeDasharray="3 5"
        />
        <ellipse
          cx="210"
          cy="210"
          rx="156"
          ry="64"
          transform="rotate(-24 210 210)"
          stroke="#4B5CC4"
          strokeOpacity="0.45"
          strokeWidth="1.25"
        />
        <ellipse
          cx="210"
          cy="210"
          rx="148"
          ry="58"
          transform="rotate(32 210 210)"
          stroke="#146C43"
          strokeOpacity="0.45"
          strokeWidth="1.25"
        />
        <circle
          cx="210"
          cy="210"
          r="102"
          stroke="#12231C"
          strokeOpacity="0.18"
          strokeWidth="1"
        />

        {/* Converging trajectory lines from noisy outer points to the core */}
        <line x1="68" y1="112" x2="178" y2="188" stroke="#C96A1B" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="2 3" />
        <line x1="348" y1="126" x2="244" y2="190" stroke="#4B5CC4" strokeOpacity="0.45" strokeWidth="1" />
        <line x1="88" y1="306" x2="180" y2="232" stroke="#146C43" strokeOpacity="0.45" strokeWidth="1" />
        <line x1="336" y1="296" x2="242" y2="232" stroke="#4B5CC4" strokeOpacity="0.45" strokeWidth="1" />

        {/* Central prism wireframe + translucent core */}
        <polygon
          points="210,126 284,178 260,276 160,276 136,178"
          fill="#4B5CC4"
          fillOpacity="0.08"
          stroke="#12231C"
          strokeOpacity="0.55"
          strokeWidth="1.4"
        />
        <polygon
          points="210,126 260,276 136,178"
          stroke="#4B5CC4"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
        <polygon
          points="210,126 284,178 160,276"
          stroke="#146C43"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
        <circle
          cx="210"
          cy="210"
          r="34"
          fill="#146C43"
          fillOpacity="0.18"
          stroke="#146C43"
          strokeWidth="1.5"
        />
        <circle cx="210" cy="210" r="10" fill="#146C43" />

        {/* Outer noisy (saffron) and verified (jade / periwinkle) nodes */}
        <circle cx="68" cy="112" r="4.5" fill="#C96A1B" />
        <circle cx="348" cy="126" r="4.5" fill="#4B5CC4" />
        <circle cx="88" cy="306" r="4.5" fill="#146C43" />
        <circle cx="336" cy="296" r="4.5" fill="#4B5CC4" />
        <circle cx="210" cy="54" r="3.5" fill="#C96A1B" />
        <circle cx="360" cy="216" r="3.5" fill="#146C43" />
      </svg>
      {label && (
        <span className="sr-only">{label}</span>
      )}
    </div>
  );
}
