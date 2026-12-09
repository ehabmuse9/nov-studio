import React, { useEffect, useState } from "react";
import {
  Check,
  Download,
  Film,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import {
  AnimationAsset,
  AnimationClipPackage,
  AnimationProviderType,
  InstinctDiscovery,
  NovelProject,
  StoryboardScene,
  SystemInstructionDoc,
} from "../types/studio";
import { MotionStyle25D, renderLocal25dMotionClip } from "../utils/motionRenderer";
import { PendingPaidAction } from "./ConfirmGenerationModal";

interface Stage07AnimationStudioProps {
  project: NovelProject;
  globalRulesInstruction: SystemInstructionDoc;
  globalAnimationInstruction: SystemInstructionDoc;
  onUpdateProject: (updater: (prev: NovelProject) => NovelProject) => void;
  onRequestPaidConfirmation: (action: PendingPaidAction) => void;
  onNextStage: () => void;
}

export const Stage07AnimationStudio: React.FC<Stage07AnimationStudioProps> = ({
  project,
  globalRulesInstruction,
  globalAnimationInstruction,
  onUpdateProject,
  onRequestPaidConfirmation,
  onNextStage,
}) => {
  const [discovery, setDiscovery] = useState<InstinctDiscovery | null>(null);
  const [engine, setEngine] = useState<AnimationProviderType>("studio-25d");
  const [motionStyle25D, setMotionStyle25D] = useState<MotionStyle25D>("push-in");
  const [selectedInstinctTool, setSelectedInstinctTool] = useState<string>("");
  const [includeAllScenes, setIncludeAllScenes] = useState(false);
  const [busySceneId, setBusySceneId] = useState<string | null>(null);
  const [pkgBusySceneId, setPkgBusySceneId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/instinct/discover")
      .then((r) => r.json())
      .then((data: InstinctDiscovery) => {
        setDiscovery(data);
        if (data.videoTools?.length > 0) {
          setSelectedInstinctTool(data.videoTools[0].name);
        }
      })
      .catch(() => {
        // Free engines work without Instinct
      });
  }, []);

  const targetScenes = includeAllScenes
    ? project.storyboard
    : project.storyboard.filter((s) => s.productionMethod === "AI ANIMATION");

  const getSceneDuration = (scene: StoryboardScene): number => {
    const tSeg = project.timelineData.masterTimeline.find((t) => t.sceneId === scene.sceneId);
    return tSeg?.durationSec || scene.estimatedDurationSec || 4;
  };

  const getSceneAnimationPrompt = (scene: StoryboardScene): string => {
    const existingAnim = project.animations.find((a) => a.sceneId === scene.sceneId);
    if (existingAnim?.clipPackage?.exactAnimationPromptEn) {
      return existingAnim.clipPackage.exactAnimationPromptEn;
    }
    const tPrompt = project.timelineData.animationPrompts.find(
      (p) => p.sceneId === scene.sceneId
    );
    return (
      tPrompt?.prompt ||
      `${scene.animationRequirements || scene.intendedMovement}. Camera: ${scene.cameraAngle}. Subtle painterly 2.5D movement without distortion.`
    );
  };

  const handleBuildAnimationPackage = async (scene: StoryboardScene) => {
    setPkgBusySceneId(scene.sceneId);
    setError("");
    try {
      const resp = await fetch("/api/gemini/animation-package", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sceneSpec: scene,
          narrationContext: scene.narrationSegment,
          timelineDurationSec: getSceneDuration(scene),
          aspectRatio: project.storyInput.format.includes("16:9") ? "16:9" : "9:16",
          globalRules: globalRulesInstruction.active ? globalRulesInstruction.content : "",
          systemInstruction: globalAnimationInstruction.active
            ? globalAnimationInstruction.content
            : project.promptSnapshot.instructionVersions.instinctAnimation.content,
          modelCaps: {
            selectedEngine: engine,
            maxAiDurationSec: engine === "hf-ltx" ? 4 : 8,
            costCredits: 0,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || "تعذر تجهيز حزمة التحريك (SYS-06).");
        return;
      }

      const raw = (data.result ?? {}) as Record<string, unknown>;
      const clipPackage: AnimationClipPackage = {
        generatedAt: new Date().toISOString(),
        executionStatus: String(raw.execution_status || raw.executionStatus || "READY"),
        exactAnimationPromptEn: String(
          raw.exact_animation_prompt_en || raw.exactAnimationPromptEn || getSceneAnimationPrompt(scene)
        ),
        cameraMovement: String(raw.camera_movement || raw.cameraMovement || scene.cameraAngle),
        subjectMovement: String(raw.subject_movement || raw.subjectMovement || scene.intendedMovement),
        environmentalMovement: String(
          raw.environmental_movement || raw.environmentalMovement || "Subtle warm ambient flicker"
        ),
        beginningState: String(raw.beginning_state || raw.beginningState || ""),
        endingState: String(raw.ending_state || raw.endingState || ""),
        elementsThatMustRemainStatic: Array.isArray(raw.elements_that_must_remain_static)
          ? raw.elements_that_must_remain_static.map((x) => String(x))
          : [],
        elementsThatMustMove: Array.isArray(raw.elements_that_must_move)
          ? raw.elements_that_must_move.map((x) => String(x))
          : [],
        negativeInstructions: String(
          raw.negative_instructions ||
            raw.negativeInstructions ||
            "morphing face, extra limbs, distorted eyes, sudden camera jump, embedded text"
        ),
      };

      const existing = project.animations.find((a) => a.sceneId === scene.sceneId);
      const sourceImg = project.images.find((i) => i.sceneId === scene.sceneId)?.resultUrl || "";
      const now = new Date().toISOString();
      const updatedAsset: AnimationAsset = existing
        ? {
            ...existing,
            animationPrompt: clipPackage.exactAnimationPromptEn,
            clipPackage,
          }
        : {
            animationId: `ANIM-${scene.sceneId.replace("SC-", "")}`,
            sceneId: scene.sceneId,
            provider: engine,
            model: engine === "hf-ltx" ? "LTX-Video Distilled (Free)" : "Studio 2.5D Engine (Free)",
            animationPrompt: clipPackage.exactAnimationPromptEn,
            sourceImageUrl: sourceImg,
            durationSec: getSceneDuration(scene),
            settings: {},
            costCredits: 0,
            resultUrl: "",
            generationStatus: "idle",
            clipPackage,
            status: "draft",
            createdAt: now,
          };

      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: now,
        animations: [
          ...prev.animations.filter((a) => a.sceneId !== scene.sceneId),
          updatedAsset,
        ],
      }));
      setStatusMessage(`تم تجهيز حزمة التحريك (SYS-06) للمشهد ${scene.sceneId}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ أثناء الاتصال بخدمة SYS-06.");
    } finally {
      setPkgBusySceneId(null);
    }
  };

  const handleRequestAnimateScene = async (scene: StoryboardScene) => {
    const sourceImage = project.images.find((i) => i.sceneId === scene.sceneId);
    if (!sourceImage?.resultUrl) {
      setError(`المشهد ${scene.sceneId} يحتاج إلى صورة في المرحلة 04 أولاً.`);
      return;
    }

    setError("");
    const durationSec = getSceneDuration(scene);
    const animPrompt = getSceneAnimationPrompt(scene);
    const existingAnim = project.animations.find((a) => a.sceneId === scene.sceneId);
    const aspectRatio = project.storyInput.format.includes("16:9") ? "16:9" : "9:16";

    if (engine === "studio-25d") {
      setBusySceneId(scene.sceneId);
      setStatusMessage(`جارٍ تصيير حركة 2.5D المحلية للمشهد ${scene.sceneId} (مجاني وفوري)...`);
      try {
        const rendered = await renderLocal25dMotionClip({
          imageUrl: sourceImage.resultUrl,
          durationSec: Math.min(6, Math.max(2, durationSec)),
          aspectRatio,
          motionStyle: motionStyle25D,
        });
        const now = new Date().toISOString();
        const newAnim: AnimationAsset = {
          animationId: `ANIM-${scene.sceneId.replace("SC-", "")}`,
          sceneId: scene.sceneId,
          provider: "studio-25d",
          model: `Studio 2.5D (${motionStyle25D})`,
          animationPrompt: animPrompt,
          sourceImageUrl: sourceImage.resultUrl,
          durationSec: rendered.durationSec,
          settings: { motionStyle: motionStyle25D, aspectRatio },
          costCredits: 0,
          resultUrl: rendered.videoDataUrl || rendered.blobUrl,
          generationStatus: "success",
          clipPackage: existingAnim?.clipPackage,
          status: "draft",
          createdAt: now,
        };
        onUpdateProject((prev) => ({
          ...prev,
          updatedAt: now,
          animations: [...prev.animations.filter((a) => a.sceneId !== scene.sceneId), newAnim],
          costLog: [
            ...prev.costLog,
            {
              id: `COST-${Date.now()}`,
              timestamp: now,
              stage: "التحريك (محلي 2.5D)",
              provider: "studio-25d",
              model: `Studio 2.5D (${motionStyle25D})`,
              description: `تحريك 2.5D للمشهد ${scene.sceneId}`,
              estimatedCredits: 0,
            },
          ],
        }));
        setStatusMessage(`اكتمل تصيير حركة 2.5D للمشهد ${scene.sceneId} بنجاح.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "تعذر تشغيل محرك التحريك 2.5D المحلي.");
      } finally {
        setBusySceneId(null);
      }
      return;
    }

    if (engine === "hf-ltx") {
      setBusySceneId(scene.sceneId);
      setStatusMessage(`جارٍ توليد فيديو AI مجاني عبر LTX-Video للمشهد ${scene.sceneId}...`);
      try {
        const resp = await fetch("/api/free-media/animate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageUrl: sourceImage.resultUrl,
            prompt: animPrompt,
            negativePrompt: existingAnim?.clipPackage?.negativeInstructions,
            aspectRatio,
            durationSec,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setError(
            `${data.error || "تعذر الاتصال بمحرك LTX-Video المجاني."} يمكنك التبديل إلى «محرك 2.5D المحلي» الفوري بدون أي طابور.`
          );
          return;
        }
        const now = new Date().toISOString();
        const newAnim: AnimationAsset = {
          animationId: `ANIM-${scene.sceneId.replace("SC-", "")}`,
          sceneId: scene.sceneId,
          provider: "hf-ltx",
          model: String(data.model || "LTX-Video Distilled (Free)"),
          animationPrompt: animPrompt,
          sourceImageUrl: sourceImage.resultUrl,
          durationSec,
          settings: { aspectRatio },
          costCredits: 0,
          resultUrl: String(data.videoDataUrl || ""),
          generationStatus: "success",
          clipPackage: existingAnim?.clipPackage,
          status: "draft",
          createdAt: now,
        };
        onUpdateProject((prev) => ({
          ...prev,
          updatedAt: now,
          animations: [...prev.animations.filter((a) => a.sceneId !== scene.sceneId), newAnim],
          costLog: [
            ...prev.costLog,
            {
              id: `COST-${Date.now()}`,
              timestamp: now,
              stage: "التحريك (AI مجاني)",
              provider: "hf-ltx",
              model: String(data.model || "LTX-Video Distilled (Free)"),
              description: `فيديو LTX-Video للمشهد ${scene.sceneId}`,
              estimatedCredits: 0,
            },
          ],
        }));
        setStatusMessage(`تم توليد مقطع LTX-Video المجاني للمشهد ${scene.sceneId} بنجاح.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "خطأ أثناء توليد الفيديو المجاني.");
      } finally {
        setBusySceneId(null);
      }
      return;
    }

    if (engine === "instinct") {
      if (!discovery?.configured || !selectedInstinctTool) {
        setError("محرك Instinct غير متصل — استخدم Studio 2.5D أو LTX-Video المجاني.");
        return;
      }
      const args: Record<string, unknown> = {
        prompt: animPrompt,
        image_url: sourceImage.resultUrl,
        duration: Math.min(10, Math.max(2, Math.round(durationSec))),
      };
      onRequestPaidConfirmation({
        title: `تأكيد تحريك المشهد ${scene.sceneId}`,
        provider: "Instinct AI Video (MCP)",
        model: selectedInstinctTool,
        estimatedCreditsText: "مدفوع حسب نموذج الفيديو",
        details: `تحريك الصورة المعتمدة للمشهد ${scene.sceneId}.`,
        onConfirm: async () => {
          const resp = await fetch("/api/instinct/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ toolName: selectedInstinctTool, args }),
          });
          const data = await resp.json();
          if (!resp.ok) {
            setError(data.error || "فشل إرسال مهمة التحريك.");
            return;
          }
          const r = (data.result ?? {}) as Record<string, unknown>;
          const directUrl = String(r.url || r.video_url || "");
          const now = new Date().toISOString();
          const newAnim: AnimationAsset = {
            animationId: `ANIM-${scene.sceneId.replace("SC-", "")}`,
            sceneId: scene.sceneId,
            provider: "instinct",
            model: selectedInstinctTool,
            animationPrompt: animPrompt,
            sourceImageUrl: sourceImage.resultUrl,
            durationSec,
            settings: args,
            costCredits: 0,
            resultUrl: directUrl,
            generationStatus: directUrl ? "success" : "pending",
            clipPackage: existingAnim?.clipPackage,
            status: "draft",
            createdAt: now,
          };
          onUpdateProject((prev) => ({
            ...prev,
            updatedAt: now,
            animations: [...prev.animations.filter((a) => a.sceneId !== scene.sceneId), newAnim],
          }));
        },
      });
    }
  };

  const handleManualVideoUpload = (
    scene: StoryboardScene,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const now = new Date().toISOString();
    const existing = project.animations.find((a) => a.sceneId === scene.sceneId);
    const asset: AnimationAsset = {
      animationId: `ANIM-${scene.sceneId.replace("SC-", "")}`,
      sceneId: scene.sceneId,
      provider: "manual",
      model: "رفع فيديو يدوي",
      animationPrompt: getSceneAnimationPrompt(scene),
      sourceImageUrl: project.images.find((i) => i.sceneId === scene.sceneId)?.resultUrl || "",
      durationSec: getSceneDuration(scene),
      settings: { filename: file.name },
      costCredits: 0,
      resultUrl: url,
      generationStatus: "success",
      clipPackage: existing?.clipPackage,
      status: "approved",
      createdAt: now,
    };
    onUpdateProject((prev) => ({
      ...prev,
      updatedAt: now,
      animations: [...prev.animations.filter((a) => a.sceneId !== scene.sceneId), asset],
    }));
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1F2532] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#EDF0F5]">
            المرحلة 07 — التحريك السينمائي الانتقائي (مجاني 100% + SYS-06)
          </h1>
          <p className="mt-1 text-xs text-[#9AA4B8]">
            تحريك مجاني تماماً عبر محرك Studio 2.5D المحلي الفوري أو نموذج LTX-Video AI المجاني، مع إعداد حزمة العزل الحركي (SYS-06) قبل التنفيذ.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 rounded-lg border border-[#252D3D] bg-[#12161E] px-3 py-2 text-xs text-[#CBD3E1] cursor-pointer">
          <input
            type="checkbox"
            checked={includeAllScenes}
            onChange={(e) => setIncludeAllScenes(e.target.checked)}
            className="accent-[#D99B38]"
          />
          <span>إظهار كل المشاهد ({project.storyboard.length})</span>
        </label>
      </div>

      {/* Free Animation Engine Selector */}
      <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div>
          <label htmlFor="free-video-engine" className="block text-[#8892A6] mb-1">
            محرك التحريك (مجاني 0 رصيد)
          </label>
          <select
            id="free-video-engine"
            value={engine}
            onChange={(e) => setEngine(e.target.value as AnimationProviderType)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-1.5 text-xs text-[#EDF0F5]"
          >
            <option value="studio-25d">محرك 2.5D المحلي (فوري، مجاني، بلا حدود)</option>
            <option value="hf-ltx">LTX-Video AI — مجاني (Hugging Face)</option>
            {discovery?.configured && discovery.videoTools.length > 0 && (
              <option value="instinct">Instinct AI Video (MCP)</option>
            )}
          </select>
        </div>

        {engine === "studio-25d" ? (
          <div>
            <label htmlFor="studio-25d-style" className="block text-[#8892A6] mb-1">
              اتجاه الكاميرا والبارالاكس (Studio 2.5D)
            </label>
            <select
              id="studio-25d-style"
              value={motionStyle25D}
              onChange={(e) => setMotionStyle25D(e.target.value as MotionStyle25D)}
              className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-1.5 text-xs text-[#EDF0F5]"
            >
              <option value="push-in">دفع بطيء للأمام (Slow Push-in + توهج دافئ)</option>
              <option value="pull-out">تراجع تدريجي (Slow Pull-out)</option>
              <option value="pan-left">تحريك جانبي يسار (Pan Left)</option>
              <option value="pan-right">تحريك جانبي يمين (Pan Right)</option>
            </select>
          </div>
        ) : (
          <div className="flex flex-col justify-center">
            <div className="text-[#8892A6] mb-1">حالة المحرك المجاني</div>
            <div className="text-[#34D399]">LTX-Video Distilled جاهز بدون مفتاح API</div>
          </div>
        )}

        <div className="flex flex-col justify-center">
          <div className="text-[#8892A6] mb-1">حوكمة التحريك (SYS-06)</div>
          <div className="text-[#CBD3E1]">
            تعليمات التحريك v{globalAnimationInstruction.version} نشطة (فصل العناصر الثابتة والمتحركة)
          </div>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-[#D99B38]/40 bg-[#D99B38]/10 p-3 text-xs text-[#FBE6B8]">
          {statusMessage}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-xl border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {targetScenes.length === 0 ? (
        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-10 text-center text-sm text-[#8892A6]">
          لا توجد مشاهد مصنفة كـ AI ANIMATION حالياً. فعّل خيار «إظهار كل المشاهد» أو عدّل التصنيف في الستوري بورد.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {targetScenes.map((scene) => {
            const img = project.images.find((i) => i.sceneId === scene.sceneId);
            const anim = project.animations.find((a) => a.sceneId === scene.sceneId);
            const duration = getSceneDuration(scene);
            const isBusy = busySceneId === scene.sceneId;
            const isPkgBusy = pkgBusySceneId === scene.sceneId;
            const clipPkg = anim?.clipPackage;

            return (
              <article
                key={scene.sceneId}
                className="rounded-xl border border-[#1F2532] bg-[#12161E] p-5 space-y-4"
              >
                <div className="flex items-center justify-between text-xs border-b border-[#1F2532] pb-3 tabular-nums">
                  <span className="font-mono font-bold text-[#D99B38]">
                    {scene.sceneId} · {scene.productionMethod}
                  </span>
                  <span className="text-[#8892A6]">
                    المدة: {duration}s · 0 رصيد
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="aspect-[9/12] rounded-lg border border-[#252D3D] bg-[#0B0D11] overflow-hidden flex items-center justify-center">
                    {img?.resultUrl ? (
                      <img
                        src={img.resultUrl}
                        alt={`مرجع ${scene.sceneId}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-[11px] text-[#8892A6] p-2 text-center">
                        لا توجد صورة مرجعية بعد
                      </span>
                    )}
                  </div>

                  <div className="aspect-[9/12] rounded-lg border border-[#252D3D] bg-[#0B0D11] overflow-hidden flex items-center justify-center">
                    {anim?.resultUrl ? (
                      <video
                        controls
                        loop
                        src={anim.resultUrl}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="p-3 text-center space-y-1.5">
                        <Film className="mx-auto h-6 w-6 text-[#4B5568]" />
                        <div className="text-[11px] text-[#8892A6]">
                          {isBusy
                            ? "جارٍ توليد الفيديو مجاناً..."
                            : "مقطع التحريك لم يُولّد بعد"}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* SYS-06 Animation Clip Package */}
                {clipPkg ? (
                  <div className="rounded-lg border border-[#252D3D] bg-[#0B0D11] p-3 text-xs space-y-2">
                    <div className="flex items-center justify-between font-bold text-[#D99B38]">
                      <span>حزمة التحريك (SYS-06)</span>
                      <span className="font-mono text-[11px] text-[#34D399]">
                        {clipPkg.executionStatus}
                      </span>
                    </div>
                    <p dir="ltr" className="font-mono text-[11px] text-[#EDF0F5]">
                      {clipPkg.exactAnimationPromptEn}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-[11px] text-[#9AA4B8]">
                      <div>
                        <strong className="text-[#CBD3E1]">العناصر الثابتة:</strong>{" "}
                        {clipPkg.elementsThatMustRemainStatic.join(", ") || "الخلفية الثابتة"}
                      </div>
                      <div>
                        <strong className="text-[#CBD3E1]">العناصر المتحركة:</strong>{" "}
                        {clipPkg.elementsThatMustMove.join(", ") || clipPkg.cameraMovement}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-[#CBD3E1]">
                    <span className="text-[#8892A6]">برومبت التحريك: </span>
                    {scene.animationRequirements || scene.intendedMovement}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isPkgBusy}
                    onClick={() => handleBuildAnimationPackage(scene)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D99B38]/50 bg-[#D99B38]/10 px-3 py-2 text-xs font-medium text-[#FBE6B8] hover:bg-[#D99B38]/20 disabled:opacity-40"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    <span>{isPkgBusy ? "جارٍ الإعداد..." : "حزمة التحريك (SYS-06)"}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleRequestAnimateScene(scene)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D99B38] px-3.5 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C] disabled:opacity-40"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {isBusy
                        ? "جارٍ التحريك..."
                        : engine === "studio-25d"
                        ? "تصيير 2.5D مجاني"
                        : "توليد AI مجاني"}
                    </span>
                  </button>

                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2A3244] px-3 py-2 text-xs text-[#CBD3E1] hover:bg-[#1B212E]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>رفع فيديو</span>
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => handleManualVideoUpload(scene, e)}
                      className="sr-only"
                    />
                  </label>

                  {anim?.resultUrl && (
                    <>
                      <a
                        href={anim.resultUrl}
                        download={`${scene.sceneId}.${anim.provider === "studio-25d" ? "webm" : "mp4"}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#CBD3E1] hover:text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>تنزيل</span>
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateProject((prev) => ({
                            ...prev,
                            animations: prev.animations.map((a) =>
                              a.sceneId === scene.sceneId
                                ? { ...a, status: a.status === "approved" ? "draft" : "approved" }
                                : a
                            ),
                          }))
                        }
                        className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs ${
                          anim.status === "approved"
                            ? "bg-[#16A34A] text-white"
                            : "border border-[#2A3244] text-[#CBD3E1]"
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        <span>{anim.status === "approved" ? "معتمد" : "اعتماد"}</span>
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onNextStage}
          className="rounded-lg bg-[#D99B38] px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C]"
        >
          الانتقال إلى غرفة الإنتاج النهائية
        </button>
      </div>
    </section>
  );
};
