import JSZip from "jszip";
import { NovelProject } from "../types/studio";
import {
  buildAnimationPackageTxt,
  buildImagePromptsTxt,
  buildScriptMarkdown,
  buildStoryboardCsv,
  generateSrtFromTimeline,
} from "./studioLogic";
import { StudioWorkspaceState } from "./storage";

export function triggerFileDownload(filename: string, content: Blob | string, mime = "text/plain;charset=utf-8") {
  const blob =
    content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function slugifyFilename(name: string): string {
  return (
    name
      .trim()
      .replace(/[^\p{L}\p{N}_-]+/gu, "_")
      .replace(/^_+|_+$/g, "") || "novel_studio_project"
  );
}

export function buildEditingTimelinePackageJson(project: NovelProject) {
  return {
    exportFormat: "NOVEL_STUDIO_CAPCUT_RESOLVE_TIMELINE_V2",
    note: "External nonlinear video editor package (CapCut / DaVinci Resolve compatible). NOVEL STUDIO does not claim final video render until assembled in an NLE.",
    projectTitle: project.storyInput.projectTitle,
    aspectRatio: project.storyInput.format,
    actualAudioDurationSec: project.timelineData.finalAudioDurationSec,
    audioFile: project.voiceData.finalAudio?.filename || null,
    segments: project.timelineData.masterTimeline.map((seg) => ({
      ...seg,
      imageAsset: project.images.find((img) => img.imageId === seg.imageAssetId) || null,
      animationAsset: project.animations.find((a) => a.sceneId === seg.sceneId) || null,
    })),
    soundDesignPlan: project.timelineData.soundDesignPlan,
    confirmationPoints: project.timelineData.confirmationPoints,
  };
}

export function exportWorkspaceBackupJson(workspace: StudioWorkspaceState) {
  triggerFileDownload(
    `novel_studio_backup_${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(workspace, null, 2),
    "application/json;charset=utf-8"
  );
}

export async function downloadCompleteProductionZip(project: NovelProject) {
  const zip = new JSZip();
  const base = slugifyFilename(project.storyInput.projectTitle);

  zip.file(`${base}_project.json`, JSON.stringify(project, null, 2));
  zip.file(`${base}_script.md`, buildScriptMarkdown(project));
  zip.file(`${base}_storyboard.csv`, "\uFEFF" + buildStoryboardCsv(project.storyboard));
  zip.file(`${base}_image_prompts.txt`, buildImagePromptsTxt(project.storyboard));
  zip.file(
    `${base}_editing_timeline.json`,
    JSON.stringify(buildEditingTimelinePackageJson(project), null, 2)
  );
  zip.file(
    `${base}_subtitles.srt`,
    generateSrtFromTimeline(project.timelineData.masterTimeline)
  );
  zip.file(`${base}_instinct_animation.txt`, buildAnimationPackageTxt(project));

  // Include voiceover audio binary if stored inline in base64
  const audio = project.voiceData.finalAudio;
  if (audio?.audioBase64) {
    const clean = audio.audioBase64.includes(",")
      ? audio.audioBase64.split(",")[1]
      : audio.audioBase64;
    zip.file(audio.filename || `${base}_voiceover.wav`, clean, { base64: true });
  }

  // Include asset register summary
  const assetRegister = [
    `NOVEL STUDIO ASSET REGISTER — ${project.storyInput.projectTitle}`,
    `Visual Bible Version: v${project.promptSnapshot.visualBibleVersion}`,
    `Voice Preset: ${project.promptSnapshot.voicePreset.presetName} (v${project.promptSnapshot.voicePresetVersion})`,
    ``,
    `IMAGES (${project.images.length}):`,
    ...project.images.map(
      (img) =>
        `- ${img.imageId} | Scene ${img.sceneId} | ${img.status} | ${img.provider}/${img.model} | ${img.resultUrl}`
    ),
    ``,
    `ANIMATIONS (${project.animations.length}):`,
    ...project.animations.map(
      (a) =>
        `- ${a.animationId} | Scene ${a.sceneId} | ${a.status} | ${a.provider}/${a.model} | ${a.resultUrl}`
    ),
  ].join("\n");
  zip.file(`${base}_asset_register.txt`, assetRegister);

  const blob = await zip.generateAsync({ type: "blob" });
  triggerFileDownload(`${base}_production_package.zip`, blob, "application/zip");
}
