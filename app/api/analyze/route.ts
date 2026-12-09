import { NextRequest, NextResponse } from "next/server";
import { analyzeEntityAsync } from "@/lib/analysis/engine";
import {
  MAX_BODY_BYTES,
  validateAnalyzeRequest,
  ValidationError,
} from "@/lib/validation/schemas";

export async function POST(req: NextRequest) {
  try {
    const rawText = await req.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          error: {
            code: "PAYLOAD_TOO_LARGE",
            message: `Request body exceeds ${MAX_BODY_BYTES} bytes.`,
          },
        },
        { status: 413 }
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        {
          error: {
            code: "MALFORMED_JSON",
            message: "Request body is not valid JSON.",
          },
        },
        { status: 400 }
      );
    }

    const validated = validateAnalyzeRequest(parsedJson);
    const { analysis } = await analyzeEntityAsync({
      entityId: validated.entityId,
      mode: validated.mode,
      provider: validated.provider,
      extraDocs: validated.extraDocs,
      previousHistory: validated.previousHistory,
    });

    // Backward-compatible top-level AnalysisResult response
    return NextResponse.json(analysis, { status: 200 });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json(
        { error: { code: err.code, message: err.message } },
        { status: err.status }
      );
    }

    const message =
      err instanceof Error ? err.message : "Failed to run entity analysis.";
    return NextResponse.json(
      { error: { code: "ANALYSIS_FAILED", message } },
      { status: 502 }
    );
  }
}
