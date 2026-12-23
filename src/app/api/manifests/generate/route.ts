import { generateManifests } from "@/lib/k8s/generator";
import {
  formatZodIssues,
  manifestGenerateRequestSchema,
} from "@/lib/k8s/validators";
import {
  errorResponse,
  jsonResponse,
  readJsonBodyWithLimit,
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

  const result = generateManifests(parsed.data.config, {
    redactSecrets: parsed.data.secretMode === "redact",
  });

  return jsonResponse(result);
}
