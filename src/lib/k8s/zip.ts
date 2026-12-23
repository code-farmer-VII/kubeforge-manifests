import JSZip from "jszip";
import type { GeneratedManifest, ManifestFilename } from "@/types/k8s";

export const ALLOWED_MANIFEST_FILENAMES: ReadonlySet<string> = new Set<ManifestFilename>([
  "deployment.yaml",
  "service.yaml",
  "configmap.yaml",
  "secret.yaml",
  "ingress.yaml",
]);

export async function createManifestsZip(
  manifests: GeneratedManifest[],
): Promise<Uint8Array> {
  const zip = new JSZip();

  for (const manifest of manifests) {
    if (!ALLOWED_MANIFEST_FILENAMES.has(manifest.filename)) {
      throw new Error(`Disallowed manifest filename: ${manifest.filename}`);
    }
    zip.file(manifest.filename, manifest.yaml, {
      binary: false,
      createFolders: false,
    });
  }

  return zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
}
