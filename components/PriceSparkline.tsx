import React from "react";
import { PricePoint } from "@/lib/types";

export function PriceSparkline({
  series,
  entityName,
  isSynthetic = true,
}: {
  series: PricePoint[];
  entityName: string;
  isSynthetic?: boolean;
}) {
  if (!series || series.length < 2) {
    return (
      <div className="flex h-32 items-center justify-center rounded-lg border border-[#1B2230] bg-[#0E131D] text-xs text-slate-400">
        No price series available
      </div>
    );
  }

  const width = 440;
  const height = 132;
  const padX = 16;
  const padY = 16;

  const closes = series.map((p) => p.close);
  const minVal = Math.min(...closes);
  const maxVal = Math.max(...closes);
  const range = maxVal - minVal || 1;

  const points = series.map((p, idx) => {
    const x = padX + (idx / (series.length - 1)) * (width - padX * 2);
    const y =
      height - padY - ((p.close - minVal) / range) * (height - padY * 2);
    return { x, y, ...p };
  });

  const polyline = points.map((pt) => `${pt.x},${pt.y}`).join(" ");
  const isPositive = closes[closes.length - 1] >= closes[0];
  const strokeColor = isPositive ? "#34D399" : "#F87171";

  return (
    <div className="rounded-lg border border-[#1B2230] bg-[#0E131D] p-3">
      <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
        <span>
          {entityName} ·{" "}
          {isSynthetic
            ? "30D Synthetic Price Path"
            : "NSE Bhavcopy EOD Price Path"}
        </span>
        <span className="font-mono tabular-nums">
          {series[0].date} → {series[series.length - 1].date}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-28 w-full overflow-visible"
        role="img"
        aria-label={`${entityName} ${isSynthetic ? "synthetic" : "NSE Bhavcopy EOD"} price trend from ${series[0].date} to ${series[series.length - 1].date}`}
      >
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="#1B2230"
          strokeWidth="1"
        />
        <line
          x1={padX}
          y1={padY}
          x2={width - padX}
          y2={padY}
          stroke="#1B2230"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        <polyline
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.25"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />
        {points.map((pt) => (
          <circle
            key={pt.date}
            cx={pt.x}
            cy={pt.y}
            r="3"
            fill="#0B0E14"
            stroke={strokeColor}
            strokeWidth="1.75"
          />
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] font-mono tabular-nums text-slate-400">
        <span>Low: ₹{minVal.toFixed(2)}</span>
        <span>High: ₹{maxVal.toFixed(2)}</span>
      </div>
    </div>
  );
}
