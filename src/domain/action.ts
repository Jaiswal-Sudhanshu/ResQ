export type ActionPriority =
  | "P0_IMMEDIATE"
  | "P1_URGENT"
  | "P2_FOLLOW_UP"
  | "AVOID";

export type AuthorizationRequirement =
  | "none_informational"
  | "user_confirmation"
  | "emergency_services_handoff";

export interface IncidentAction {
  actionId: string;
  priority: ActionPriority;
  description: string;
  rationale: string;
  supportingEvidenceIds: string[];
  preconditions: string[];
  safetyConsiderations: string[];
  authorizationRequirement: AuthorizationRequirement;
  requiresHumanAuthorization: boolean;
}

export interface EmergencyContactOption {
  contactId: string;
  label: string;
  number: string;
  jurisdiction: string;
  telUri: string;
  rationale: string;
  whenToUse: string;
  verifiedDefault: boolean;
}
