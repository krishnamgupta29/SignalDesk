import React from "react";
import { CheckCircle2, HelpCircle, ShieldAlert } from "lucide-react";
import { Language, VerificationStatus } from "@/lib/types";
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
