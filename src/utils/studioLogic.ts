import {
  CostLogEntry,
  InstructionKey,
  NovelProject,
  StoryboardScene,
  SystemInstructionDoc,
  TimelineSegment,
  VisualBible,
  VoicePreset,
} from "../types/studio";

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function estimateReadingDurationSec(text: string, wordsPerMin = 135): number {
  const words = countWords(text);
  if (words === 0) return 0;
  return Math.max(1, Math.round((words / wordsPerMin) * 60));
}

export function applyPromptUpdate(
  doc: SystemInstructionDoc,
  newContent: string,
  note = "تحديث يدوي للتعليمات"
): SystemInstructionDoc {
  const trimmed = newContent.trim();
  if (!trimmed || trimmed === doc.content) {
    return doc;
  }
  const nextVersion = doc.version + 1;
  const now = new Date().toISOString();
  return {
    ...doc,
    content: trimmed,
    version: nextVersion,
    lastModified: now,
    history: [
      ...doc.history,
      {
        version: nextVersion,
        content: trimmed,
        updatedAt: now,
        note,
      },
    ],
  };
}

export function restorePreviousVersion(doc: SystemInstructionDoc): SystemInstructionDoc {
  if (doc.history.length < 2) {
    return doc;
  }
  const previous = doc.history[doc.history.length - 2];
  const nextVersion = doc.version + 1;
  const now = new Date().toISOString();
  return {
    ...doc,
    content: previous.content,
    version: nextVersion,
    lastModified: now,
    history: [
      ...doc.history,
      {
        version: nextVersion,
        content: previous.content,
        updatedAt: now,
        note: `استعادة الإصدار v${previous.version}`,
      },
    ],
  };
}

export function restoreDefaultVersion(doc: SystemInstructionDoc): SystemInstructionDoc {
  if (doc.content === doc.defaultContent) {
    return doc;
  }
  const nextVersion = doc.version + 1;
  const now = new Date().toISOString();
  return {
    ...doc,
    content: doc.defaultContent,
    version: nextVersion,
    lastModified: now,
    history: [
      ...doc.history,
      {
        version: nextVersion,
        content: doc.defaultContent,
        updatedAt: now,
        note: "استعادة التعليمات الافتراضية",
      },
    ],
  };
}

export function createProjectSnapshot(
  visualBible: VisualBible,
  voicePreset: VoicePreset,
  instructions: Record<InstructionKey, SystemInstructionDoc>
) {
  return {
    capturedAt: new Date().toISOString(),
    visualBibleVersion: visualBible.version,
    visualBible: JSON.parse(JSON.stringify(visualBible)) as VisualBible,
    voicePresetVersion: voicePreset.version,
    voicePreset: JSON.parse(JSON.stringify(voicePreset)) as VoicePreset,
    instructionVersions: {
      globalRules: { version: instructions.globalRules.version, content: instructions.globalRules.content },
      scriptWriting: { version: instructions.scriptWriting.version, content: instructions.scriptWriting.content },
      storyboardPlanning: { version: instructions.storyboardPlanning.version, content: instructions.storyboardPlanning.content },
      imageGeneration: { version: instructions.imageGeneration.version, content: instructions.imageGeneration.content },
      voiceoverGeneration: { version: instructions.voiceoverGeneration.version, content: instructions.voiceoverGeneration.content },
      audioEditing: { version: instructions.audioEditing.version, content: instructions.audioEditing.content },
      instinctAnimation: { version: instructions.instinctAnimation.version, content: instructions.instinctAnimation.content },
      finalQualityControl: { version: instructions.finalQualityControl.version, content: instructions.finalQualityControl.content },
    },
  };
}

export function renumberScenes(scenes: StoryboardScene[]): StoryboardScene[] {
  return scenes.map((scene, index) => ({
    ...scene,
    sceneId: `SC-${String(index + 1).padStart(3, "0")}`,
  }));
}

export function reorderScenes(
  scenes: StoryboardScene[],
  fromIndex: number,
  toIndex: number
): StoryboardScene[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= scenes.length ||
    toIndex >= scenes.length ||
    fromIndex === toIndex
  ) {
    return scenes;
  }
  const copy = [...scenes];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return renumberScenes(copy);
}

export function duplicateScene(scenes: StoryboardScene[], index: number): StoryboardScene[] {
  if (index < 0 || index >= scenes.length) return scenes;
  const copy = [...scenes];
  const clone: StoryboardScene = {
    ...copy[index],
    status: "draft",
  };
  copy.splice(index + 1, 0, clone);
  return renumberScenes(copy);
}

export function deleteScene(scenes: StoryboardScene[], index: number): StoryboardScene[] {
  if (index < 0 || index >= scenes.length) return scenes;
  const copy = scenes.filter((_, i) => i !== index);
  return renumberScenes(copy);
}

/**
 * Updates a segment's duration in the timeline and cascades start/end times
 * seamlessly for all following segments so there are zero gaps or overlaps.
 */
export function recalculateTimelineFromDurationChange(
  segments: TimelineSegment[],
  segmentIndex: number,
  newDurationSec: number
): TimelineSegment[] {
  if (segmentIndex < 0 || segmentIndex >= segments.length) return segments;
  const safeDuration = Math.max(0.25, Number(newDurationSec.toFixed(3)));
  const updated = segments.map((seg) => ({ ...seg }));

  const target = updated[segmentIndex];
  target.durationSec = safeDuration;
  target.endTimeSec = Number((target.startTimeSec + safeDuration).toFixed(3));

  for (let i = segmentIndex + 1; i < updated.length; i++) {
    const prev = updated[i - 1];
    updated[i].startTimeSec = prev.endTimeSec;
    updated[i].endTimeSec = Number(
      (updated[i].startTimeSec + updated[i].durationSec).toFixed(3)
    );
  }
  return updated;
}

export function validateTimelineCoverage(
  segments: TimelineSegment[],
  actualAudioDurationSec: number
): { valid: boolean; totalDurationSec: number; gapWarnings: string[] } {
  if (segments.length === 0) {
    return {
      valid: false,
      totalDurationSec: 0,
      gapWarnings: ["التايم لاين فارغ."],
    };
  }
  const warnings: string[] = [];
  if (segments[0].startTimeSec > 0.05) {
    warnings.push(`التايم لاين يبدأ عند ${segments[0].startTimeSec.toFixed(3)}s بدلاً من 0.000s`);
  }
  for (let i = 1; i < segments.length; i++) {
    const diff = segments[i].startTimeSec - segments[i - 1].endTimeSec;
    if (Math.abs(diff) > 0.05) {
      warnings.push(
        `فجوة أو تداخل (${diff.toFixed(3)}s) بين ${segments[i - 1].sceneId} و ${segments[i].sceneId}`
      );
    }
  }
  const lastEnd = segments[segments.length - 1].endTimeSec;
  if (actualAudioDurationSec > 0 && Math.abs(lastEnd - actualAudioDurationSec) > 0.35) {
    warnings.push(
      `نهاية التايم لاين (${lastEnd.toFixed(2)}s) تختلف عن مدة الصوت الفعلية (${actualAudioDurationSec.toFixed(2)}s)`
    );
  }
  return {
    valid: warnings.length === 0,
    totalDurationSec: lastEnd,
    gapWarnings: warnings,
  };
}

export function formatTimecodeMs(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
}

export function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

export function generateSrtFromTimeline(segments: TimelineSegment[]): string {
  if (segments.length === 0) return "";
  return segments
    .map((seg, idx) => {
      const start = formatSrtTimestamp(seg.startTimeSec);
      const end = formatSrtTimestamp(seg.endTimeSec);
      const text = (seg.subtitleText || seg.narrationSegment || "").trim();
      return `${idx + 1}\n${start} --> ${end}\n${text}\n`;
    })
    .join("\n");
}

export function buildScriptMarkdown(project: NovelProject): string {
  const s = project.storyInput;
  const sc = project.scriptData;
  return [
    `# ${s.projectTitle}`,
    ``,
    `- **الرواية:** ${s.novelTitle || "—"}`,
    `- **المؤلف:** ${s.author || "—"}`,
    `- **الصيغة:** ${s.format}`,
    `- **المدة المستهدفة:** ${s.targetDuration}`,
    `- **حالة الاعتماد:** ${sc.status === "approved" ? "معتمد" : "مسودة"}`,
    `- **المدة التقديرية:** ${sc.estimatedDurationSec} ثانية`,
    `- **عدد الكلمات:** ${countWords(sc.script)} كلمة`,
    ``,
    `## الخطاف المختار (Selected Hook)`,
    `> ${sc.selectedHook || "—"}`,
    ``,
    `**سبب الاختيار:** ${sc.hookSelectionReason || "—"}`,
    ``,
    `## السكربت النهائي (Egyptian Arabic Narration)`,
    sc.script || "—",
    ``,
    `## ملاحظات الأداء الصوتي`,
    sc.narrationNotes || "—",
    ``,
    `## التوجيه العاطفي`,
    sc.emotionalDelivery || "—",
    ``,
    `## تقييم حرق الأحداث (Spoiler Assessment)`,
    sc.spoilerAssessment || "—",
  ].join("\n");
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  if (str.includes('"') || str.includes(",") || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildStoryboardCsv(scenes: StoryboardScene[]): string {
  const headers = [
    "Scene ID",
    "Status",
    "Production Method",
    "Duration (s)",
    "Narration Segment",
    "Visual Description",
    "Character Identity",
    "Character Position",
    "Environment",
    "Composition",
    "Camera Angle",
    "Lighting",
    "Color Palette",
    "Image Prompt",
    "References",
    "Intended Movement",
    "Animation Requirements",
    "Sound Effects",
    "Subtitle Text",
  ];
  const rows = scenes.map((sc) =>
    [
      sc.sceneId,
      sc.status,
      sc.productionMethod,
      sc.estimatedDurationSec,
      sc.narrationSegment,
      sc.visualDescription,
      sc.characterIdentity,
      sc.characterPosition,
      sc.environment,
      sc.composition,
      sc.cameraAngle,
      sc.lighting,
      sc.colorPalette,
      sc.imagePrompt,
      sc.referenceAssetsRequired,
      sc.intendedMovement,
      sc.animationRequirements,
      sc.soundEffects,
      sc.subtitleText,
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}

export function buildImagePromptsTxt(scenes: StoryboardScene[]): string {
  return scenes
    .map(
      (sc) =>
        `=== ${sc.sceneId} [${sc.productionMethod}] (${sc.estimatedDurationSec}s) ===\nReferences: ${sc.referenceAssetsRequired || "None"}\nPrompt:\n${sc.imagePrompt}\n`
    )
    .join("\n----------------------------------------\n\n");
}

export function buildAnimationPackageTxt(project: NovelProject): string {
  const lines: string[] = [
    `NOVEL STUDIO — INSTINCT ANIMATION & EDITING PACKAGE`,
    `Project: ${project.storyInput.projectTitle}`,
    `Visual Identity: ${project.promptSnapshot.visualBible.identityName}`,
    ``,
    `--- AI ANIMATION SCENES ---`,
  ];

  const aiScenes = project.storyboard.filter((s) => s.productionMethod === "AI ANIMATION");
  aiScenes.forEach((sc) => {
    const timelinePrompt = project.timelineData.animationPrompts.find(
      (p) => p.sceneId === sc.sceneId
    );
    const animAsset = project.animations.find((a) => a.sceneId === sc.sceneId);
    lines.push(
      ``,
      `[${sc.sceneId}] Duration: ${timelinePrompt?.durationSec ?? sc.estimatedDurationSec}s`,
      `Animation Prompt: ${timelinePrompt?.prompt || sc.animationRequirements || sc.intendedMovement}`,
      `Camera: ${sc.cameraAngle} | Movement: ${sc.intendedMovement}`,
      `Generated Clip URL: ${animAsset?.resultUrl || "Not generated yet"}`
    );
  });

  return lines.join("\n");
}

export function calculateTotalCost(entries: CostLogEntry[]): number {
  return Number(
    entries.reduce((sum, item) => sum + (Number(item.estimatedCredits) || 0), 0).toFixed(4)
  );
}

export function calculateMotionEconomy(scenes: StoryboardScene[]): {
  totalScenes: number;
  aiAnimationCount: number;
  staticOrEditorialCount: number;
  aiAnimationPercent: number;
  withinBudget: boolean;
} {
  const totalScenes = scenes.length;
  if (totalScenes === 0) {
    return {
      totalScenes: 0,
      aiAnimationCount: 0,
      staticOrEditorialCount: 0,
      aiAnimationPercent: 0,
      withinBudget: true,
    };
  }
  const aiAnimationCount = scenes.filter((s) => s.productionMethod === "AI ANIMATION").length;
  const staticOrEditorialCount = totalScenes - aiAnimationCount;
  const aiAnimationPercent = Math.round((aiAnimationCount / totalScenes) * 100);
  return {
    totalScenes,
    aiAnimationCount,
    staticOrEditorialCount,
    aiAnimationPercent,
    withinBudget: aiAnimationPercent <= 30,
  };
}

