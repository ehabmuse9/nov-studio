export type StageId =
  | "story"
  | "script"
  | "storyboard"
  | "images"
  | "voice"
  | "timeline"
  | "animation"
  | "export"
  | "bible";

export type InstructionKey =
  | "globalRules"
  | "scriptWriting"
  | "storyboardPlanning"
  | "imageGeneration"
  | "voiceoverGeneration"
  | "audioEditing"
  | "instinctAnimation"
  | "finalQualityControl";

export interface SystemInstructionVersion {
  version: number;
  content: string;
  updatedAt: string;
  note?: string;
}

export interface SystemInstructionDoc {
  key: InstructionKey;
  title: string;
  titleAr: string;
  purpose: string;
  active: boolean;
  version: number;
  lastModified: string;
  content: string;
  defaultContent: string;
  history: SystemInstructionVersion[];
}

export interface VisualReferenceAsset {
  id: string;
  label: string;
  category: "style" | "character" | "environment";
  url: string;
  notes: string;
}

export interface VisualBible {
  version: number;
  lastModified: string;
  identityName: string;
  artStyle: string;
  colorPalette: string;
  lightingRules: string;
  characterConsistency: string;
  environmentConsistency: string;
  cameraLanguage: string;
  compositionRules: string;
  animationPhilosophy: string;
  typographyRules: string;
  storytellingPersonality: string;
  references: VisualReferenceAsset[];
}

export type VoiceProviderType = "gemini" | "elevenlabs" | "instinct";

export interface VoicePreset {
  version: number;
  lastModified: string;
  presetName: string;
  voiceDirection: string;
  accent: string;
  provider: VoiceProviderType;
  voiceName: string;
  voiceId: string;
  voiceIdVerified: boolean;
  modelId: string;
  pitchSemitones: number;
  speakingSpeed: number;
  eqFrequencyHz: number;
  eqGainDb: number;
  stability: number;
  similarityBoost: number;
  style: number;
  useSpeakerBoost: boolean;
  supportedAudioTags: string[];
  notes: string;
}

export interface StoryInput {
  projectTitle: string;
  novelTitle: string;
  author: string;
  format: string;
  targetDuration: string;
  targetAudience: string;
  storySummary: string;
  mainConcept: string;
  importantCharacters: string;
  worldRules: string;
  mainConflict: string;
  importantLocations: string;
  confirmedFacts: string;
  spoilerRestrictions: string;
  researchNotes: string;
  attachmentName?: string;
  attachmentText?: string;
}

export interface HookAlternative {
  id: string;
  hookText: string;
  angle: string;
  isRecommended: boolean;
  reason: string;
}

export interface ScriptDivision {
  divisionId: string;
  label: string;
  narrationText: string;
  estimatedDurationSec: number;
  emotionalTone: string;
}

export interface ScriptRevision {
  id: string;
  createdAt: string;
  label: string;
  script: string;
  selectedHook: string;
  model?: string;
}

export interface ScriptStageData {
  status: "draft" | "approved";
  approvedAt?: string;
  modelUsed?: string;
  hookAlternatives: HookAlternative[];
  selectedHook: string;
  hookSelectionReason: string;
  script: string;
  narrationNotes: string;
  emotionalDelivery: string;
  estimatedDurationSec: number;
  sceneDivisions: ScriptDivision[];
  factualClaimsToVerify: string[];
  spoilerAssessment: string;
  revisions: ScriptRevision[];
}

export type ProductionMethod =
  | "STATIC"
  | "EDITORIAL MOTION"
  | "AI ANIMATION"
  | "AUDIO-DRIVEN";

export interface StoryboardScene {
  sceneId: string;
  narrationSegment: string;
  estimatedDurationSec: number;
  narrativePurpose: string;
  visualDescription: string;
  characterIdentity: string;
  characterPosition: string;
  environment: string;
  composition: string;
  cameraAngle: string;
  lighting: string;
  colorPalette: string;
  imagePrompt: string;
  referenceAssetsRequired: string;
  intendedMovement: string;
  animationRequirements: string;
  soundEffects: string;
  subtitleText: string;
  productionMethod: ProductionMethod;
  status: "draft" | "approved";
}

export type ImageProviderType =
  | "hf-flux"
  | "hf-sd35"
  | "aihorde"
  | "instinct"
  | "manual";

export interface ImageQcReport {
  checkedAt: string;
  model: string;
  approvalStatus: "DRAFT" | "NEEDS REVISION" | "APPROVED";
  scores: {
    overallQualityScore: number;
    styleConsistencyScore: number;
    characterConsistencyScore: number;
    sceneAccuracyScore: number;
  };
  checklistFlags: {
    subtitleSafeAreaOk: boolean;
    animationReadyOk: boolean;
    artifactFree: boolean;
  };
  detectedDefects: Array<{
    area: string;
    severity: "MINOR" | "MAJOR" | "CRITICAL" | string;
    description: string;
  }>;
  specificCorrectionInstructions: string[];
  revisedImagePromptEn: string | null;
}

export interface ImageAsset {
  imageId: string;
  sceneId: string;
  provider: ImageProviderType;
  model: string;
  originalPrompt: string;
  referenceImages: string[];
  settings: Record<string, unknown>;
  costCredits: number;
  version: number;
  resultUrl: string;
  status: "draft" | "approved";
  generationJobId?: string;
  generationStatus?: "pending" | "success" | "failed";
  qcReport?: ImageQcReport;
  createdAt: string;
}

export interface VoiceAudition {
  id: string;
  label: string;
  sampleText: string;
  provider: VoiceProviderType;
  model: string;
  voiceId: string;
  rawBase64?: string;
  rawMimeType?: string;
  processedWavUrl?: string;
  durationSec: number;
  eqGainDb: number;
  pitchSemitones: number;
  speed: number;
  createdAt: string;
  approved: boolean;
}

export interface VoiceDirectionSegment {
  segmentId: string;
  exactScriptTextAr: string;
  emotionalState: string;
  emotionalIntensity: number;
  vocalDelivery: string;
  speakingPace: string;
  pitchIntention: string;
  emphasisWordsAr: string[];
  providerPayloadText: string;
  providerStyleField: string;
}

export interface VoiceDirectionPackage {
  generatedAt: string;
  model: string;
  selectedProvider: string;
  configuredVoiceId: string;
  segments: VoiceDirectionSegment[];
  styleInstructions: string;
  inlineTagsUsed: string[];
  pronunciationNotes: Array<{ word: string; guidance: string }>;
  confidenceWarnings: string[];
}

export interface VoiceStageData {
  status: "draft" | "approved";
  directionPackage?: VoiceDirectionPackage;
  auditions: VoiceAudition[];
  approvedAuditionId?: string;
  finalAudio?: {
    filename: string;
    durationSec: number;
    provider: VoiceProviderType | "manual";
    model: string;
    voiceId: string;
    mimeType: string;
    audioUrl?: string;
    audioBase64?: string;
    eqGainDb: number;
    pitchSemitones: number;
    speed: number;
    costCredits: number;
    createdAt: string;
    approvedAt?: string;
  };
}

export interface TimelineSegment {
  segmentId: string;
  startTimeSec: number;
  endTimeSec: number;
  durationSec: number;
  sceneId: string;
  narrationSegment: string;
  imageAssetId: string;
  isAnimated: boolean;
  animationClassification: string;
  cameraMovement: string;
  subjectMovement: string;
  environmentalMovement: string;
  animationIntensity: string;
  subtitleText: string;
  backgroundMusicBehavior: string;
  soundEffects: string;
  transitionType: string;
  editingNotes: string;
}

export interface TimelineStageData {
  status: "draft" | "approved";
  approvedAt?: string;
  finalAudioDurationSec: number;
  finalVideoDurationSec: number;
  timingPrecision?: "EXACT" | "APPROXIMATE";
  confidenceLevel?: number;
  alignmentMethodNote: string;
  masterTimeline: TimelineSegment[];
  soundDesignPlan: string;
  capcutReadyInstructions?: string[];
  audioEventMarkers?: Array<{ timeSec: number; type: string; note: string }>;
  animationPrompts: Array<{
    sceneId: string;
    prompt: string;
    durationSec: number;
  }>;
  confirmationPoints: string[];
}

export type AnimationProviderType =
  | "hf-ltx"
  | "studio-25d"
  | "instinct"
  | "manual";

export interface AnimationClipPackage {
  generatedAt: string;
  executionStatus: string;
  exactAnimationPromptEn: string;
  cameraMovement: string;
  subjectMovement: string;
  environmentalMovement: string;
  beginningState: string;
  endingState: string;
  elementsThatMustRemainStatic: string[];
  elementsThatMustMove: string[];
  negativeInstructions: string;
}

export interface AnimationAsset {
  animationId: string;
  sceneId: string;
  provider: AnimationProviderType;
  model: string;
  animationPrompt: string;
  sourceImageUrl: string;
  durationSec: number;
  settings: Record<string, unknown>;
  costCredits: number;
  resultUrl: string;
  generationJobId?: string;
  generationStatus: "idle" | "pending" | "success" | "failed";
  clipPackage?: AnimationClipPackage;
  status: "draft" | "approved";
  createdAt: string;
}

export interface QualityControlReport {
  checkedAt: string;
  model: string;
  overallReadiness: string;
  summary: string;
  checks: Array<{
    area: string;
    status: string;
    finding: string;
    recommendation: string;
  }>;
  publishingChecklist: string[];
}

export interface CostLogEntry {
  id: string;
  timestamp: string;
  stage: string;
  provider: string;
  model: string;
  description: string;
  estimatedCredits: number;
}

export interface ProjectPromptSnapshot {
  capturedAt: string;
  visualBibleVersion: number;
  visualBible: VisualBible;
  voicePresetVersion: number;
  voicePreset: VoicePreset;
  instructionVersions: Record<InstructionKey, { version: number; content: string }>;
}

export interface NovelProject {
  id: string;
  createdAt: string;
  updatedAt: string;
  characterReferencesText: string;
  environmentReferencesText: string;
  storyInput: StoryInput;
  scriptData: ScriptStageData;
  storyboard: StoryboardScene[];
  images: ImageAsset[];
  voiceData: VoiceStageData;
  timelineData: TimelineStageData;
  animations: AnimationAsset[];
  qcReport?: QualityControlReport;
  publishingNotes: string;
  costLog: CostLogEntry[];
  promptSnapshot: ProjectPromptSnapshot;
}

export interface ProviderCapabilities {
  geminiConfigured: boolean;
  instinctConfigured: boolean;
  elevenlabsConfigured: boolean;
  freeMediaReady?: boolean;
  environment?: string;
}

export interface InstinctDiscovery {
  configured: boolean;
  error?: string;
  balance?: unknown;
  imageTools: Array<{ name: string; description?: string; inputSchema?: Record<string, unknown> }>;
  videoTools: Array<{ name: string; description?: string; inputSchema?: Record<string, unknown> }>;
  speechTools: Array<{ name: string; description?: string; inputSchema?: Record<string, unknown> }>;
  musicTools: Array<{ name: string; description?: string; inputSchema?: Record<string, unknown> }>;
  ttsSupported: boolean;
}

export interface ElevenLabsMeta {
  configured: boolean;
  error?: string;
  voices: Array<{ voiceId: string; name: string; category: string; labels: Record<string, string> }>;
  sadaltagerVerified: boolean;
  sadaltagerVoiceId: string | null;
  models: Array<{
    modelId: string;
    name: string;
    supportsAudioTags: boolean;
    supportsStyle: boolean;
  }>;
}
