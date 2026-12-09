import React, { useState } from "react";
import { Check, Copy, Edit3, RefreshCw, Sparkles, Wand2 } from "lucide-react";
import {
  HookAlternative,
  NovelProject,
  SystemInstructionDoc,
  VisualBible,
} from "../types/studio";
import { countWords, estimateReadingDurationSec } from "../utils/studioLogic";

interface Stage02ScriptStudioProps {
  project: NovelProject;
  globalRulesInstruction: SystemInstructionDoc;
  globalScriptInstruction: SystemInstructionDoc;
  globalVisualBible: VisualBible;
  onUpdateProject: (updater: (prev: NovelProject) => NovelProject) => void;
  onNextStage: () => void;
}

export const Stage02ScriptStudio: React.FC<Stage02ScriptStudioProps> = ({
  project,
  globalRulesInstruction,
  globalScriptInstruction,
  globalVisualBible,
  onUpdateProject,
  onNextStage,
}) => {
  const sc = project.scriptData;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isEditingManual, setIsEditingManual] = useState(false);
  const [improvementNotes, setImprovementNotes] = useState("");
  const [copied, setCopied] = useState(false);
  const [modelChoice, setModelChoice] = useState<"gemini-4-hydrogen" | "gemini-4-neon">("gemini-4-hydrogen");

  const activePrompt =
    sc.status === "approved"
      ? project.promptSnapshot.instructionVersions.scriptWriting.content
      : globalScriptInstruction.active
      ? globalScriptInstruction.content
      : project.promptSnapshot.instructionVersions.scriptWriting.content;

  const runGeminiScript = async (mode: "generate" | "regenerate" | "improve") => {
    if (!project.storyInput.storySummary.trim() && !project.storyInput.mainConcept.trim()) {
      setError("يرجى إدخال ملخص القصة أو الفكرة الرئيسية في المرحلة 01 قبل توليد السكربت.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const vbSummary = `${globalVisualBible.identityName}\nTone: ${globalVisualBible.storytellingPersonality}`;
      const resp = await fetch("/api/gemini/script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyInput: project.storyInput,
          visualBibleSummary: vbSummary,
          globalRules: globalRulesInstruction.active
            ? globalRulesInstruction.content
            : "",
          systemInstruction: globalScriptInstruction.active
            ? globalScriptInstruction.content
            : activePrompt,
          mode,
          existingScript: sc.script,
          improvementNotes,
          model: modelChoice,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || "حدث خطأ أثناء توليد السكربت عبر Gemini.");
        return;
      }

      const r = data.result ?? {};
      const nextScriptText = String(r.script || "");
      const nextHook = String(r.selectedHook || "");
      const now = new Date().toISOString();

      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: now,
        promptSnapshot: {
          ...prev.promptSnapshot,
          capturedAt: now,
          instructionVersions: {
            ...prev.promptSnapshot.instructionVersions,
            globalRules: {
              version: globalRulesInstruction.version,
              content: globalRulesInstruction.content,
            },
            scriptWriting: {
              version: globalScriptInstruction.version,
              content: globalScriptInstruction.content,
            },
          },
        },
        scriptData: {
          status: "draft",
          modelUsed: data.model || modelChoice,
          hookAlternatives: Array.isArray(r.hookAlternatives) ? r.hookAlternatives : [],
          selectedHook: nextHook,
          hookSelectionReason: String(r.hookSelectionReason || ""),
          script: nextScriptText,
          narrationNotes: String(r.narrationNotes || ""),
          emotionalDelivery: String(r.emotionalDelivery || ""),
          estimatedDurationSec:
            Number(r.estimatedDurationSec) || estimateReadingDurationSec(nextScriptText),
          sceneDivisions: Array.isArray(r.sceneDivisions) ? r.sceneDivisions : [],
          factualClaimsToVerify: Array.isArray(r.factualClaimsToVerify)
            ? r.factualClaimsToVerify
            : [],
          spoilerAssessment: String(r.spoilerAssessment || ""),
          revisions: [
            ...prev.scriptData.revisions,
            {
              id: `REV-${prev.scriptData.revisions.length + 1}`,
              createdAt: now,
              label:
                mode === "improve"
                  ? "تحسين عبر Gemini"
                  : mode === "regenerate"
                  ? "إعادة توليد جديدة"
                  : "توليد عبر Gemini",
              script: nextScriptText,
              selectedHook: nextHook,
              model: data.model || modelChoice,
            },
          ],
        },
      }));
      setImprovementNotes("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل الاتصال بالخادم.");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectHook = (hook: HookAlternative) => {
    onUpdateProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      scriptData: {
        ...prev.scriptData,
        selectedHook: hook.hookText,
        hookSelectionReason: hook.reason,
        status: "draft",
      },
    }));
  };

  const handleApproveScript = () => {
    if (!sc.script.trim()) {
      setError("لا يمكن اعتماد سكربت فارغ.");
      return;
    }
    const now = new Date().toISOString();
    onUpdateProject((prev) => ({
      ...prev,
      updatedAt: now,
      scriptData: {
        ...prev.scriptData,
        status: "approved",
        approvedAt: now,
      },
    }));
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(sc.script);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  const words = countWords(sc.script);
  const estDuration = sc.estimatedDurationSec || estimateReadingDurationSec(sc.script);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1F2532] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#EDF0F5]">
            المرحلة 02 — استوديو السكربت السردي (Gemini)
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#8892A6] tabular-nums">
            <span>
              الحالة:{" "}
              <strong className={sc.status === "approved" ? "text-[#34D399]" : "text-[#F59E0B]"}>
                {sc.status === "approved" ? "معتمد للستوري بورد" : "مسودة قيد المراجعة"}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>عدد الكلمات: {words}</span>
            <span aria-hidden="true">·</span>
            <span>المدة التقديرية: {estDuration} ثانية</span>
            <span aria-hidden="true">·</span>
            <span>
              تعليمات الكتابة: v{globalScriptInstruction.version}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="نموذج Gemini للسكربت"
            value={modelChoice}
            onChange={(e) =>
              setModelChoice(e.target.value as "gemini-4-hydrogen" | "gemini-4-neon")
            }
            className="rounded-lg border border-[#252D3D] bg-[#12161E] px-3 py-2 text-xs text-[#EDF0F5]"
          >
            <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (سريع ومتوازن)</option>
            <option value="gemini-4-neon">Gemini 4 Neon (عمق سردي متقدم)</option>
          </select>

          <button
            type="button"
            disabled={loading}
            onClick={() => runGeminiScript("generate")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D99B38] px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loading ? "جارٍ التوليد..." : "توليد السكربت"}</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => runGeminiScript("regenerate")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3244] px-3 py-2 text-xs text-[#CBD3E1] hover:bg-[#1B212E] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>إعادة التوليد</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#DC2626]/40 bg-[#DC2626]/10 p-3.5 text-xs text-[#FCA5A5]"
        >
          {error}
        </div>
      )}

      {/* 3 Hook Alternatives */}
      {sc.hookAlternatives.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-[#EDF0F5]">
            بدائل الخطاف الافتتاحي (٣ خيارات)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {sc.hookAlternatives.map((hook) => {
              const isSelected = sc.selectedHook === hook.hookText;
              return (
                <div
                  key={hook.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                    isSelected
                      ? "border-[#D99B38] bg-[#161B24]"
                      : "border-[#1F2532] bg-[#12161E]"
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#8892A6]">
                      <span className="font-mono">{hook.id}</span>
                      {hook.isRecommended && (
                        <span className="text-[#D99B38] font-medium">موصى به</span>
                      )}
                    </div>
                    <p className="text-sm font-medium leading-relaxed text-[#EDF0F5]">
                      {hook.hookText}
                    </p>
                    <p className="text-xs text-[#9AA4B8]">{hook.angle}</p>
                    <p className="text-xs text-[#8892A6]">{hook.reason}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectHook(hook)}
                    className={`w-full rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      isSelected
                        ? "bg-[#D99B38] text-[#0B0D11]"
                        : "border border-[#2A3244] text-[#CBD3E1] hover:bg-[#1A202C]"
                    }`}
                  >
                    {isSelected ? "الخطاف المختار" : "اختيار هذا الخطاف"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Script Editor & Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-xl border border-[#1F2532] bg-[#12161E] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F2532] pb-3">
            <h2 className="text-base font-bold text-[#EDF0F5]">
              النص السردي بالعامية المصرية
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsEditingManual((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3244] px-3 py-1.5 text-xs text-[#CBD3E1] hover:bg-[#1B212E]"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEditingManual ? "إنهاء التعديل" : "تعديل يدوي"}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyScript}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3244] px-3 py-1.5 text-xs text-[#CBD3E1] hover:bg-[#1B212E]"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copied ? "تم النسخ" : "نسخ السكربت"}</span>
              </button>
              <button
                type="button"
                onClick={handleApproveScript}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>اعتماد السكربت</span>
              </button>
            </div>
          </div>

          {isEditingManual ? (
            <textarea
              aria-label="تحرير نص السكربت يدوياً"
              rows={13}
              value={sc.script}
              onChange={(e) => {
                const text = e.target.value;
                onUpdateProject((prev) => ({
                  ...prev,
                  updatedAt: new Date().toISOString(),
                  scriptData: {
                    ...prev.scriptData,
                    script: text,
                    status: "draft",
                    estimatedDurationSec: estimateReadingDurationSec(text),
                  },
                }));
              }}
              className="w-full rounded-lg border border-[#D99B38]/60 bg-[#0B0D11] p-4 text-sm leading-loose text-[#EDF0F5] focus:outline-none"
            />
          ) : (
            <div className="min-h-[240px] rounded-lg border border-[#1F2532] bg-[#0B0D11] p-4 text-sm leading-loose text-[#EDF0F5] whitespace-pre-wrap">
              {sc.script || "لم يتم توليد السكربت بعد. اضغط «توليد السكربت» للبدء عبر Gemini."}
            </div>
          )}

          {/* Improve Script bar */}
          <div className="border-t border-[#1F2532] pt-4 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder="توجيهات لتحسين السكربت (مثال: اجعل الافتتاحية أهدأ وأقصر بنسبة 15%)"
              value={improvementNotes}
              onChange={(e) => setImprovementNotes(e.target.value)}
              className="flex-1 rounded-lg border border-[#252D3D] bg-[#0B0D11] px-3 py-2 text-xs text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
            />
            <button
              type="button"
              disabled={loading || !sc.script.trim()}
              onClick={() => runGeminiScript("improve")}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D99B38]/60 bg-[#D99B38]/10 px-4 py-2 text-xs font-medium text-[#FBE6B8] hover:bg-[#D99B38]/20 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تحسين السكربت</span>
            </button>
          </div>
        </div>

        {/* Metadata, Divisions, Verification & Revisions */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#EDF0F5]">ملاحظات الأداء والتحقق</h3>
            <div>
              <div className="text-xs text-[#8892A6]">ملاحظات السرد والوقفات</div>
              <p className="mt-1 text-xs leading-relaxed text-[#CBD3E1]">
                {sc.narrationNotes || "—"}
              </p>
            </div>
            <div className="border-t border-[#1F2532] pt-2">
              <div className="text-xs text-[#8892A6]">التوجيه العاطفي</div>
              <p className="mt-1 text-xs leading-relaxed text-[#CBD3E1]">
                {sc.emotionalDelivery || "—"}
              </p>
            </div>
            <div className="border-t border-[#1F2532] pt-2">
              <div className="text-xs text-[#8892A6]">تقييم منع الحرق (Spoilers)</div>
              <p className="mt-1 text-xs leading-relaxed text-[#34D399]">
                {sc.spoilerAssessment || "—"}
              </p>
            </div>
            {sc.factualClaimsToVerify.length > 0 && (
              <div className="border-t border-[#1F2532] pt-2">
                <div className="text-xs text-[#8892A6]">نقاط للتحقق من الرواية</div>
                <ul className="mt-1 list-disc list-inside space-y-1 text-xs text-[#FBBF24]">
                  {sc.factualClaimsToVerify.map((claim, idx) => (
                    <li key={idx}>{claim}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-2">
            <h3 className="text-sm font-bold text-[#EDF0F5]">
              تقسيم المقاطع ({sc.sceneDivisions.length})
            </h3>
            {sc.sceneDivisions.length === 0 ? (
              <p className="text-xs text-[#8892A6]">ستظهر تقسيمات السكربت هنا بعد التوليد.</p>
            ) : (
              <div className="space-y-2">
                {sc.sceneDivisions.map((div) => (
                  <div
                    key={div.divisionId}
                    className="border-t border-[#1F2532] pt-2 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between text-[#D99B38]">
                      <span className="font-medium">{div.label}</span>
                      <span className="font-mono tabular-nums">{div.estimatedDurationSec}s</span>
                    </div>
                    <p className="text-[#9AA4B8] line-clamp-2">{div.narrationText}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-2">
            <h3 className="text-sm font-bold text-[#EDF0F5]">
              سجل المسودات ({sc.revisions.length})
            </h3>
            {sc.revisions.map((rev) => (
              <div
                key={rev.id}
                className="flex items-center justify-between border-t border-[#1F2532] pt-2 text-xs"
              >
                <div>
                  <div className="text-[#CBD3E1]">{rev.label}</div>
                  <div className="text-[#8892A6] tabular-nums">
                    {new Date(rev.createdAt).toLocaleTimeString("ar-EG")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      scriptData: {
                        ...prev.scriptData,
                        script: rev.script,
                        selectedHook: rev.selectedHook,
                        status: "draft",
                      },
                    }))
                  }
                  className="text-xs text-[#D99B38] hover:underline"
                >
                  استعادة
                </button>
              </div>
            ))}
          </div>

          {sc.status === "approved" && (
            <button
              type="button"
              onClick={onNextStage}
              className="w-full rounded-lg bg-[#D99B38] px-4 py-2.5 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C]"
            >
              الانتقال إلى المرحلة 03: الستوري بورد
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
