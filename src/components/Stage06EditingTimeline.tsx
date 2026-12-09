import React, { useEffect, useRef, useState } from "react";
import { Check, Clapperboard, Pause, Play, Upload } from "lucide-react";
import {
  NovelProject,
  SystemInstructionDoc,
  TimelineSegment,
  VisualBible,
} from "../types/studio";
import { arrayBufferToBase64, measureAudioDurationSec } from "../utils/audioProcessor";
import {
  formatTimecodeMs,
  recalculateTimelineFromDurationChange,
  validateTimelineCoverage,
} from "../utils/studioLogic";

interface Stage06EditingTimelineProps {
  project: NovelProject;
  globalRulesInstruction: SystemInstructionDoc;
  globalEditingInstruction: SystemInstructionDoc;
  globalVisualBible: VisualBible;
  onUpdateProject: (updater: (prev: NovelProject) => NovelProject) => void;
  onNextStage: () => void;
}

export const Stage06EditingTimeline: React.FC<Stage06EditingTimelineProps> = ({
  project,
  globalRulesInstruction,
  globalEditingInstruction,
  globalVisualBible,
  onUpdateProject,
  onNextStage,
}) => {
  const [audioBase64, setAudioBase64] = useState<string>(
    project.voiceData.finalAudio?.audioBase64 || ""
  );
  const [audioMimeType, setAudioMimeType] = useState<string>(
    project.voiceData.finalAudio?.mimeType || "audio/wav"
  );
  const [audioUrl, setAudioUrl] = useState<string>(
    project.voiceData.finalAudio?.audioUrl ||
      (project.voiceData.finalAudio?.audioBase64
        ? `data:${project.voiceData.finalAudio.mimeType};base64,${project.voiceData.finalAudio.audioBase64}`
        : "")
  );
  const [measuredDurationSec, setMeasuredDurationSec] = useState<number>(
    project.voiceData.finalAudio?.durationSec || 0
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (project.voiceData.finalAudio?.audioBase64 && !audioBase64) {
      setAudioBase64(project.voiceData.finalAudio.audioBase64);
      setAudioMimeType(project.voiceData.finalAudio.mimeType || "audio/wav");
      setMeasuredDurationSec(project.voiceData.finalAudio.durationSec);
      setAudioUrl(
        project.voiceData.finalAudio.audioUrl ||
          `data:${project.voiceData.finalAudio.mimeType};base64,${project.voiceData.finalAudio.audioBase64}`
      );
    }
  }, [project.voiceData.finalAudio, audioBase64]);

  const handleUploadTimelineAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const b64 = arrayBufferToBase64(buf);
      const dur = await measureAudioDurationSec(file, file.type || "audio/wav");
      const url = URL.createObjectURL(file);
      setAudioBase64(b64);
      setAudioMimeType(file.type || "audio/wav");
      setAudioUrl(url);
      setMeasuredDurationSec(dur);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر قراءة الملف الصوتي.");
    }
  };

  const handleAnalyzeAudioAndCreateTimeline = async () => {
    if (!audioBase64) {
      setError("يجب توليد التعليق الصوتي في المرحلة 05 أو رفع ملف صوتي فعلي هنا قبل تحليل التوقيت.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const resp = await fetch("/api/gemini/timeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          audioMimeType,
          audioDurationSec: measuredDurationSec,
          approvedScript: project.scriptData.script,
          storyboard: project.storyboard,
          approvedImages: project.images.filter((i) => i.status === "approved"),
          visualBible: globalVisualBible,
          globalRules: globalRulesInstruction.active
            ? globalRulesInstruction.content
            : "",
          systemInstruction: globalEditingInstruction.active
            ? globalEditingInstruction.content
            : project.promptSnapshot.instructionVersions.audioEditing.content,
          platform: project.storyInput.format,
          aspectRatio: project.storyInput.format.includes("16:9") ? "16:9" : "9:16",
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || "فشل تحليل الصوت وبناء التايم لاين عبر Gemini.");
        return;
      }

      const r = data.result ?? {};
      const segments: TimelineSegment[] = Array.isArray(r.masterTimeline)
        ? r.masterTimeline.map((seg: Record<string, unknown>, idx: number) => ({
            segmentId: String(seg.segmentId || `SEG-${idx + 1}`),
            startTimeSec: Number(seg.startTimeSec) || 0,
            endTimeSec: Number(seg.endTimeSec) || 0,
            durationSec: Number(seg.durationSec) || 1,
            sceneId: String(seg.sceneId || `SC-${String(idx + 1).padStart(3, "0")}`),
            narrationSegment: String(seg.narrationSegment || ""),
            imageAssetId: String(seg.imageAssetId || ""),
            isAnimated: Boolean(seg.isAnimated),
            animationClassification: String(seg.animationClassification || "EDITORIAL MOTION"),
            cameraMovement: String(seg.cameraMovement || ""),
            subjectMovement: String(seg.subjectMovement || ""),
            environmentalMovement: String(seg.environmentalMovement || ""),
            animationIntensity: String(seg.animationIntensity || ""),
            subtitleText: String(seg.subtitleText || ""),
            backgroundMusicBehavior: String(seg.backgroundMusicBehavior || ""),
            soundEffects: String(seg.soundEffects || ""),
            transitionType: String(seg.transitionType || "Hard cut"),
            editingNotes: String(seg.editingNotes || ""),
          }))
        : [];

      const now = new Date().toISOString();
      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: now,
        promptSnapshot: {
          ...prev.promptSnapshot,
          instructionVersions: {
            ...prev.promptSnapshot.instructionVersions,
            audioEditing: {
              version: globalEditingInstruction.version,
              content: globalEditingInstruction.content,
            },
          },
        },
        timelineData: {
          status: "draft",
          finalAudioDurationSec: Number(r.finalAudioDurationSec) || measuredDurationSec,
          finalVideoDurationSec: Number(r.finalVideoDurationSec) || measuredDurationSec,
          timingPrecision:
            r.timingPrecision === "EXACT" || r.timingPrecision === "APPROXIMATE"
              ? r.timingPrecision
              : "APPROXIMATE",
          confidenceLevel:
            typeof r.confidenceLevel === "number" ? r.confidenceLevel : undefined,
          alignmentMethodNote:
            String(r.alignmentMethodNote || "") ||
            "تم استخراج التوقيت من تحليل الصوت الفعلي عبر Gemini.",
          masterTimeline: segments,
          soundDesignPlan: String(r.soundDesignPlan || ""),
          capcutReadyInstructions: Array.isArray(r.capcutReadyInstructions)
            ? r.capcutReadyInstructions.map((x: unknown) => String(x))
            : [],
          audioEventMarkers: Array.isArray(r.audioEventMarkers)
            ? r.audioEventMarkers.map((m: Record<string, unknown>) => ({
                timeSec: Number(m.timeSec) || 0,
                type: String(m.type || ""),
                note: String(m.note || ""),
              }))
            : [],
          animationPrompts: Array.isArray(r.animationPrompts) ? r.animationPrompts : [],
          confirmationPoints: Array.isArray(r.confirmationPoints)
            ? r.confirmationPoints
            : [],
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ أثناء الاتصال بالخادم.");
    } finally {
      setLoading(false);
    }
  };

  const segments = project.timelineData.masterTimeline;
  const coverage = validateTimelineCoverage(segments, measuredDurationSec);

  const activeSegment = segments.find(
    (seg) => currentTimeSec >= seg.startTimeSec && currentTimeSec < seg.endTimeSec
  );
  const activeImage = activeSegment
    ? project.images.find(
        (img) =>
          img.imageId === activeSegment.imageAssetId ||
          img.sceneId === activeSegment.sceneId
      )
    : undefined;

  const togglePlayback = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play();
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1F2532] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#EDF0F5]">
            المرحلة 06 — مخرج المونتاج المبني على الصوت الفعلي (Gemini)
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#8892A6] tabular-nums">
            <span>مدة الصوت الفعلية: {formatTimecodeMs(measuredDurationSec)}</span>
            <span aria-hidden="true">·</span>
            <span>عدد المقاطع: {segments.length}</span>
            <span aria-hidden="true">·</span>
            <span>
              التغطية:{" "}
              {segments.length === 0
                ? "في انتظار التحليل"
                : coverage.valid
                ? "متصلة بدون فجوات"
                : `${coverage.gapWarnings.length} ملاحظات`}
            </span>
            {project.timelineData.timingPrecision && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#D99B38]">
                  الدقة: {project.timelineData.timingPrecision}
                  {typeof project.timelineData.confidenceLevel === "number"
                    ? ` (${Math.round(project.timelineData.confidenceLevel * 100)}%)`
                    : ""}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2A3244] px-3 py-2 text-xs text-[#CBD3E1] hover:bg-[#1B212E]">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>رفع ملف صوتي بديل</span>
            <input
              type="file"
              accept="audio/*"
              onChange={handleUploadTimelineAudio}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            disabled={loading || !audioBase64}
            onClick={handleAnalyzeAudioAndCreateTimeline}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D99B38] px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C] disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Clapperboard className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {loading ? "جارٍ تحليل الصوت وبناء التايم لاين..." : "تحليل الصوت وبناء التايم لاين"}
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#DC2626]/40 bg-[#DC2626]/10 p-3.5 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Synchronized Preview Player */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-3">
          <div className="text-xs font-bold text-[#EDF0F5]">معاينة التزامن البصري والصوتي</div>
          <div className="aspect-[9/14] rounded-lg border border-[#252D3D] bg-[#0B0D11] relative overflow-hidden flex items-center justify-center">
            {activeImage?.resultUrl ? (
              <img
                src={activeImage.resultUrl}
                alt={activeSegment?.sceneId || "معاينة اللقطة"}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="p-4 text-center text-xs text-[#8892A6]">
                {activeSegment
                  ? `المشهد النشط: ${activeSegment.sceneId}`
                  : "اضغط تشغيل لمعاينة تزامن اللقطات مع الصوت"}
              </div>
            )}
            {activeSegment && (
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-4 text-center">
                <p className="text-sm font-semibold text-white">
                  {activeSegment.subtitleText || activeSegment.narrationSegment}
                </p>
                <div className="mt-1 font-mono text-[11px] text-[#D99B38]">
                  {activeSegment.sceneId} · {activeSegment.animationClassification}
                </div>
              </div>
            )}
          </div>

          {audioUrl ? (
            <div className="space-y-2">
              <audio
                ref={audioRef}
                src={audioUrl}
                onTimeUpdate={(e) => setCurrentTimeSec(e.currentTarget.currentTime)}
                onEnded={() => setIsPlaying(false)}
                controls
                className="w-full h-9"
              />
              <div className="flex items-center justify-between text-xs text-[#8892A6] tabular-nums">
                <button
                  type="button"
                  onClick={togglePlayback}
                  className="inline-flex items-center gap-1 rounded bg-[#1A202C] px-2.5 py-1 text-[#EDF0F5]"
                >
                  {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  <span>{isPlaying ? "إيقاف" : "تشغيل المعاينة"}</span>
                </button>
                <span className="font-mono">
                  {formatTimecodeMs(currentTimeSec)} / {formatTimecodeMs(measuredDurationSec)}
                </span>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#8892A6]">
              ارفع ملفاً صوتياً أو ولّده في المرحلة 05 لتفعيل المعاينة والتحليل.
            </div>
          )}
        </div>

        {/* Visual Multi-Track Timeline & Editable Segment Table */}
        <div className="lg:col-span-8 space-y-4">
          {/* Visual Timeline Strip */}
          {segments.length > 0 && (
            <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#EDF0F5]">الشريط الزمني البصري</h2>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      timelineData: {
                        ...prev.timelineData,
                        status: "approved",
                        approvedAt: new Date().toISOString(),
                      },
                    }))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    project.timelineData.status === "approved"
                      ? "bg-[#16A34A] text-white"
                      : "bg-[#D99B38] text-[#0B0D11]"
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    {project.timelineData.status === "approved"
                      ? "تم اعتماد التايم لاين"
                      : "اعتماد التايم لاين"}
                  </span>
                </button>
              </div>

              <div className="flex w-full overflow-x-auto gap-1.5 pb-2">
                {segments.map((seg) => {
                  const total = Math.max(1, coverage.totalDurationSec);
                  const widthPct = Math.max(8, (seg.durationSec / total) * 100);
                  const isCurrent =
                    currentTimeSec >= seg.startTimeSec && currentTimeSec < seg.endTimeSec;
                  return (
                    <button
                      key={seg.segmentId}
                      type="button"
                      onClick={() => {
                        if (audioRef.current) {
                          audioRef.current.currentTime = seg.startTimeSec;
                          setCurrentTimeSec(seg.startTimeSec);
                        }
                      }}
                      style={{ minWidth: `${Math.round(widthPct * 4)}px` }}
                      className={`rounded-lg border p-2 text-right transition-colors shrink-0 ${
                        isCurrent
                          ? "border-[#D99B38] bg-[#D99B38]/15"
                          : "border-[#252D3D] bg-[#0B0D11] hover:border-[#3B465E]"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-[#D99B38] font-semibold">{seg.sceneId}</span>
                        <span className="text-[#8892A6]">{seg.durationSec.toFixed(2)}s</span>
                      </div>
                      <div className="mt-1 text-[11px] text-[#CBD3E1] truncate max-w-[140px]">
                        {seg.animationClassification}
                      </div>
                      <div className="mt-1 font-mono text-[10px] text-[#6D778B] tabular-nums">
                        {formatTimecodeMs(seg.startTimeSec)}
                      </div>
                    </button>
                  );
                })}
              </div>

              {coverage.gapWarnings.length > 0 && (
                <div className="rounded-lg border border-[#D99B38]/40 bg-[#D99B38]/10 p-2.5 text-xs text-[#FBE6B8]">
                  {coverage.gapWarnings.join(" · ")}
                </div>
              )}

              <p className="text-xs text-[#8892A6]">
                {project.timelineData.alignmentMethodNote}
              </p>
            </div>
          )}

          {/* Detailed Editable Segments */}
          {segments.length === 0 ? (
            <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-10 text-center text-sm text-[#8892A6]">
              لا يوجد تايم لاين بعد. تأكد من وجود الملف الصوتي ثم اضغط «تحليل الصوت وبناء التايم لاين».
            </div>
          ) : (
            <div className="space-y-3">
              {segments.map((seg, idx) => (
                <div
                  key={seg.segmentId}
                  className="rounded-xl border border-[#1F2532] bg-[#12161E] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F2532] pb-2.5 text-xs tabular-nums">
                    <div className="flex items-center gap-2 font-mono">
                      <span className="font-bold text-[#D99B38]">{seg.sceneId}</span>
                      <span className="text-[#CBD3E1]">
                        {formatTimecodeMs(seg.startTimeSec)} — {formatTimecodeMs(seg.endTimeSec)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[#9AA4B8]">
                        <span>المدة (ث):</span>
                        <input
                          type="number"
                          step={0.1}
                          min={0.25}
                          aria-label={`مدة المقطع ${seg.sceneId}`}
                          value={seg.durationSec}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 0.25;
                            onUpdateProject((prev) => ({
                              ...prev,
                              timelineData: {
                                ...prev.timelineData,
                                status: "draft",
                                masterTimeline: recalculateTimelineFromDurationChange(
                                  prev.timelineData.masterTimeline,
                                  idx,
                                  val
                                ),
                              },
                            }));
                          }}
                          className="w-20 rounded border border-[#252D3D] bg-[#0B0D11] px-2 py-1 font-mono text-xs text-[#EDF0F5]"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[#8892A6]">السرد المنطوق:</span>
                      <p className="mt-0.5 text-[#EDF0F5]">{seg.narrationSegment}</p>
                    </div>
                    <div>
                      <span className="text-[#8892A6]">الترجمة (Subtitle):</span>
                      <input
                        type="text"
                        value={seg.subtitleText}
                        onChange={(e) => {
                          const txt = e.target.value;
                          onUpdateProject((prev) => ({
                            ...prev,
                            timelineData: {
                              ...prev.timelineData,
                              masterTimeline: prev.timelineData.masterTimeline.map((item, i) =>
                                i === idx ? { ...item, subtitleText: txt } : item
                              ),
                            },
                          }));
                        }}
                        className="mt-0.5 w-full rounded border border-[#252D3D] bg-[#0B0D11] px-2 py-1 text-[#EDF0F5]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-[#9AA4B8]">
                    <div>
                      <span className="text-[#6D778B]">الحركة:</span> {seg.cameraMovement || "—"}
                    </div>
                    <div>
                      <span className="text-[#6D778B]">التصنيف:</span>{" "}
                      {seg.animationClassification}
                    </div>
                    <div>
                      <span className="text-[#6D778B]">المؤثر الصوتي:</span>{" "}
                      {seg.soundEffects || "—"}
                    </div>
                    <div>
                      <span className="text-[#6D778B]">الانتقال:</span> {seg.transitionType}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {project.timelineData.audioEventMarkers &&
            project.timelineData.audioEventMarkers.length > 0 && (
              <div className="rounded-xl border border-[#252D3D] bg-[#12161E] p-4 space-y-2 text-xs">
                <div className="font-bold text-[#EDF0F5]">
                  علامات الإيقاع والمؤثرات الصوتية ({project.timelineData.audioEventMarkers.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {project.timelineData.audioEventMarkers.map((m, i) => (
                    <div
                      key={i}
                      className="rounded border border-[#1F2532] bg-[#0B0D11] px-2.5 py-1.5 flex items-center justify-between gap-2"
                    >
                      <span className="text-[#CBD3E1]">
                        <strong className="text-[#D99B38]">{m.type}</strong> — {m.note}
                      </span>
                      <span className="font-mono text-[#8892A6] tabular-nums shrink-0">
                        {formatTimecodeMs(m.timeSec)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {project.timelineData.capcutReadyInstructions &&
            project.timelineData.capcutReadyInstructions.length > 0 && (
              <details className="rounded-xl border border-[#252D3D] bg-[#12161E] p-4 text-xs">
                <summary className="cursor-pointer font-bold text-[#D99B38]">
                  تعليمات التنفيذ المباشر في CapCut ({project.timelineData.capcutReadyInstructions.length} خطوة)
                </summary>
                <ol className="mt-2 list-decimal list-inside space-y-1 text-[#CBD3E1]">
                  {project.timelineData.capcutReadyInstructions.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </details>
            )}

          {project.timelineData.confirmationPoints.length > 0 && (
            <div className="rounded-xl border border-[#252D3D] bg-[#12161E] p-4 space-y-1.5 text-xs">
              <div className="font-bold text-[#D99B38]">
                نقاط توقيت تحتاج تأكيداً يدوياً
              </div>
              <ul className="list-disc list-inside text-[#CBD3E1] space-y-1">
                {project.timelineData.confirmationPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onNextStage}
              className="rounded-lg bg-[#D99B38] px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C]"
            >
              الانتقال إلى المرحلة 07: التحريك (مجاني)
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
