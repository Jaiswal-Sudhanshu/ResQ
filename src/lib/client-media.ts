import type { IncidentAnalysis } from "@/domain/incident";

const MAX_CLIENT_IMAGE_BYTES = 1.5 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 1600;

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Downscales oversized raster images on the client before upload to save
 * bandwidth and Gemini token budget without discarding essential visual detail.
 */
export async function prepareFileForUpload(file: File): Promise<{
  base64Data: string;
  mimeType: string;
  byteSize: number;
}> {
  const isCompressibleImage =
    (file.type === "image/jpeg" ||
      file.type === "image/png" ||
      file.type === "image/webp") &&
    file.size > MAX_CLIENT_IMAGE_BYTES &&
    typeof createImageBitmap === "function";

  if (isCompressibleImage) {
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(
        1,
        MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height),
      );
      const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
      const targetHeight = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
        bitmap.close();
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.82),
        );
        if (blob && blob.size < file.size) {
          const buffer = await blob.arrayBuffer();
          return {
            base64Data: arrayBufferToBase64(buffer),
            mimeType: "image/jpeg",
            byteSize: blob.size,
          };
        }
      } else {
        bitmap.close();
      }
    } catch {
      // Fallback to original bytes if canvas compression is unavailable.
    }
  }

  const buffer = await file.arrayBuffer();
  return {
    base64Data: arrayBufferToBase64(buffer),
    mimeType: file.type || "application/octet-stream",
    byteSize: file.size,
  };
}

export function formatClientResponderReport(analysis: IncidentAnalysis): string {
  const b = analysis.responderBriefing;
  return [
    `RESQ RESPONDER HANDOFF — ${b.incidentId}`,
    `Urgency: ${b.urgency} | Category: ${b.incidentCategory}`,
    `Location: ${b.location}`,
    `Affected: ${b.affectedIndividuals}`,
    `Summary: ${analysis.situationSummary}`,
    `Observed Hazards: ${b.observedHazards.join("; ") || "None directly observed"}`,
    `Reported Hazards: ${b.reportedHazards.join("; ") || "None reported"}`,
    `Medical History: ${b.relevantMedicalHistory}`,
    `Unknowns: ${b.unknownInformation.join("; ") || "None"}`,
    `Immediate Actions: ${analysis.immediateActions.map((a) => `[${a.actionId}] ${a.description}`).join(" | ")}`,
    `Verification: ${b.evidenceAndVerificationStatus}`,
    `Notice: ${b.prototypeDisclaimer}`,
  ].join("\n");
}
