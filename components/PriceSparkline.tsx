"use client";

import React, { useCallback, useId, useMemo, useRef, useState } from "react";
import { PricePoint } from "@/lib/types";

const W = 600;
const H = 160;
const PX = 20;
const PY = 18;

function smooth(pts: Array<{ x: number; y: number }>): string {
  if (pts.length < 2) return "";
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const cpx = (prev.x + curr.x) / 2;
    d += ` C ${cpx} ${prev.y}, ${cpx} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  return d;
}

export function PriceSparkline({
  series,
  entityName,
  isSynthetic = true,
}: {
  series: PricePoint[];
  entityName: string;
  isSynthetic?: boolean;
}) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const [tooltip, setTooltip] = useState<{
    x: number; y: number; price: number; date: string; benchPct: number | null;
  } | null>(null);

  const closes = useMemo(() => (series ?? []).map((p) => p.close), [series]);
  const minVal = useMemo(() => closes.length ? Math.min(...closes) : 0, [closes]);
  const maxVal = useMemo(() => closes.length ? Math.max(...closes) : 1, [closes]);
  const range = maxVal - minVal || 1;

  const pts = useMemo(() => {
    if (!series || series.length < 2) return [];
    return series.map((p, i) => ({
      x: PX + (i / (series.length - 1)) * (W - PX * 2),
      y: H - PY - ((p.close - minVal) / range) * (H - PY * 2),
      price: p.close,
      date: p.date,
      benchmark: p.benchmark,
    }));
  }, [series, minVal, range]);

  const hasBench = useMemo(
    () => (series ?? []).some((p) => p.benchmark && p.benchmark > 0),
    [series]
  );

  const benchPts = useMemo(() => {
    if (!hasBench || !series || series.length < 2) return [];
    const benchVals = series.map((s) => s.benchmark ?? 0).filter(Boolean);
    const benchMin = Math.min(...benchVals);
    const benchMax = Math.max(...benchVals);
    const br = benchMax - benchMin || 1;
    return series.map((p, i) => ({
      x: PX + (i / (series.length - 1)) * (W - PX * 2),
      y: H - PY - (((p.benchmark ?? benchMin) - benchMin) / br) * (H - PY * 2),
    }));
  }, [hasBench, series]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (!pts.length) return;
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const svgX = ((e.clientX - rect.left) / rect.width) * W;
      let closest = pts[0];
      let minDist = Infinity;
      for (const pt of pts) {
        const d = Math.abs(pt.x - svgX);
        if (d < minDist) { minDist = d; closest = pt; }
      }
      const benchRef = hasBench
        ? (series ?? []).find((p) => p.date === closest.date)?.benchmark ?? null
        : null;
      const benchPct =
        benchRef && series && series[0]?.benchmark
          ? ((benchRef - series[0].benchmark) / series[0].benchmark) * 100
          : null;
      setTooltip({ x: closest.x, y: closest.y, price: closest.price, date: closest.date, benchPct });
    },
    [pts, hasBench, series]
  );

  // Guard after all hooks
  if (!series || series.length < 2) {
    return (
      <div className="flex h-36 items-center justify-center rounded-xl border border-[rgba(242,235,221,0.08)] bg-[#07090C] text-sm text-[#F2EBDD]/40">
        No price data yet
      </div>
    );
  }

  const isPositive = closes[closes.length - 1] >= closes[0];
  const strokeColor = isPositive ? "#6EE7D8" : "#FF5A4E";
  const gradStart = isPositive ? "rgba(110,231,216,0.22)" : "rgba(255,90,78,0.20)";
  const pctChange = ((closes[closes.length - 1] - closes[0]) / closes[0]) * 100;

  const linePath = smooth(pts);
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${H - PY} L ${pts[0].x} ${H - PY} Z`;
  const benchPath = hasBench ? smooth(benchPts) : "";
  const gridY = [0.25, 0.5, 0.75].map((f) => H - PY - f * (H - PY * 2));

  return (
    <div className="rounded-xl border border-[rgba(242,235,221,0.1)] bg-[#07090C] p-4 space-y-2">
      {/* Header row */}
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-[#F2EBDD]/55 truncate">
          {entityName} · {isSynthetic ? "Synthetic price path" : "NSE Bhavcopy EOD"}
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <span className={`font-mono font-semibold tabular-nums ${pctChange >= 0 ? "text-[#6EE7D8]" : "text-[#FF5A4E]"}`}>
            {pctChange >= 0 ? "+" : ""}{pctChange.toFixed(2)}%
          </span>
          <span className="font-mono text-[#F2EBDD]/40 tabular-nums">
            {series[0].date.slice(5)} → {series[series.length - 1].date.slice(5)}
          </span>
        </div>
      </div>

      {/* Chart */}
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="h-40 w-full overflow-visible cursor-crosshair"
          role="img"
          aria-label={`${entityName} price trend from ${series[0].date} to ${series[series.length - 1].date}`}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setTooltip(null)}
        >
          <defs>
            <linearGradient id={`area-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={gradStart} />
              <stop offset="100%" stopColor="rgba(0,0,0,0)" />
            </linearGradient>
            <clipPath id={`clip-${uid}`}>
              <rect x={PX} y={PY} width={W - PX * 2} height={H - PY * 2} />
            </clipPath>
            <mask id={`draw-${uid}`}>
              <rect x="0" y="0" width={W} height={H} fill="white">
                <animate
                  attributeName="width" from="0" to={W} dur="1.1s" fill="freeze"
                  calcMode="spline" keyTimes="0;1" keySplines="0.22 1 0.36 1"
                />
              </rect>
            </mask>
          </defs>

          {/* Grid lines */}
          {gridY.map((gy, i) => (
            <line key={i} x1={PX} y1={gy} x2={W - PX} y2={gy}
              stroke="rgba(242,235,221,0.055)" strokeWidth="1" strokeDasharray="4 5" />
          ))}
          {/* Baseline */}
          <line x1={PX} y1={H - PY} x2={W - PX} y2={H - PY}
            stroke="rgba(242,235,221,0.1)" strokeWidth="1" />

          {/* Area fill */}
          <path d={areaPath} fill={`url(#area-${uid})`}
            clipPath={`url(#clip-${uid})`} mask={`url(#draw-${uid})`} />

          {/* Benchmark line */}
          {hasBench && (
            <path d={benchPath} fill="none"
              stroke="rgba(255,176,32,0.4)" strokeWidth="1.5" strokeDasharray="5 3"
              clipPath={`url(#clip-${uid})`} mask={`url(#draw-${uid})`} />
          )}

          {/* Price line */}
          <path d={linePath} fill="none"
            stroke={strokeColor} strokeWidth="2.5"
            strokeLinejoin="round" strokeLinecap="round"
            clipPath={`url(#clip-${uid})`} mask={`url(#draw-${uid})`} />

          {/* End dot pulse */}
          <circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r="6"
            fill={strokeColor} opacity="0.15">
            <animate attributeName="r" values="4;10;4" dur="2.4s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.25;0;0.25" dur="2.4s" repeatCount="indefinite" />
          </circle>
          <circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y}
            r="3.5" fill="#0B0E14" stroke={strokeColor} strokeWidth="2" />

          {/* Tooltip crosshair */}
          {tooltip && (
            <>
              <line x1={tooltip.x} y1={PY} x2={tooltip.x} y2={H - PY}
                stroke="rgba(242,235,221,0.18)" strokeWidth="1" strokeDasharray="3 3" />
              <circle cx={tooltip.x} cy={tooltip.y}
                r="4.5" fill={strokeColor} stroke="#0B0E14" strokeWidth="1.5" />
            </>
          )}
        </svg>

        {/* Tooltip bubble */}
        {tooltip && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg border border-[rgba(242,235,221,0.14)] bg-[#0D1318] px-3 py-2 shadow-xl"
            style={{
              left: `${(tooltip.x / W) * 100}%`,
              top: `${Math.max(0, (tooltip.y / H) * 100 - 18)}%`,
            }}
          >
            <div className="font-mono text-xs font-semibold tabular-nums text-[#F2EBDD]">
              ₹{tooltip.price.toFixed(2)}
            </div>
            <div className="text-[11px] text-[#F2EBDD]/50">{tooltip.date}</div>
            {tooltip.benchPct !== null && (
              <div className="text-[11px] text-[#FFB020]/75">
                Bench {tooltip.benchPct >= 0 ? "+" : ""}{tooltip.benchPct.toFixed(1)}%
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex justify-between font-mono text-[11px] tabular-nums text-[#F2EBDD]/35">
        <span>↓ ₹{minVal.toFixed(2)}</span>
        {hasBench && <span className="text-[#FFB020]/45">— benchmark</span>}
        <span>↑ ₹{maxVal.toFixed(2)}</span>
      </div>
    </div>
  );
}
