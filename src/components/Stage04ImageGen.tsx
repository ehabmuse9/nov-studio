import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Download,
  Image as ImageIcon,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import {
  ImageAsset,
  ImageProviderType,
  ImageQcReport,
  InstinctDiscovery,
  NovelProject,
  StoryboardScene,
  SystemInstructionDoc,
  VisualBible,
} from "../types/studio";
import { PendingPaidAction } from "./ConfirmGenerationModal";

interface Stage04ImageGenProps {
  project: NovelProject;
  globalRulesInstruction: SystemInstructionDoc;
  globalImageQcInstruction: SystemInstructionDoc;
  globalVisualBible: VisualBible;
  onUpdateProject: (updater: (prev: NovelProject) => NovelProject) => void;
  onRequestPaidConfirmation: (action: PendingPaidAction) => void;
}

export const Stage04ImageGen: React.FC<Stage04ImageGenProps> = ({
  project,
  globalRulesInstruction,
  globalImageQcInstruction,
  globalVisualBible,
  onUpdateProject,
  onRequestPaidConfirmation,
}) => {
  const [discovery, setDiscovery] = useState<InstinctDiscovery | null>(null);
  const [engine, setEngine] = useState<ImageProviderType>("hf-flux");
  const [selectedInstinctTool, setSelectedInstinctTool] = useState<string>("");
  const [aspectRatio, setAspectRatio] = useState<string>(
    project.storyInput.format.includes("16:9") ? "16:9" : "9:16"
  );
  const [busySceneId, setBusySceneId] = useState<string | null>(null);
  const [qcBusySceneId, setQcBusySceneId] = useState<string | null>(null);
  const [pollingId, setPollingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/instinct/discover")
      .then((r) => r.json())
      .then((data: InstinctDiscovery) => {
        setDiscovery(data);
        if (data.imageTools?.length > 0) {
          setSelectedInstinctTool(data.imageTools[0].name);
        }
      })
      .catch(() => {
        // Optional paid Instinct provider not needed when using free engines
      });
  }, []);

  const buildCombinedPrompt = (scene: StoryboardScene, customPrompt?: string) => {
    const base = (customPrompt || scene.imagePrompt).trim();
    return `${base}. Painterly 2.5D graphic novel illustration, rich gouache brushstrokes, clean deep indigo slate shadows (#15181D), warm amber key light (#D49B4B), subtle film grain, zero embedded text, unobstructed bottom 20% subtitle safe area.`;
  };

  const generateWithFreeEngine = async (
    scene: StoryboardScene,
    targetProvider: "hf-flux" | "hf-sd35" | "aihorde",
    promptOverride?: string
  ) => {
    setBusySceneId(scene.sceneId);
    setError("");
    setStatusMessage(
      targetProvider === "aihorde"
        ? `جارٍ إرسال طلب مجاني عبر AI Horde للمشهد ${scene.sceneId}...`
        : `جارٍ توليد صورة مجانية (0 رصيد) للمشهد ${scene.sceneId}...`
    );

    const fullPrompt = buildCombinedPrompt(scene, promptOverride);
    const refUrls = globalVisualBible.references
      .filter((r) => scene.referenceAssetsRequired.includes(r.id) || r.category === "style")
      .map((r) => r.url);

    try {
      const resp = await fetch("/api/free-media/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: fullPrompt,
          provider: targetProvider,
          aspectRatio,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || "تعذر التوليد عبر المحرك المجاني. يمكنك تجربة المحرك البديل أو الرفع اليدوي.");
        return;
      }

      const now = new Date().toISOString();
      const existingCount = project.images.filter((i) => i.sceneId === scene.sceneId).length;
      const newAsset: ImageAsset = {
        imageId: `IMG-${scene.sceneId.replace("SC-", "")}-${existingCount + 1}`,
        sceneId: scene.sceneId,
        provider: targetProvider,
        model: String(data.model || targetProvider),
        originalPrompt: fullPrompt,
        referenceImages: refUrls,
        settings: { aspect_ratio: aspectRatio },
        costCredits: 0,
        version: existingCount + 1,
        resultUrl: String(data.imageDataUrl || ""),
        status: "draft",
        generationJobId: data.jobId ? String(data.jobId) : undefined,
        generationStatus: data.status === "pending" ? "pending" : "success",
        createdAt: now,
      };

      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: now,
        images: [...prev.images.filter((i) => i.sceneId !== scene.sceneId), newAsset],
        costLog: [
          ...prev.costLog,
          {
            id: `COST-${Date.now()}`,
            timestamp: now,
            stage: "توليد الصور (مجاني)",
            provider: String(data.provider || targetProvider),
            model: String(data.model || targetProvider),
            description: `صورة مجانية للمشهد ${scene.sceneId}`,
            estimatedCredits: 0,
          },
        ],
      }));

      if (data.status === "pending" && data.jobId && targetProvider === "aihorde") {
        await pollAiHordeStatus(scene.sceneId, String(data.jobId));
      } else {
        setStatusMessage(`تم توليد صورة المشهد ${scene.sceneId} مجاناً بنجاح.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ أثناء الاتصال بمحرك الصور المجاني.");
    } finally {
      setBusySceneId(null);
    }
  };

  const pollAiHordeStatus = async (sceneId: string, jobId: string) => {
    setPollingId(jobId);
    try {
      for (let attempt = 0; attempt < 24; attempt++) {
        const resp = await fetch(`/api/free-media/aihorde-status/${encodeURIComponent(jobId)}`);
        const data = await resp.json();
        if (!resp.ok) {
          setError(data.error || "تعذر متابعة حالة AI Horde.");
          return;
        }
        if (data.status === "success" && data.imageDataUrl) {
          onUpdateProject((prev) => ({
            ...prev,
            images: prev.images.map((img) =>
              img.sceneId === sceneId
                ? {
                    ...img,
                    resultUrl: String(data.imageDataUrl),
                    model: String(data.model || img.model),
                    generationStatus: "success",
                  }
                : img
            ),
          }));
          setStatusMessage(`اكتملت صورة ${sceneId} من AI Horde مجاناً.`);
          return;
        }
        if (data.status === "failed") {
          onUpdateProject((prev) => ({
            ...prev,
            images: prev.images.map((img) =>
              img.sceneId === sceneId ? { ...img, generationStatus: "failed" } : img
            ),
          }));
          setError(data.error || "فشل توليد الصورة عبر AI Horde.");
          return;
        }
        setStatusMessage(
          `المشهد ${sceneId} في طابور AI Horde المجاني (الموقع ${data.queuePosition ?? "..."} · الانتظار المتوقع ${data.waitTimeSec ?? "..."}ث)...`
        );
        await new Promise((r) => setTimeout(r, 3500));
      }
    } finally {
      setPollingId(null);
    }
  };

  const handleRequestGenerateScene = async (
    scene: StoryboardScene,
    promptOverride?: string
  ) => {
    if (engine === "hf-flux" || engine === "hf-sd35" || engine === "aihorde") {
      await generateWithFreeEngine(scene, engine, promptOverride);
      return;
    }

    if (engine === "instinct") {
      if (!discovery?.configured || !selectedInstinctTool) {
        setError("محرك Instinct اختياري وغير مهيأ — اختر FLUX أو SD 3.5 المجاني.");
        return;
      }
      const prompt = buildCombinedPrompt(scene, promptOverride);
      const refUrls = globalVisualBible.references
        .filter((r) => scene.referenceAssetsRequired.includes(r.id) || r.category === "style")
        .map((r) => r.url);
      const args: Record<string, unknown> = {
        prompt,
        aspect_ratio: aspectRatio,
        references: refUrls,
      };
      onRequestPaidConfirmation({
        title: `تأكيد توليد صورة المشهد ${scene.sceneId}`,
        provider: "Instinct AI (MCP)",
        model: selectedInstinctTool,
        estimatedCreditsText: "مدفوع حسب تسعير Instinct",
        details: `سيتم إرسال برومبت المشهد ${scene.sceneId}.`,
        onConfirm: async () => {
          const genResp = await fetch("/api/instinct/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ toolName: selectedInstinctTool, args }),
          });
          const genData = await genResp.json();
          if (!genResp.ok) {
            setError(genData.error || "فشل بدء توليد الصورة عبر Instinct.");
            return;
          }
          const resObj = (genData.result ?? {}) as Record<string, unknown>;
          const jobId = String(resObj.id || resObj.generation_id || "");
          const directUrl = String(resObj.url || resObj.image_url || "");
          const now = new Date().toISOString();
          const existingCount = project.images.filter((i) => i.sceneId === scene.sceneId).length;
          const newAsset: ImageAsset = {
            imageId: `IMG-${scene.sceneId.replace("SC-", "")}-${existingCount + 1}`,
            sceneId: scene.sceneId,
            provider: "instinct",
            model: selectedInstinctTool,
            originalPrompt: prompt,
            referenceImages: refUrls,
            settings: { aspect_ratio: aspectRatio },
            costCredits: 0,
            version: existingCount + 1,
            resultUrl: directUrl,
            status: "draft",
            generationJobId: jobId || undefined,
            generationStatus: directUrl ? "success" : "pending",
            createdAt: now,
          };
          onUpdateProject((prev) => ({
            ...prev,
            updatedAt: now,
            images: [...prev.images.filter((i) => i.sceneId !== scene.sceneId), newAsset],
          }));
        },
      });
    }
  };

  const handleRunImageQc = async (scene: StoryboardScene, imgAsset: ImageAsset) => {
    if (!imgAsset.resultUrl) {
      setError("لا توجد صورة لفحصها في هذا المشهد.");
      return;
    }
    setQcBusySceneId(scene.sceneId);
    setError("");
    try {
      const resp = await fetch("/api/gemini/image-qc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: imgAsset.resultUrl,
          sceneSpec: scene,
          visualBible: globalVisualBible,
          characterRefs: project.characterReferencesText,
          environmentRefs: project.environmentReferencesText,
          globalRules: globalRulesInstruction.active ? globalRulesInstruction.content : "",
          systemInstruction: globalImageQcInstruction.active
            ? globalImageQcInstruction.content
            : project.promptSnapshot.instructionVersions.imageGeneration.content,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || "تعذر إجراء فحص الجودة البصري (SYS-03).");
        return;
      }

      const raw = (data.result ?? {}) as Record<string, unknown>;
      const rawScores = (raw.scores ?? {}) as Record<string, unknown>;
      const rawFlags = (raw.checklist_flags ?? raw.checklistFlags ?? {}) as Record<string, unknown>;
      const rawDefects = Array.isArray(raw.detected_defects)
        ? raw.detected_defects
        : Array.isArray(raw.detectedDefects)
        ? raw.detectedDefects
        : [];
      const rawFixes = Array.isArray(raw.specific_correction_instructions)
        ? raw.specific_correction_instructions
        : Array.isArray(raw.specificCorrectionInstructions)
        ? raw.specificCorrectionInstructions
        : [];

      const rawStatus = String(raw.approval_status || raw.approvalStatus || "DRAFT").toUpperCase();
      const approvalStatus: ImageQcReport["approvalStatus"] =
        rawStatus === "APPROVED"
          ? "APPROVED"
          : rawStatus.includes("REVISION")
          ? "NEEDS REVISION"
          : "DRAFT";

      const qcReport: ImageQcReport = {
        checkedAt: new Date().toISOString(),
        model: String(data.model || "gemini-4-hydrogen"),
        approvalStatus,
        scores: {
          overallQualityScore: Number(rawScores.overall_quality_score ?? rawScores.overallQualityScore ?? 0),
          styleConsistencyScore: Number(rawScores.style_consistency_score ?? rawScores.styleConsistencyScore ?? 0),
          characterConsistencyScore: Number(
            rawScores.character_consistency_score ?? rawScores.characterConsistencyScore ?? 0
          ),
          sceneAccuracyScore: Number(rawScores.scene_accuracy_score ?? rawScores.sceneAccuracyScore ?? 0),
        },
        checklistFlags: {
          subtitleSafeAreaOk: Boolean(rawFlags.subtitle_safe_area_ok ?? rawFlags.subtitleSafeAreaOk ?? true),
          animationReadyOk: Boolean(rawFlags.animation_ready_ok ?? rawFlags.animationReadyOk ?? true),
          artifactFree: Boolean(rawFlags.artifact_free ?? rawFlags.artifactFree ?? true),
        },
        detectedDefects: rawDefects.map((d: Record<string, unknown>) => ({
          area: String(d.area || "General"),
          severity: String(d.severity || "MINOR"),
          description: String(d.description || ""),
        })),
        specificCorrectionInstructions: rawFixes.map((x) => String(x)),
        revisedImagePromptEn:
          typeof (raw.revised_image_prompt_en ?? raw.revisedImagePromptEn) === "string" &&
          String(raw.revised_image_prompt_en ?? raw.revisedImagePromptEn).trim()
            ? String(raw.revised_image_prompt_en ?? raw.revisedImagePromptEn).trim()
            : null,
      };

      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        images: prev.images.map((img) =>
          img.imageId === imgAsset.imageId ? { ...img, qcReport } : img
        ),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ أثناء الاتصال بخدمة الفحص البصري.");
    } finally {
      setQcBusySceneId(null);
    }
  };

  const handleApplyCorrectedPromptAndRegenerate = async (
    scene: StoryboardScene,
    revisedPrompt: string
  ) => {
    onUpdateProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      storyboard: prev.storyboard.map((s) =>
        s.sceneId === scene.sceneId ? { ...s, imagePrompt: revisedPrompt, status: "draft" } : s
      ),
    }));
    await handleRequestGenerateScene(
      { ...scene, imagePrompt: revisedPrompt },
      revisedPrompt
    );
  };

  const handleManualImageUpload = (
    scene: StoryboardScene,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === "string" ? reader.result : "";
      if (!url) return;
      const now = new Date().toISOString();
      const existingCount = project.images.filter((i) => i.sceneId === scene.sceneId).length;
      const asset: ImageAsset = {
        imageId: `IMG-${scene.sceneId.replace("SC-", "")}-${existingCount + 1}`,
        sceneId: scene.sceneId,
        provider: "manual",
        model: "رفع يدوي",
        originalPrompt: scene.imagePrompt,
        referenceImages: [],
        settings: { filename: file.name },
        costCredits: 0,
        version: existingCount + 1,
        resultUrl: url,
        status: "draft",
        generationStatus: "success",
        createdAt: now,
      };
      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: now,
        images: [...prev.images.filter((i) => i.sceneId !== scene.sceneId), asset],
      }));
    };
    reader.readAsDataURL(file);
  };

  const toggleImageApproval = (imageId: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      images: prev.images.map((img) =>
        img.imageId === imageId
          ? { ...img, status: img.status === "approved" ? "draft" : "approved" }
          : img
      ),
    }));
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1F2532] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#EDF0F5]">
            المرحلة 04 — توليد وفحص الصور (محركات مجانية + SYS-03)
          </h1>
          <p className="mt-1 text-xs text-[#9AA4B8]">
            توليد مجاني بالكامل (0 رصيد وبدون مفتاح مدفوع) عبر FLUX.1 Schnell أو SD 3.5 Turbo أو AI Horde، مع حارس الجودة البصري (SYS-03) لتدقيق كل إطار.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#16A34A]/40 bg-[#16A34A]/10 px-3 py-1.5 text-xs font-medium text-[#34D399]">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          <span>0 رصيد · مجاني تماماً</span>
        </span>
      </div>

      {/* Free Engine & Aspect Configuration Strip */}
      <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div>
          <label htmlFor="free-image-engine" className="block text-[#8892A6] mb-1">
            محرك توليد الصور (مجاني 100%)
          </label>
          <select
            id="free-image-engine"
            value={engine}
            onChange={(e) => setEngine(e.target.value as ImageProviderType)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-1.5 text-xs text-[#EDF0F5]"
          >
            <option value="hf-flux">FLUX.1 [schnell] — مجاني وسريع (Hugging Face)</option>
            <option value="hf-sd35">Stable Diffusion 3.5 Large Turbo — مجاني (Hugging Face)</option>
            <option value="aihorde">AI Horde Community — مجاني تماماً (طابور)</option>
            {discovery?.configured && discovery.imageTools.length > 0 && (
              <option value="instinct">Instinct AI (MCP المربوط)</option>
            )}
          </select>
        </div>

        <div>
          <label htmlFor="image-aspect-ratio" className="block text-[#8892A6] mb-1">
            أبعاد الإطار (Aspect Ratio)
          </label>
          <select
            id="image-aspect-ratio"
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-1.5 text-xs text-[#EDF0F5]"
          >
            <option value="9:16">9:16 (طولي للريلز والشورتس)</option>
            <option value="16:9">16:9 (عرضي)</option>
            <option value="3:4">3:4 (بورتريه)</option>
          </select>
        </div>

        <div className="flex flex-col justify-center">
          <div className="text-[#8892A6] mb-1">حارس الجودة البصري (SYS-03)</div>
          <div className="text-[#CBD3E1]">
            تعليمات الفحص v{globalImageQcInstruction.version} + SYS-00 v{globalRulesInstruction.version} نشطة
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

      {/* Scene Cards Grid */}
      {project.storyboard.length === 0 ? (
        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-10 text-center text-sm text-[#8892A6]">
          أضف مشاهد في المرحلة 03 (الستوري بورد) أولاً لتتمكن من توليد الصور أو رفعها هنا.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {project.storyboard.map((scene) => {
            const imgAsset = project.images.find((i) => i.sceneId === scene.sceneId);
            const isBusy = busySceneId === scene.sceneId;
            const isQcBusy = qcBusySceneId === scene.sceneId;
            const qc = imgAsset?.qcReport;

            return (
              <article
                key={scene.sceneId}
                className="rounded-xl border border-[#1F2532] bg-[#12161E] overflow-hidden flex flex-col justify-between"
              >
                <div className="h-72 bg-[#0B0D11] relative flex items-center justify-center border-b border-[#1F2532]">
                  {imgAsset?.resultUrl ? (
                    <img
                      src={imgAsset.resultUrl}
                      alt={`لوحة المشهد ${scene.sceneId}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="p-6 text-center space-y-2">
                      <ImageIcon className="mx-auto h-8 w-8 text-[#4B5568]" aria-hidden="true" />
                      <div className="text-xs text-[#8892A6]">
                        {isBusy || imgAsset?.generationStatus === "pending"
                          ? "جارٍ توليد الصورة مجاناً..."
                          : "لم تُولّد صورة لهذا المشهد بعد"}
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-mono font-bold text-[#D99B38]">{scene.sceneId}</span>
                      <span className="text-[#8892A6]">
                        {imgAsset
                          ? `${imgAsset.model} · v${imgAsset.version} · 0 رصيد`
                          : scene.productionMethod}
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD3E1] line-clamp-2">{scene.narrationSegment}</p>
                    <p dir="ltr" className="font-mono text-[11px] text-[#8892A6] line-clamp-2">
                      {scene.imagePrompt}
                    </p>
                  </div>

                  {/* SYS-03 Image QC Report Panel */}
                  {qc && (
                    <div
                      className={`rounded-lg border p-3 text-xs space-y-2 ${
                        qc.approvalStatus === "APPROVED"
                          ? "border-[#16A34A]/40 bg-[#16A34A]/10"
                          : "border-[#D99B38]/50 bg-[#D99B38]/10"
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span
                          className={
                            qc.approvalStatus === "APPROVED"
                              ? "text-[#34D399]"
                              : "text-[#FBBF24]"
                          }
                        >
                          SYS-03: {qc.approvalStatus}
                        </span>
                        <span className="font-mono text-[#EDF0F5] tabular-nums">
                          {qc.scores.overallQualityScore}/10
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1 text-[11px] text-[#CBD3E1] tabular-nums">
                        <span>الأسلوب: {qc.scores.styleConsistencyScore}</span>
                        <span>الشخصية: {qc.scores.characterConsistencyScore}</span>
                        <span>الدقة: {qc.scores.sceneAccuracyScore}</span>
                      </div>
                      <div className="flex flex-wrap gap-2 text-[11px] text-[#9AA4B8]">
                        <span>{qc.checklistFlags.subtitleSafeAreaOk ? "✓" : "✗"} منطقة الترجمة</span>
                        <span>{qc.checklistFlags.animationReadyOk ? "✓" : "✗"} جاهز للتحريك</span>
                        <span>{qc.checklistFlags.artifactFree ? "✓" : "✗"} خالٍ من التشوهات</span>
                      </div>
                      {qc.detectedDefects.length > 0 && (
                        <ul className="space-y-1 text-[11px] text-[#FCA5A5]">
                          {qc.detectedDefects.slice(0, 2).map((d, i) => (
                            <li key={i} className="flex items-start gap-1">
                              <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5" />
                              <span>
                                [{d.severity}] {d.area}: {d.description}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {qc.revisedImagePromptEn && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleApplyCorrectedPromptAndRegenerate(
                              scene,
                              qc.revisedImagePromptEn!
                            )
                          }
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-[#D99B38] px-2.5 py-1.5 text-[11px] font-semibold text-[#0B0D11] hover:bg-[#E5AD4C] disabled:opacity-40"
                        >
                          <Wand2 className="h-3 w-3" />
                          <span>تطبيق البرومبت المصحح وإعادة التوليد (v{imgAsset.version + 1})</span>
                        </button>
                      )}
                    </div>
                  )}

                  <div className="space-y-2 border-t border-[#1F2532] pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRequestGenerateScene(scene)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D99B38] px-3 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C] disabled:opacity-50 whitespace-nowrap"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isBusy ? "جارٍ التوليد..." : "توليد مجاني"}</span>
                      </button>

                      <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#2A3244] px-3 py-2 text-xs text-[#CBD3E1] hover:bg-[#1B212E] whitespace-nowrap">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>رفع يدوي</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleManualImageUpload(scene, e)}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    {imgAsset && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {imgAsset.resultUrl && (
                          <button
                            type="button"
                            disabled={isQcBusy}
                            onClick={() => handleRunImageQc(scene, imgAsset)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#D99B38]/50 bg-[#D99B38]/10 px-2.5 py-1 text-xs text-[#FBE6B8] hover:bg-[#D99B38]/20 disabled:opacity-40"
                          >
                            <ShieldCheck className="h-3 w-3" />
                            <span>
                              {isQcBusy ? "جارٍ الفحص..." : "فحص الجودة (SYS-03)"}
                            </span>
                          </button>
                        )}

                        {imgAsset.generationJobId &&
                          imgAsset.generationStatus === "pending" &&
                          imgAsset.provider === "aihorde" && (
                            <button
                              type="button"
                              disabled={pollingId === imgAsset.generationJobId}
                              onClick={() =>
                                pollAiHordeStatus(scene.sceneId, imgAsset.generationJobId!)
                              }
                              className="inline-flex items-center gap-1 text-xs text-[#D99B38] hover:underline"
                            >
                              <RefreshCw className="h-3 w-3" />
                              <span>متابعة الطابور</span>
                            </button>
                          )}

                        {imgAsset.resultUrl && (
                          <a
                            href={imgAsset.resultUrl}
                            download={`${scene.sceneId}.webp`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-[#CBD3E1] hover:text-white"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>تنزيل</span>
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => toggleImageApproval(imgAsset.imageId)}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                            imgAsset.status === "approved"
                              ? "bg-[#16A34A] text-white"
                              : "border border-[#2A3244] text-[#9AA4B8] hover:text-white"
                          }`}
                        >
                          <Check className="h-3 w-3" />
                          <span>{imgAsset.status === "approved" ? "معتمدة" : "اعتماد"}</span>
                        </button>
                      </div>
                    )}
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
