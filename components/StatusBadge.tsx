import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  HelpCircle,
  FlaskConical,
  Radio,
} from "lucide-react";
import { Language, MarketRecordDTO, VerificationStatus } from "@/lib/types";
import { t } from "@/lib/i18n";

export function VerificationBadge({
  status,
  lang = "en",
}: {
  status: VerificationStatus;
  lang?: Language;
}) {
  const copy = t(lang).status;
  if (status === "Verified") {
    return (
      <span className="inline-flex items-center gap-1.5 border border-[#6EE7D8]/35 bg-[#0E3B3A]/60 px-2 py-0.5 font-mono text-[11px] font-medium text-[#6EE7D8]">
        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{copy.Verified}</span>
      </span>
    );
  }
  if (status === "Quarantined") {
    return (
      <span className="inline-flex items-center gap-1.5 border border-[#FF5A4E]/45 bg-[#FF5A4E]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#FF5A4E]">
        <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{copy.Quarantined}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 border border-[#FFB020]/40 bg-[#FFB020]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#FFB020]">
      <HelpCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{copy.Unverified}</span>
    </span>
  );
}

export function ProviderStatusBadge({
  mode,
  marketRecord,
  marketError,
  lang,
}: {
  mode: "demo" | "live";
  marketRecord: MarketRecordDTO | null;
  marketError: string | null;
  lang: Language;
}) {
  const copy = t(lang);

  if (mode === "demo") {
    return (
      <span className="inline-flex items-center gap-1.5 border border-[#FFB020]/40 bg-[#FFB020]/10 px-2.5 py-1 font-mono text-[11px] font-medium text-[#FFB020]">
        <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{copy.syntheticFixture}</span>
      </span>
    );
  }

  if (marketError || (marketRecord && marketRecord.providerStatus !== "OK")) {
    return (
      <span className="inline-flex items-center gap-1.5 border border-[#FF5A4E]/45 bg-[#FF5A4E]/10 px-2.5 py-1 font-mono text-[11px] font-medium text-[#FF5A4E]">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {marketRecord?.providerStatus ?? "ERROR"} · {copy.unavailable}
        </span>
      </span>
    );
  }

  if (!marketRecord) {
    return (
      <span className="inline-flex items-center gap-1.5 border border-[#6EE7D8]/35 bg-[#0E3B3A]/50 px-2.5 py-1 font-mono text-[11px] font-medium text-[#6EE7D8]">
        <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{copy.refreshing}</span>
      </span>
    );
  }

  const delayLabel =
    marketRecord.dataDelayStatus === "DELAYED_1_3M"
      ? copy.delayed1_3m
      : marketRecord.dataDelayStatus === "DELAYED_15M"
        ? copy.delayed15m
        : marketRecord.dataDelayStatus === "END_OF_DAY"
          ? copy.endOfDay
          : marketRecord.dataDelayStatus === "SNAPSHOT_CACHED"
            ? "SNAPSHOT_CACHED"
            : marketRecord.dataDelayStatus;

  return (
    <span className="inline-flex items-center gap-1.5 border border-[#6EE7D8]/35 bg-[#0E3B3A]/50 px-2.5 py-1 font-mono text-[11px] font-medium text-[#6EE7D8]">
      <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {marketRecord.providerName} · {delayLabel}
      </span>
      {marketRecord.isStale && (
        <span className="ml-1 bg-[#FFB020]/20 px-1.5 py-0.5 text-[10px] text-[#FFB020]">
          {copy.staleData}
        </span>
      )}
    </span>
  );
}
