export type Role = "visitor" | "donor" | "volunteer" | "ngo" | "admin";

export type PlaceType =
  | "shelter"
  | "ngo"
  | "collection_point"
  | "hospital"
  | "community_center";

export interface Place {
  id: string;
  type: PlaceType;
  name: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  verified: boolean;
  contactPhone?: string;
  hours: string;
  open24h?: boolean;
  openHour?: number;
  closeHour?: number;
  description?: string;
  bedsTotal?: number;
  bedsAvailable?: number;
  transportAvailable?: boolean;
  hasBonfireOrWarmSpace?: boolean;
}

export type ItemCategory = "blanket" | "jacket" | "sweater" | "socks" | "shawl";
export type AgeGroup = "adult" | "kids" | "any";

export interface StockItem {
  id: string;
  placeId: string;
  category: ItemCategory;
  ageGroup: AgeGroup;
  quantity: number;
}

export type Priority = "urgent" | "high" | "normal";

export interface Need {
  id: string;
  placeId: string;
  category: ItemCategory;
  ageGroup: AgeGroup;
  quantityNeeded: number;
  quantityFulfilled: number;
  priority: Priority;
  createdAt: string;
  note?: string;
}

export type BundleStatus =
  | "available"
  | "claimed"
  | "picked_up"
  | "delivered"
  | "expired";

export interface BundleItem {
  category: ItemCategory;
  ageGroup: AgeGroup;
  quantity: number;
}

export interface Bundle {
  id: string;
  donorName: string;
  pickupPlaceId: string;
  items: BundleItem[];
  condition?: "new" | "good" | "used";
  note?: string;
  status: BundleStatus;
  claimedBy?: string;
  claimedAt?: string;
  claimExpiresAt?: string;
  targetNeedId?: string;
  handoverCode?: string;
  deliveredProofNote?: string;
  version: number;
}

export type ReportStatus = "open" | "accepted" | "help_on_the_way" | "resolved";

export interface Report {
  id: string;
  lat: number;
  lng: number;
  approxArea: string;
  peopleCount: number;
  hasChildOrElderly: boolean;
  needsMedicalHelp: boolean;
  needs: ItemCategory[];
  note?: string;
  reportedBy: string;
  createdAt: string;
  status: ReportStatus;
  acceptedBy?: string;
  resolutionNote?: string;
  version: number;
  aiVerified?: boolean;
  aiFlaggedHelpNeededArea?: boolean;
  aiReason?: string;
  aiConfidence?: number;
  photoDataUrl?: string;
  photoDataUrls?: string[];
  locationDetectionSource?: string;
}

export interface AiSpotVerificationResult {
  locationGenuine: boolean;
  imageGenuine: boolean;
  imageProvided: boolean;
  imageCount: number;
  personVisible: boolean;
  genuineStreetNeed: boolean;
  isStagedOrRichHome: boolean;
  multiPhotoConsistent: boolean;
  markAsHelpNeededArea: boolean;
  confidence: number;
  reason: string;
  suggestedAreaName: string;
  detectedLat?: number;
  detectedLng?: number;
  locationDetectionSource?: string;
  engineUsed?: string;
}

export type AlertLevel = "watch" | "warning" | "severe";

export interface ColdAlert {
  id: string;
  area: string;
  level: AlertLevel;
  minTempC: number;
  fog: boolean;
  validFrom: string;
  validTo: string;
  advice: string;
  audience: "general" | "farmers" | "ngo";
}

export interface AppNotification {
  id: string;
  message: string;
  createdAt: string;
  read: boolean;
  type:
    | "claim"
    | "need_change"
    | "verification"
    | "report"
    | "cold_alert"
    | "info";
}

export interface DemoUser {
  id: string;
  name: string;
  role: Role;
  placeId?: string;
  cognitoGroup: string;
}

export interface ClaimExecutionTrace {
  requestId: string;
  volunteerId: string;
  volunteerName: string;
  bundleId: string;
  ok: boolean;
  statusCode: number;
  dynamoConditionResult: "SUCCEEDED" | "ConditionalCheckFailedException";
  cedarDecision: "ALLOW" | "DENY";
  latencyMs: number;
  timestamp: string;
  reason?: string;
}

export interface ClaimResult {
  ok: boolean;
  reason?: string;
  bundle?: Bundle;
  suggestion?: Bundle;
  trace?: ClaimExecutionTrace;
}

export interface AcceptReportResult {
  ok: boolean;
  reason?: string;
  report?: Report;
  suggestedShelter?: Place;
  suggestedBundle?: Bundle;
}

export interface CedarCheckResult {
  decision: "ALLOW" | "DENY";
  policyId: string;
  principal: string;
  action: string;
  resource: string;
  reason: string;
}

export interface SageMakerColdRisk {
  area: string;
  minTempC: number;
  hypothermiaRiskIndex: number;
  riskTier: "MODERATE" | "HIGH" | "CRITICAL";
  recommendedBlanketsPer100: number;
  modelEndpoint: string;
}

export interface StrandsTriageOutput {
  agentName: string;
  urgencyScore: number;
  recommendedAction: string;
  matchedShelterName?: string;
  matchedBundleId?: string;
  steps: string[];
}

export interface LiveWeatherSnapshot {
  city: string;
  temperatureC: number;
  feelsLikeC: number;
  windKmh: number;
  visibilityKm: number;
  fogLikely: boolean;
  dailyMinC: number[];
  dailyMaxC?: number[];
  source: "open-meteo-live" | "imd-winter-fallback";
  updatedAt: string;
}

export interface StrandsVoiceReportParse {
  agentName: string;
  peopleCount: number;
  hasChildOrElderly: boolean;
  needsMedicalHelp: boolean;
  needs: ItemCategory[];
  detectedAreaHint?: string;
  confidence: number;
}

export interface AuthStatusInfo {
  passcodeConfigured: boolean;
  envPasscodeActive: boolean;
  privilegedRolesProtected: boolean;
}

export interface AuthSessionResponse {
  ok: boolean;
  token?: string;
  role: Role;
  userId: string;
  displayName: string;
  reason?: string;
  authStatus: AuthStatusInfo;
}
