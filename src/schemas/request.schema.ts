import { z } from "zod";

export const MAX_TEXT_LENGTH = 12_000;
export const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024;
export const MAX_AGGREGATE_UPLOAD_BYTES = 10 * 1024 * 1024;
export const MAX_ATTACHMENTS = 6;
export const MAX_FIELD_TEXT_LENGTH = 4_000;
export const MAX_BASE64_LENGTH = Math.ceil((MAX_FILE_SIZE_BYTES * 4) / 3) + 64;

export const evidenceSourceTypeSchema = z.enum([
  "text",
  "image",
  "audio",
  "pdf",
  "weather",
  "traffic",
  "news",
  "medical_history",
]);

export const evidenceProvenanceSchema = z.enum([
  "user_submitted",
  "device_recording",
  "pasted_report",
  "synthetic_demo",
]);

export const attachmentInputSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  sourceType: evidenceSourceTypeSchema,
  mimeType: z.string().trim().min(3).max(128),
  sourceDescription: z.string().trim().min(1).max(200),
  timestamp: z.string().trim().max(64).nullable().optional(),
  provenance: evidenceProvenanceSchema.default("user_submitted"),
  textContent: z.string().max(MAX_TEXT_LENGTH).optional(),
  base64Data: z.string().max(MAX_BASE64_LENGTH).optional(),
});

export const analyzeRequestSchema = z
  .object({
    incidentId: z.string().trim().min(3).max(64).optional(),
    primaryText: z.string().max(MAX_TEXT_LENGTH).default(""),
    weatherContext: z.string().max(MAX_FIELD_TEXT_LENGTH).default(""),
    trafficContext: z.string().max(MAX_FIELD_TEXT_LENGTH).default(""),
    newsContext: z.string().max(MAX_FIELD_TEXT_LENGTH).default(""),
    medicalHistoryContext: z.string().max(MAX_FIELD_TEXT_LENGTH).default(""),
    locationHint: z.string().trim().max(240).default(""),
    jurisdiction: z.enum(["IN", "US", "GLOBAL"]).default("IN"),
    language: z.enum(["en", "hi"]).default("en"),
    includeCounterfactuals: z.boolean().default(true),
    isSyntheticDemo: z.boolean().default(false),
    attachments: z.array(attachmentInputSchema).max(MAX_ATTACHMENTS).default([]),
  })
  .refine(
    (data) =>
      data.primaryText.trim().length > 0 ||
      data.weatherContext.trim().length > 0 ||
      data.trafficContext.trim().length > 0 ||
      data.newsContext.trim().length > 0 ||
      data.medicalHistoryContext.trim().length > 0 ||
      data.attachments.length > 0,
    {
      message:
        "At least one evidence source (text, context report, or attachment) is required.",
    },
  );

export type AnalyzeRequestInput = z.infer<typeof analyzeRequestSchema>;

export const reassessRequestSchema = analyzeRequestSchema.extend({
  previousIncidentId: z.string().trim().min(3).max(64),
  previousSummary: z.string().trim().max(2000).default(""),
  completedActionIds: z.array(z.string().trim().min(1).max(64)).max(50).default([]),
  clarificationNotes: z.string().max(MAX_FIELD_TEXT_LENGTH).default(""),
});

export type ReassessRequestInput = z.infer<typeof reassessRequestSchema>;
