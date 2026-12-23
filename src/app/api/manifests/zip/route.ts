import { NextResponse } from "next/server";
import { generateManifests } from "@/lib/k8s/generator";
import {
  formatZodIssues,
  manifestGenerateRequestSchema,
} from "@/lib/k8s/validators";
import { createManifestsZip } from "@/lib/k8s/zip";
import {
  errorResponse,
  NO_STORE_HEADERS,
  readJsonBodyWithLimit,
  sanitizeHeaderFilename,
  verifySameOrigin,
} from "@/lib/security/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return errorResponse("Cross-origin request rejected.", 403);
  }

  const body = await readJsonBodyWithLimit(request);
  if (!body.ok) {
    return errorResponse(body.message, body.status);
  }

  const parsed = manifestGenerateRequestSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse("Configuration validation failed.", 400, {
      fields: formatZodIssues(parsed.error),
    });
  }

  const { config, secretMode } = parsed.data;
  const result = generateManifests(config, {
    redactSecrets: secretMode === "redact",
  });

  const zipBytes = await createManifestsZip(result.manifests);
  const archiveName = `${sanitizeHeaderFilename(config.deployment.name)}-manifests.zip`;

  return new NextResponse(Buffer.from(zipBytes), {
    status: 200,
    headers: {
      ...NO_STORE_HEADERS,
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${archiveName}"`,
      "Content-Length": String(zipBytes.byteLength),
      "X-Content-Type-Options": "nosniff",
    },
  });
}
