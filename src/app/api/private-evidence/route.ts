import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdminSession } from "@/lib/auth/session";
import { checkRateLimit, rateLimitKey, rateLimitResponse } from "@/lib/security/rate-limit";
import { getPrivateEvidenceStorage } from "@/lib/storage/private-storage";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const rateLimit = checkRateLimit(rateLimitKey(request, "private-evidence"), { limit: 60, windowMs: 60_000 });
  if (!rateLimit.ok) return rateLimitResponse(rateLimit.retryAfterSeconds);

  const admin = await getCurrentAdminSession();
  if (!admin) {
    return NextResponse.json({ error: "Admin access is required." }, { status: 403 });
  }

  const storageKey = request.nextUrl.searchParams.get("key")?.trim();
  if (!storageKey) {
    return NextResponse.json({ error: "Private evidence key is required." }, { status: 400 });
  }

  try {
    const evidence = await getPrivateEvidenceStorage().readEvidence(storageKey);
    if (!evidence) {
      return NextResponse.json({ error: "Private evidence was not found." }, { status: 404 });
    }

    return new NextResponse(evidence.body, {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `inline; filename="${sanitizeHeaderFileName(evidence.fileName)}"`,
        "Content-Length": String(evidence.sizeBytes),
        "Content-Type": evidence.mimeType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Private evidence could not be opened.";
    const status = message.includes("Invalid private evidence") ? 400 : 404;
    return NextResponse.json({ error: message }, { status });
  }
}

function sanitizeHeaderFileName(value: string) {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "evidence";
}
