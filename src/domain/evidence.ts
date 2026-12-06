export type EvidenceSourceType =
  | "text"
  | "image"
  | "audio"
  | "pdf"
  | "weather"
  | "traffic"
  | "news"
  | "medical_history";

export type EvidenceValidationStatus =
  | "accepted"
  | "rejected"
  | "unverified"
  | "stale";

export type EvidenceProvenance =
  | "user_submitted"
  | "device_recording"
  | "pasted_report"
  | "synthetic_demo";

export interface RawEvidenceItem {
  id?: string;
  sourceType: EvidenceSourceType;
  mimeType: string;
  sourceDescription: string;
  timestamp?: string | null;
  provenance: EvidenceProvenance;
  textContent?: string;
  base64Data?: string;
  byteSize?: number;
}

export interface EvidenceRecord {
  evidenceId: string;
  sourceType: EvidenceSourceType;
  mimeType: string;
  sourceDescription: string;
  timestamp: string | null;
  contentReference: string;
  provenance: EvidenceProvenance;
  validationStatus: EvidenceValidationStatus;
  byteSize: number;
  sha256: string;
  warnings: string[];
}
