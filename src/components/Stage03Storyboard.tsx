import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Image as ImageIcon,
  Layers,
  Plus,
  RefreshCw,
  Trash2,
  Wand2,
} from "lucide-react";
import {
  NovelProject,
  ProductionMethod,
  StoryboardScene,
  SystemInstructionDoc,
  VisualBible,
} from "../types/studio";
import {
  calculateMotionEconomy,
  deleteScene,
  duplicateScene,
  reorderScenes,
} from "../utils/studioLogic";

interface Stage03StoryboardProps {
  project: NovelProject;
  globalRulesInstruction: SystemInstructionDoc;
  globalStoryboardInstruction: SystemInstructionDoc;
  globalVisualBible: VisualBible;
  onUpdateProject: (updater: (prev: NovelProject) => NovelProject) => void;
  onGoToImageStage: () => void;
}

const PRODUCTION_METHODS: ProductionMethod[] = [
  "STATIC",
  "EDITORIAL MOTION",
  "AI ANIMATION",
  "AUDIO-DRIVEN",
];

export const Stage03Storyboard: React.FC<Stage03StoryboardProps> = ({
  project,
  globalRulesInstruction,
  globalStoryboardInstruction,
  globalVisualBible,
  onUpdateProject,
  onGoToImageStage,
}) => {
  const isScriptApproved = project.scriptData.status === "approved";
  const scenes = project.storyboard;
  const [loading, setLoading] = useState(false);
  const [busySceneId, setBusySceneId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const toggleExpand = (sceneId: string) => {
    setExpandedMap((prev) => ({ ...prev, [sceneId]: !prev[sceneId] }));
  };

  const handleGenerateStoryboard = async () => {
    if (!isScriptApproved) {
      setError("يجب اعتماد السكربت في المرحلة 02 قبل توليد الستوري بورد.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const resp = await fetch("/api/gemini/storyboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          approvedScript: project.scriptData.script,
          visualBible: globalVisualBible,
          characterRefs: project.characterReferencesText,
          environmentRefs: project.environmentReferencesText,
          globalRules: globalRulesInstruction.active
            ? globalRulesInstruction.content
            : "",
          systemInstruction: globalStoryboardInstruction.active
            ? globalStoryboardInstruction.content
            : project.promptSnapshot.instructionVersions.storyboardPlanning.content,
          outputFormat: project.storyInput.format,
          targetDuration: project.storyInput.targetDuration,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || "تعذر توليد الستوري بورد عبر Gemini.");
        return;
      }

      const rawScenes = Array.isArray(data.result?.scenes) ? data.result.scenes : [];
      const normalized: StoryboardScene[] = rawScenes.map((s: Record<string, unknown>, idx: number) => ({
        sceneId: String(s.sceneId || `SC-${String(idx + 1).padStart(3, "0")}`),
        narrationSegment: String(s.narrationSegment || ""),
        estimatedDurationSec: Number(s.estimatedDurationSec) || 5,
        narrativePurpose: String(s.narrativePurpose || ""),
        visualDescription: String(s.visualDescription || ""),
        characterIdentity: String(s.characterIdentity || ""),
        characterPosition: String(s.characterPosition || ""),
        environment: String(s.environment || ""),
        composition: String(s.composition || ""),
        cameraAngle: String(s.cameraAngle || ""),
        lighting: String(s.lighting || ""),
        colorPalette: String(s.colorPalette || ""),
        imagePrompt: String(s.imagePrompt || ""),
        referenceAssetsRequired: String(s.referenceAssetsRequired || ""),
        intendedMovement: String(s.intendedMovement || ""),
        animationRequirements: String(s.animationRequirements || ""),
        soundEffects: String(s.soundEffects || ""),
        subtitleText: String(s.subtitleText || ""),
        productionMethod: PRODUCTION_METHODS.includes(s.productionMethod as ProductionMethod)
          ? (s.productionMethod as ProductionMethod)
          : "EDITORIAL MOTION",
        status: "draft",
      }));

      const now = new Date().toISOString();
      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: now,
        promptSnapshot: {
          ...prev.promptSnapshot,
          capturedAt: now,
          visualBibleVersion: globalVisualBible.version,
          visualBible: JSON.parse(JSON.stringify(globalVisualBible)),
          instructionVersions: {
            ...prev.promptSnapshot.instructionVersions,
            storyboardPlanning: {
              version: globalStoryboardInstruction.version,
              content: globalStoryboardInstruction.content,
            },
          },
        },
        storyboard: normalized,
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ أثناء الاتصال بالخادم.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateOrImproveScene = async (
    scene: StoryboardScene,
    improvementInstruction?: string
  ) => {
    setBusySceneId(scene.sceneId);
    setError("");
    try {
      const resp = await fetch("/api/gemini/storyboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          approvedScript: project.scriptData.script,
          visualBible: globalVisualBible,
          characterRefs: project.characterReferencesText,
          environmentRefs: project.environmentReferencesText,
          globalRules: globalRulesInstruction.active
            ? globalRulesInstruction.content
            : "",
          systemInstruction: globalStoryboardInstruction.content,
          outputFormat: project.storyInput.format,
          targetDuration: project.storyInput.targetDuration,
          singleSceneContext: scene,
          improvementInstruction,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || "تعذر تحديث المشهد.");
        return;
      }
      const s = data.result ?? {};
      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        storyboard: prev.storyboard.map((item) =>
          item.sceneId === scene.sceneId
            ? {
                ...item,
                narrationSegment: String(s.narrationSegment || item.narrationSegment),
                estimatedDurationSec: Number(s.estimatedDurationSec) || item.estimatedDurationSec,
                narrativePurpose: String(s.narrativePurpose || item.narrativePurpose),
                visualDescription: String(s.visualDescription || item.visualDescription),
                characterIdentity: String(s.characterIdentity || item.characterIdentity),
                characterPosition: String(s.characterPosition || item.characterPosition),
                environment: String(s.environment || item.environment),
                composition: String(s.composition || item.composition),
                cameraAngle: String(s.cameraAngle || item.cameraAngle),
                lighting: String(s.lighting || item.lighting),
                colorPalette: String(s.colorPalette || item.colorPalette),
                imagePrompt: String(s.imagePrompt || item.imagePrompt),
                referenceAssetsRequired: String(s.referenceAssetsRequired || item.referenceAssetsRequired),
                intendedMovement: String(s.intendedMovement || item.intendedMovement),
                animationRequirements: String(s.animationRequirements || item.animationRequirements),
                soundEffects: String(s.soundEffects || item.soundEffects),
                subtitleText: String(s.subtitleText || item.subtitleText),
                productionMethod: PRODUCTION_METHODS.includes(s.productionMethod as ProductionMethod)
                  ? (s.productionMethod as ProductionMethod)
                  : item.productionMethod,
                status: "draft",
              }
            : item
        ),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ في الاتصال بالخادم.");
    } finally {
      setBusySceneId(null);
    }
  };

  const updateSceneField = <K extends keyof StoryboardScene>(
    sceneId: string,
    field: K,
    value: StoryboardScene[K]
  ) => {
    onUpdateProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      storyboard: prev.storyboard.map((s) =>
        s.sceneId === sceneId ? { ...s, [field]: value } : s
      ),
    }));
  };

  const copyPrompt = async (scene: StoryboardScene) => {
    try {
      await navigator.clipboard.writeText(scene.imagePrompt);
      setCopiedId(scene.sceneId);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const motionEconomy = calculateMotionEconomy(scenes);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1F2532] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#EDF0F5]">
            المرحلة 03 — الستوري بورد وتخطيط اللقطات (Gemini)
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#9AA4B8] tabular-nums">
            <span>
              {scenes.length} مشاهد · {scenes.filter((s) => s.status === "approved").length} معتمد · تعليمات التخطيط v{globalStoryboardInstruction.version}
            </span>
            {scenes.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className={motionEconomy.withinBudget ? "text-[#34D399]" : "text-[#F59E0B]"}>
                  ميزانية التحريك AI: {motionEconomy.aiAnimationPercent}% ({motionEconomy.aiAnimationCount}/{motionEconomy.totalScenes}) — الحد المستهدف ≤ 30%
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading || !isScriptApproved}
            onClick={handleGenerateStoryboard}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D99B38] px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C] disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loading ? "جارٍ التخطيط..." : "توليد الستوري بورد"}</span>
          </button>

          <button
            type="button"
            onClick={onGoToImageStage}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3244] px-3.5 py-2 text-xs font-medium text-[#EDF0F5] hover:bg-[#1B212E] whitespace-nowrap shrink-0"
          >
            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>توليد صور المشاهد</span>
          </button>
        </div>
      </div>

      {!isScriptApproved && (
        <div className="rounded-xl border border-[#D99B38]/40 bg-[#D99B38]/10 p-4 text-xs text-[#FBE6B8]">
          توليد الستوري بورد مقفول حتى يتم اعتماد السكربت في المرحلة 02. انتقل لمرحلة السكربت واضغط «اعتماد السكربت».
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-[#DC2626]/40 bg-[#DC2626]/10 p-3.5 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {scenes.length === 0 ? (
        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-10 text-center text-sm text-[#8892A6]">
          لا توجد مشاهد بعد. اعتمد السكربت ثم اضغط «توليد الستوري بورد».
        </div>
      ) : (
        <div className="space-y-4">
          {scenes.map((scene, idx) => {
            const expanded = Boolean(expandedMap[scene.sceneId]);
            const isBusy = busySceneId === scene.sceneId;
            return (
              <article
                key={scene.sceneId}
                className="rounded-xl border border-[#1F2532] bg-[#12161E] p-5 space-y-4"
              >
                {/* Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F2532] pb-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                    <span className="font-mono text-sm font-bold text-[#D99B38]">
                      {scene.sceneId}
                    </span>
                    <span aria-hidden="true" className="text-[#4B5568]">·</span>
                    <select
                      aria-label={`نوع الإنتاج للمشهد ${scene.sceneId}`}
                      value={scene.productionMethod}
                      onChange={(e) =>
                        updateSceneField(
                          scene.sceneId,
                          "productionMethod",
                          e.target.value as ProductionMethod
                        )
                      }
                      className="rounded-md border border-[#252D3D] bg-[#0B0D11] px-2 py-1 text-xs text-[#EDF0F5]"
                    >
                      {PRODUCTION_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <span aria-hidden="true" className="text-[#4B5568]">·</span>
                    <label className="inline-flex items-center gap-1 text-[#9AA4B8]">
                      <span>المدة:</span>
                      <input
                        type="number"
                        min={1}
                        step={0.5}
                        aria-label={`مدة المشهد ${scene.sceneId}`}
                        value={scene.estimatedDurationSec}
                        onChange={(e) =>
                          updateSceneField(
                            scene.sceneId,
                            "estimatedDurationSec",
                            Number(e.target.value) || 1
                          )
                        }
                        className="w-14 rounded border border-[#252D3D] bg-[#0B0D11] px-1.5 py-0.5 font-mono text-xs text-[#EDF0F5]"
                      />
                      <span>ث</span>
                    </label>
                    <span aria-hidden="true" className="text-[#4B5568]">·</span>
                    <span
                      className={
                        scene.status === "approved"
                          ? "font-medium text-[#34D399]"
                          : "text-[#F59E0B]"
                      }
                    >
                      {scene.status === "approved" ? "معتمد" : "مسودة"}
                    </span>
                  </div>

                  {/* Scene actions */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        onUpdateProject((p) => ({
                          ...p,
                          storyboard: reorderScenes(p.storyboard, idx, idx - 1),
                        }))
                      }
                      aria-label={`تحريك ${scene.sceneId} للأعلى`}
                      className="rounded border border-[#252D3D] p-1.5 text-[#9AA4B8] hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === scenes.length - 1}
                      onClick={() =>
                        onUpdateProject((p) => ({
                          ...p,
                          storyboard: reorderScenes(p.storyboard, idx, idx + 1),
                        }))
                      }
                      aria-label={`تحريك ${scene.sceneId} للأسفل`}
                      className="rounded border border-[#252D3D] p-1.5 text-[#9AA4B8] hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProject((p) => ({
                          ...p,
                          storyboard: duplicateScene(p.storyboard, idx),
                        }))
                      }
                      aria-label={`تكرار ${scene.sceneId}`}
                      className="rounded border border-[#252D3D] p-1.5 text-[#9AA4B8] hover:text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProject((p) => ({
                          ...p,
                          storyboard: deleteScene(p.storyboard, idx),
                        }))
                      }
                      aria-label={`حذف ${scene.sceneId}`}
                      className="rounded border border-[#252D3D] p-1.5 text-[#9AA4B8] hover:text-[#F87171]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleExpand(scene.sceneId)}
                      className="inline-flex items-center gap-1 rounded border border-[#252D3D] px-2.5 py-1 text-xs text-[#CBD3E1] hover:bg-[#1B212E]"
                    >
                      <span>{expanded ? "إخفاء الحقول" : "كل الحقول (١٩)"}</span>
                      {expanded ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Primary editable fields */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[#8892A6] mb-1">
                      مقطع السرد الصوتي (Narration)
                    </label>
                    <textarea
                      rows={3}
                      value={scene.narrationSegment}
                      onChange={(e) =>
                        updateSceneField(scene.sceneId, "narrationSegment", e.target.value)
                      }
                      className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] p-2.5 text-xs leading-relaxed text-[#EDF0F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#8892A6] mb-1">
                      وصف المشهد البصري (Visual Description)
                    </label>
                    <textarea
                      rows={3}
                      value={scene.visualDescription}
                      onChange={(e) =>
                        updateSceneField(scene.sceneId, "visualDescription", e.target.value)
                      }
                      className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] p-2.5 text-xs leading-relaxed text-[#EDF0F5]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs text-[#8892A6]">
                      برومبت توليد الصورة (English Image Prompt — متوافق مع 9:16 وبدون نصوص)
                    </label>
                    <button
                      type="button"
                      onClick={() => copyPrompt(scene)}
                      className="inline-flex items-center gap-1 text-xs text-[#D99B38] hover:underline"
                    >
                      <Copy className="h-3 w-3" />
                      <span>{copiedId === scene.sceneId ? "تم النسخ" : "نسخ البرومبت"}</span>
                    </button>
                  </div>
                  <textarea
                    dir="ltr"
                    rows={3}
                    value={scene.imagePrompt}
                    onChange={(e) =>
                      updateSceneField(scene.sceneId, "imagePrompt", e.target.value)
                    }
                    className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] p-2.5 font-mono text-xs leading-relaxed text-[#CBD3E1]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block text-[#8892A6] mb-1">الكاميرا</label>
                    <input
                      type="text"
                      value={scene.cameraAngle}
                      onChange={(e) =>
                        updateSceneField(scene.sceneId, "cameraAngle", e.target.value)
                      }
                      className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-1.5 text-[#EDF0F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#8892A6] mb-1">الشخصية</label>
                    <input
                      type="text"
                      value={scene.characterIdentity}
                      onChange={(e) =>
                        updateSceneField(scene.sceneId, "characterIdentity", e.target.value)
                      }
                      className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-1.5 text-[#EDF0F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#8892A6] mb-1">البيئة والمرجعيات</label>
                    <input
                      type="text"
                      value={`${scene.environment}${scene.referenceAssetsRequired ? ` · ${scene.referenceAssetsRequired}` : ""}`}
                      onChange={(e) =>
                        updateSceneField(scene.sceneId, "environment", e.target.value)
                      }
                      className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-1.5 text-[#EDF0F5]"
                    />
                  </div>
                </div>

                {/* Collapsible remaining fields (19-field full schema) */}
                {expanded && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 border-t border-[#1F2532] pt-4 text-xs">
                    {(
                      [
                        ["narrativePurpose", "الهدف السردي"],
                        ["characterPosition", "تموضع الشخصية"],
                        ["composition", "التكوين (Composition)"],
                        ["lighting", "الإضاءة"],
                        ["colorPalette", "لوحة الألوان"],
                        ["referenceAssetsRequired", "المرجعيات المطلوبة"],
                        ["intendedMovement", "الحركة المقصودة"],
                        ["animationRequirements", "متطلبات التحريك"],
                        ["soundEffects", "المؤثرات الصوتية"],
                        ["subtitleText", "نص الترجمة (Subtitle)"],
                      ] as Array<[keyof StoryboardScene, string]>
                    ).map(([field, label]) => (
                      <div key={field}>
                        <label className="block text-[#8892A6] mb-1">{label}</label>
                        <input
                          type="text"
                          value={String(scene[field] ?? "")}
                          onChange={(e) =>
                            updateSceneField(scene.sceneId, field, e.target.value as never)
                          }
                          className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-1.5 text-[#EDF0F5]"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {/* Card footer controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1F2532] pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRegenerateOrImproveScene(scene)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3244] px-3 py-1.5 text-xs text-[#CBD3E1] hover:bg-[#1B212E] disabled:opacity-40"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{isBusy ? "جارٍ التحديث..." : "إعادة توليد المشهد"}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handleRegenerateOrImproveScene(
                          scene,
                          "Improve imagePrompt richness, lighting clarity, and Painterly 2.5D Graphic Novel consistency without adding text."
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3244] px-3 py-1.5 text-xs text-[#CBD3E1] hover:bg-[#1B212E] disabled:opacity-40"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>تحسين برومبت الصورة</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateSceneField(
                          scene.sceneId,
                          "status",
                          scene.status === "approved" ? "draft" : "approved"
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        scene.status === "approved"
                          ? "bg-[#16A34A] text-white"
                          : "border border-[#16A34A]/60 text-[#34D399] hover:bg-[#16A34A]/10"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{scene.status === "approved" ? "مشهد معتمد" : "اعتماد المشهد"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onGoToImageStage}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D99B38]/15 border border-[#D99B38]/40 px-3 py-1.5 text-xs font-medium text-[#FBE6B8] hover:bg-[#D99B38]/25"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      <span>توليد صورة المشهد</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
