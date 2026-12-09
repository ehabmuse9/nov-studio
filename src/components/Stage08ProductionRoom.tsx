import React, { useState } from "react";
import { Archive, CheckCircle2, Download, ShieldCheck } from "lucide-react";
import {
  NovelProject,
  QualityControlReport,
  SystemInstructionDoc,
  VisualBible,
} from "../types/studio";
import {
  buildEditingTimelinePackageJson,
  downloadCompleteProductionZip,
  slugifyFilename,
  triggerFileDownload,
} from "../utils/exportPackage";
import {
  buildAnimationPackageTxt,
  buildImagePromptsTxt,
  buildScriptMarkdown,
  buildStoryboardCsv,
  calculateTotalCost,
  generateSrtFromTimeline,
} from "../utils/studioLogic";

interface Stage08ProductionRoomProps {
  project: NovelProject;
  globalRulesInstruction: SystemInstructionDoc;
  globalQcInstruction: SystemInstructionDoc;
  globalVisualBible: VisualBible;
  onUpdateProject: (updater: (prev: NovelProject) => NovelProject) => void;
}

export const Stage08ProductionRoom: React.FC<Stage08ProductionRoomProps> = ({
  project,
  globalRulesInstruction,
  globalQcInstruction,
  globalVisualBible,
  onUpdateProject,
}) => {
  const [qcLoading, setQcLoading] = useState(false);
  const [qcError, setQcError] = useState("");
  const [zipLoading, setZipLoading] = useState(false);

  const baseName = slugifyFilename(project.storyInput.projectTitle);
  const srtText = generateSrtFromTimeline(project.timelineData.masterTimeline);
  const totalCost = calculateTotalCost(project.costLog);

  const runQualityControl = async () => {
    setQcLoading(true);
    setQcError("");
    try {
      const resp = await fetch("/api/gemini/qc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visualBible: globalVisualBible,
          globalRules: globalRulesInstruction.active
            ? globalRulesInstruction.content
            : "",
          systemInstruction: globalQcInstruction.active
            ? globalQcInstruction.content
            : project.promptSnapshot.instructionVersions.finalQualityControl.content,
          projectSummary: {
            storyInput: project.storyInput,
            scriptData: {
              status: project.scriptData.status,
              selectedHook: project.scriptData.selectedHook,
              script: project.scriptData.script,
              spoilerAssessment: project.scriptData.spoilerAssessment,
            },
            storyboardCount: project.storyboard.length,
            storyboard: project.storyboard,
            imagesCount: project.images.length,
            approvedImagesCount: project.images.filter((i) => i.status === "approved").length,
            voiceStatus: project.voiceData.status,
            voiceAudioDuration: project.voiceData.finalAudio?.durationSec || 0,
            timelineSegments: project.timelineData.masterTimeline.length,
            timelineDuration: project.timelineData.finalVideoDurationSec,
            animationsCount: project.animations.length,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setQcError(data.error || "تعذر تشغيل فحص الجودة عبر Gemini.");
        return;
      }
      const report: QualityControlReport = {
        checkedAt: new Date().toISOString(),
        model: data.model || "gemini-4-hydrogen",
        overallReadiness: String(data.result?.overallReadiness || ""),
        summary: String(data.result?.summary || ""),
        checks: Array.isArray(data.result?.checks) ? data.result.checks : [],
        publishingChecklist: Array.isArray(data.result?.publishingChecklist)
          ? data.result.publishingChecklist
          : [],
      };
      onUpdateProject((prev) => ({ ...prev, qcReport: report }));
    } catch (err) {
      setQcError(err instanceof Error ? err.message : "خطأ أثناء الاتصال بالخادم.");
    } finally {
      setQcLoading(false);
    }
  };

  const handleDownloadZip = async () => {
    setZipLoading(true);
    try {
      await downloadCompleteProductionZip(project);
    } finally {
      setZipLoading(false);
    }
  };

  const handleDownloadAudio = () => {
    const audio = project.voiceData.finalAudio;
    if (!audio) return;
    if (audio.audioBase64) {
      const clean = audio.audioBase64.includes(",")
        ? audio.audioBase64.split(",")[1]
        : audio.audioBase64;
      const bytes = Uint8Array.from(atob(clean), (c) => c.charCodeAt(0));
      triggerFileDownload(audio.filename, new Blob([bytes], { type: audio.mimeType }));
    } else if (audio.audioUrl) {
      const a = document.createElement("a");
      a.href = audio.audioUrl;
      a.download = audio.filename;
      a.click();
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1F2532] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#EDF0F5]">
            غرفة الإنتاج النهائية — FINAL PRODUCTION ROOM
          </h1>
          <p className="mt-1 text-xs text-[#9AA4B8] tabular-nums">
            الحزمة الشاملة لـ {project.storyInput.projectTitle} · التكلفة المسجلة: {totalCost} رصيد
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={qcLoading}
            onClick={runQualityControl}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D99B38]/60 bg-[#D99B38]/10 px-3.5 py-2 text-xs font-medium text-[#FBE6B8] hover:bg-[#D99B38]/20"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{qcLoading ? "جارٍ فحص الجودة..." : "تشغيل فحص الجودة النهائي (Gemini)"}</span>
          </button>

          <button
            type="button"
            disabled={zipLoading}
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D99B38] px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C]"
          >
            <Archive className="h-4 w-4" aria-hidden="true" />
            <span>{zipLoading ? "جارٍ التجهيز..." : "تنزيل الحزمة الكاملة (ZIP)"}</span>
          </button>
        </div>
      </div>

      {/* Honest NLE limitation notice */}
      <div className="rounded-xl border border-[#252D3D] bg-[#12161E] p-4 text-xs leading-relaxed text-[#CBD3E1]">
        <strong className="text-[#D99B38]">ملاحظة التجميع النهائي:</strong> يقوم NOVEL STUDIO بتجهيز كل الأصول والملف الزمني (Timeline JSON + SRT + WAV + الصور + مقاطع التحريك) بصيغة متوافقة مباشرة مع برامج المونتاج الاحترافية مثل <strong>CapCut</strong> و<strong>DaVinci Resolve</strong>، ولا يدّعي تصدير فيديو MP4 مجمّعاً آلياً بدون محرك مونتاج غير خطي.
      </div>

      {/* Download Center (All 9 Required Exports) */}
      <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#EDF0F5]">مركز تنزيل ملفات الإنتاج</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                `${baseName}_project.json`,
                JSON.stringify(project, null, 2),
                "application/json;charset=utf-8"
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2A3244] bg-[#0B0D11] px-3 py-2 text-xs text-[#EDF0F5] hover:border-[#D99B38]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Project JSON</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                `${baseName}_script.md`,
                buildScriptMarkdown(project),
                "text/markdown;charset=utf-8"
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2A3244] bg-[#0B0D11] px-3 py-2 text-xs text-[#EDF0F5] hover:border-[#D99B38]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Script Markdown</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                `${baseName}_storyboard.csv`,
                "\uFEFF" + buildStoryboardCsv(project.storyboard),
                "text/csv;charset=utf-8"
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2A3244] bg-[#0B0D11] px-3 py-2 text-xs text-[#EDF0F5] hover:border-[#D99B38]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Storyboard CSV</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                `${baseName}_image_prompts.txt`,
                buildImagePromptsTxt(project.storyboard)
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2A3244] bg-[#0B0D11] px-3 py-2 text-xs text-[#EDF0F5] hover:border-[#D99B38]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Image Prompts TXT</span>
          </button>

          <button
            type="button"
            disabled={!project.voiceData.finalAudio}
            onClick={handleDownloadAudio}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2A3244] bg-[#0B0D11] px-3 py-2 text-xs text-[#EDF0F5] hover:border-[#D99B38] disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Voiceover Audio</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                `${baseName}_editing_timeline.json`,
                JSON.stringify(buildEditingTimelinePackageJson(project), null, 2),
                "application/json;charset=utf-8"
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2A3244] bg-[#0B0D11] px-3 py-2 text-xs text-[#EDF0F5] hover:border-[#D99B38]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Editing Timeline JSON</span>
          </button>

          <button
            type="button"
            disabled={!srtText}
            onClick={() => triggerFileDownload(`${baseName}_subtitles.srt`, srtText)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2A3244] bg-[#0B0D11] px-3 py-2 text-xs text-[#EDF0F5] hover:border-[#D99B38] disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Subtitles SRT</span>
          </button>

          <button
            type="button"
            onClick={() =>
              triggerFileDownload(
                `${baseName}_animation_package.txt`,
                buildAnimationPackageTxt(project)
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2A3244] bg-[#0B0D11] px-3 py-2 text-xs text-[#EDF0F5] hover:border-[#D99B38]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Animation Package TXT</span>
          </button>
        </div>
      </div>

      {/* Quality Control Report */}
      {qcError && (
        <div role="alert" className="rounded-xl border border-[#DC2626]/40 bg-[#DC2626]/10 p-3.5 text-xs text-[#FCA5A5]">
          {qcError}
        </div>
      )}

      {project.qcReport && (
        <div className="rounded-xl border border-[#16A34A]/40 bg-[#12161E] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#34D399]">
              <CheckCircle2 className="h-4 w-4" />
              <span>تقرير مراقبة الجودة النهائية — {project.qcReport.overallReadiness}</span>
            </div>
            <span className="font-mono text-xs text-[#8892A6]">
              {project.qcReport.model}
            </span>
          </div>
          <p className="text-xs text-[#CBD3E1] leading-relaxed">{project.qcReport.summary}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            {project.qcReport.checks.map((c, i) => (
              <div key={i} className="rounded-lg border border-[#1F2532] bg-[#0B0D11] p-3 text-xs space-y-1">
                <div className="flex justify-between font-semibold text-[#EDF0F5]">
                  <span>{c.area}</span>
                  <span className="text-[#D99B38]">{c.status}</span>
                </div>
                <p className="text-[#9AA4B8]">{c.finding}</p>
                {c.recommendation && (
                  <p className="text-[#8892A6]">التوصية: {c.recommendation}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 16 Complete Production Package Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-1.5">
          <div className="font-bold text-[#D99B38]">1. ملخص الرواية (Novel Summary)</div>
          <p className="text-[#CBD3E1] leading-relaxed">{project.storyInput.storySummary || "—"}</p>
        </div>

        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-1.5">
          <div className="font-bold text-[#D99B38]">2. الفكرة الإبداعية (Creative Idea)</div>
          <p className="text-[#CBD3E1] leading-relaxed">{project.storyInput.mainConcept || "—"}</p>
        </div>

        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-1.5">
          <div className="font-bold text-[#D99B38]">3. الخطاف النهائي (Final Hook)</div>
          <p className="text-[#EDF0F5] leading-relaxed">{project.scriptData.selectedHook || "—"}</p>
        </div>

        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-1.5">
          <div className="font-bold text-[#D99B38]">8. ملف الصوت المعتمد (Approved Voice Profile)</div>
          <p className="text-[#CBD3E1]">
            {project.promptSnapshot.voicePreset.presetName} ·{" "}
            {project.voiceData.finalAudio?.provider || project.promptSnapshot.voicePreset.provider} ·{" "}
            Pitch {project.promptSnapshot.voicePreset.pitchSemitones}st · Speed{" "}
            {project.promptSnapshot.voicePreset.speakingSpeed}x
          </p>
          <div className="text-[#8892A6]">
            9. الصوت النهائي: {project.voiceData.finalAudio?.filename || "لم يُعتمد بعد"} (
            {project.voiceData.finalAudio?.durationSec || 0}s)
          </div>
        </div>

        <div className="md:col-span-2 rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-1.5">
          <div className="font-bold text-[#D99B38]">4. السكربت المصري النهائي (Final Egyptian Arabic Script)</div>
          <p className="text-[#EDF0F5] whitespace-pre-wrap leading-relaxed">
            {project.scriptData.script || "—"}
          </p>
        </div>

        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-1.5">
          <div className="font-bold text-[#D99B38]">5. الستوري بورد المعتمد & 6. برومبتات الصور</div>
          <p className="text-[#CBD3E1]">
            {project.storyboard.length} مشاهد ({project.storyboard.filter((s) => s.status === "approved").length} معتمد)
          </p>
          <div className="max-h-40 overflow-y-auto space-y-1 text-[#9AA4B8]">
            {project.storyboard.map((s) => (
              <div key={s.sceneId}>
                <span className="font-mono text-[#D99B38]">{s.sceneId}</span> [{s.productionMethod}] —{" "}
                {s.imagePrompt.slice(0, 90)}...
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-1.5">
          <div className="font-bold text-[#D99B38]">7. الصور المولّدة & 13. مقاطع التحريك</div>
          <div className="grid grid-cols-3 gap-2 pt-1">
            {project.images.map((img) => (
              <div key={img.imageId} className="rounded border border-[#252D3D] bg-[#0B0D11] p-1">
                {img.resultUrl && (
                  <img
                    src={img.resultUrl}
                    alt={img.imageId}
                    referrerPolicy="no-referrer"
                    className="h-20 w-full object-cover rounded"
                  />
                )}
                <div className="mt-1 font-mono text-[10px] text-[#CBD3E1] text-center">
                  {img.imageId}
                </div>
              </div>
            ))}
          </div>
          <div className="pt-2 text-[#8892A6]">
            مقاطع التحريك المنجزة: {project.animations.length}
          </div>
        </div>

        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-1.5">
          <div className="font-bold text-[#D99B38]">10. خطة تصميم الصوت & 11. التايم لاين</div>
          <p className="text-[#CBD3E1]">{project.timelineData.soundDesignPlan || "—"}</p>
          <div className="text-[#8892A6] tabular-nums">
            عدد مقاطع التايم لاين: {project.timelineData.masterTimeline.length} · المدة:{" "}
            {project.timelineData.finalVideoDurationSec}s
          </div>
        </div>

        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-1.5">
          <div className="font-bold text-[#D99B38]">12. برومبتات التحريك & 14. ملف الترجمة (SRT)</div>
          <pre dir="ltr" className="max-h-36 overflow-y-auto rounded bg-[#0B0D11] p-2 font-mono text-[11px] text-[#9AA4B8]">
            {srtText || "سيظهر ملف SRT هنا بعد بناء التايم لاين في المرحلة 06."}
          </pre>
        </div>

        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-1.5">
          <div className="font-bold text-[#D99B38]">15. سجل الأصول والتكلفة (Asset Register)</div>
          <div className="text-[#CBD3E1]">
            الصور: {project.images.length} · المقاطع المتحركة: {project.animations.length} · إجمالي التكلفة:{" "}
            <span className="font-mono">{totalCost}</span> رصيد
          </div>
        </div>

        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-1.5">
          <label htmlFor="publishing-notes" className="block font-bold text-[#D99B38]">
            16. ملاحظات التصدير والنشر (Publishing Notes)
          </label>
          <textarea
            id="publishing-notes"
            rows={3}
            value={project.publishingNotes}
            onChange={(e) =>
              onUpdateProject((prev) => ({
                ...prev,
                publishingNotes: e.target.value,
              }))
            }
            className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] p-2 text-xs text-[#EDF0F5]"
          />
        </div>
      </div>
    </section>
  );
};
