import test from "node:test";
import assert from "node:assert/strict";
import {
  applyPromptUpdate,
  buildImagePromptsTxt,
  buildScriptMarkdown,
  buildStoryboardCsv,
  calculateMotionEconomy,
  calculateTotalCost,
  countWords,
  createProjectSnapshot,
  deleteScene,
  duplicateScene,
  formatSrtTimestamp,
  formatTimecodeMs,
  generateSrtFromTimeline,
  recalculateTimelineFromDurationChange,
  reorderScenes,
  restoreDefaultVersion,
  restorePreviousVersion,
  validateTimelineCoverage,
} from "./studioLogic";
import {
  createDefaultSystemInstructions,
  createDefaultVisualBible,
  createDefaultVoicePreset,
  createSampleProject,
} from "../data/defaults";
import { TimelineSegment } from "../types/studio";

test("word counting and prompt versioning lifecycle", () => {
  assert.equal(countWords("  أهلاً بك في استوديو الرواية  "), 5);
  assert.equal(countWords("   "), 0);

  const instructions = createDefaultSystemInstructions();
  assert.ok(instructions.globalRules.content.includes("Painterly 2.5D"));
  const doc1 = instructions.scriptWriting;
  assert.equal(doc1.version, 1);

  const doc2 = applyPromptUpdate(doc1, "Updated prompt v2", "تعديل تجريبي");
  assert.equal(doc2.version, 2);
  assert.equal(doc2.content, "Updated prompt v2");
  assert.equal(doc2.history.length, 2);

  const doc3 = restorePreviousVersion(doc2);
  assert.equal(doc3.version, 3);
  assert.equal(doc3.content, doc1.defaultContent);

  const doc4 = applyPromptUpdate(doc3, "Custom prompt v4");
  const doc5 = restoreDefaultVersion(doc4);
  assert.equal(doc5.version, 5);
  assert.equal(doc5.content, doc1.defaultContent);

  const vb = createDefaultVisualBible();
  const vp = createDefaultVoicePreset();
  const snap = createProjectSnapshot(vb, vp, instructions);
  assert.equal(snap.instructionVersions.globalRules.version, 1);
});

test("storyboard reorder, duplicate, delete maintain sequential Scene IDs", () => {
  const vb = createDefaultVisualBible();
  const vp = createDefaultVoicePreset();
  const inst = createDefaultSystemInstructions();
  const project = createSampleProject(vb, vp, inst);

  assert.equal(project.storyboard.length, 3);
  const reordered = reorderScenes(project.storyboard, 0, 2);
  assert.equal(reordered[0].sceneId, "SC-001");
  assert.equal(reordered[2].sceneId, "SC-003");
  assert.equal(reordered[2].productionMethod, "AI ANIMATION");

  const duplicated = duplicateScene(reordered, 0);
  assert.equal(duplicated.length, 4);
  assert.equal(duplicated[1].sceneId, "SC-002");
  assert.equal(duplicated[1].status, "draft");

  const deleted = deleteScene(duplicated, 1);
  assert.equal(deleted.length, 3);
  assert.equal(deleted[2].sceneId, "SC-003");
});

test("motion economy enforces <=30% AI ANIMATION threshold", () => {
  const vb = createDefaultVisualBible();
  const vp = createDefaultVoicePreset();
  const inst = createDefaultSystemInstructions();
  const project = createSampleProject(vb, vp, inst);

  // Sample project has 1 AI ANIMATION out of 3 = 33% (slightly over 30%)
  const sampleEcon = calculateMotionEconomy(project.storyboard);
  assert.equal(sampleEcon.aiAnimationCount, 1);
  assert.equal(sampleEcon.totalScenes, 3);
  assert.equal(sampleEcon.withinBudget, false);

  // With 4 scenes and 1 AI ANIMATION = 25% (within 30% budget)
  const fourScenes = duplicateScene(project.storyboard, 1);
  const fourEcon = calculateMotionEconomy(fourScenes);
  assert.equal(fourEcon.aiAnimationPercent, 25);
  assert.equal(fourEcon.withinBudget, true);
});

test("timeline cascade recalculation and SRT generation have zero gaps", () => {
  const segments: TimelineSegment[] = [
    {
      segmentId: "SEG-1",
      startTimeSec: 0,
      endTimeSec: 3.25,
      durationSec: 3.25,
      sceneId: "SC-001",
      narrationSegment: "السطر الأول",
      imageAssetId: "IMG-001",
      isAnimated: true,
      animationClassification: "AI ANIMATION",
      cameraMovement: "Push-in 5%",
      subjectMovement: "Subtle turn",
      environmentalMovement: "Lantern glow",
      animationIntensity: "Low",
      subtitleText: "السطر الأول",
      backgroundMusicBehavior: "Soft pad",
      soundEffects: "Ambience",
      transitionType: "Hard cut",
      editingNotes: "",
    },
    {
      segmentId: "SEG-2",
      startTimeSec: 3.25,
      endTimeSec: 7.8,
      durationSec: 4.55,
      sceneId: "SC-002",
      narrationSegment: "السطر الثاني",
      imageAssetId: "IMG-002",
      isAnimated: false,
      animationClassification: "EDITORIAL MOTION",
      cameraMovement: "Hold",
      subjectMovement: "None",
      environmentalMovement: "None",
      animationIntensity: "Static",
      subtitleText: "السطر الثاني",
      backgroundMusicBehavior: "Hold",
      soundEffects: "Low hit",
      transitionType: "Cut on beat",
      editingNotes: "",
    },
  ];

  const recalculated = recalculateTimelineFromDurationChange(segments, 0, 5.0);
  assert.equal(recalculated[0].startTimeSec, 0);
  assert.equal(recalculated[0].endTimeSec, 5.0);
  assert.equal(recalculated[1].startTimeSec, 5.0);
  assert.equal(recalculated[1].endTimeSec, 9.55);

  const validation = validateTimelineCoverage(recalculated, 9.55);
  assert.equal(validation.valid, true);
  assert.equal(validation.gapWarnings.length, 0);

  assert.equal(formatTimecodeMs(3.25), "00:03.250");
  assert.equal(formatSrtTimestamp(65.5), "00:01:05,500");

  const srt = generateSrtFromTimeline(recalculated);
  assert.ok(srt.includes("00:00:00,000 --> 00:00:05,000"));
  assert.ok(srt.includes("السطر الثاني"));
});

test("export builders and cost calculation produce complete output", () => {
  const vb = createDefaultVisualBible();
  const vp = createDefaultVoicePreset();
  const inst = createDefaultSystemInstructions();
  const project = createSampleProject(vb, vp, inst);

  const md = buildScriptMarkdown(project);
  assert.ok(md.includes(project.storyInput.projectTitle));
  assert.ok(md.includes("Selected Hook"));

  const csv = buildStoryboardCsv(project.storyboard);
  assert.ok(csv.includes("SC-001"));
  assert.ok(csv.includes("AI ANIMATION"));

  const promptsTxt = buildImagePromptsTxt(project.storyboard);
  assert.ok(promptsTxt.includes("SC-003"));

  const total = calculateTotalCost([
    { id: "1", timestamp: "", stage: "images", provider: "hf-flux", model: "m1", description: "a", estimatedCredits: 0 },
    { id: "2", timestamp: "", stage: "video", provider: "hf-ltx", model: "m2", description: "b", estimatedCredits: 0 },
  ]);
  assert.equal(total, 0);
});
