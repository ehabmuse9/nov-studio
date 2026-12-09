import React, { useEffect, useState } from "react";
import { Check, Download, Mic, Play, RefreshCw, Upload, Volume2 } from "lucide-react";
import {
  ElevenLabsMeta,
  InstinctDiscovery,
  NovelProject,
  SystemInstructionDoc,
  VoiceAudition,
  VoiceDirectionPackage,
  VoicePreset,
  VoiceProviderType,
} from "../types/studio";
import {
  arrayBufferToBase64,
  measureAudioDurationSec,
  processVoiceAudio,
} from "../utils/audioProcessor";
import { PendingPaidAction } from "./ConfirmGenerationModal";

interface Stage05VoiceStudioProps {
  project: NovelProject;
  globalVoicePreset: VoicePreset;
  globalRulesInstruction: SystemInstructionDoc;
  globalVoiceInstruction: SystemInstructionDoc;
  onUpdateVoicePreset: (preset: VoicePreset) => void;
  onUpdateProject: (updater: (prev: NovelProject) => NovelProject) => void;
  onRequestPaidConfirmation: (action: PendingPaidAction) => void;
  onNextStage: () => void;
}

export const Stage05VoiceStudio: React.FC<Stage05VoiceStudioProps> = ({
  project,
  globalVoicePreset,
  globalRulesInstruction,
  globalVoiceInstruction,
  onUpdateVoicePreset,
  onUpdateProject,
  onRequestPaidConfirmation,
  onNextStage,
}) => {
  const [preset, setPreset] = useState<VoicePreset>(globalVoicePreset);
  const [elevenMeta, setElevenMeta] = useState<ElevenLabsMeta | null>(null);
  const [instinctDiscovery, setInstinctDiscovery] = useState<InstinctDiscovery | null>(null);
  const [auditionText, setAuditionText] = useState<string>(
    project.scriptData.selectedHook ||
      project.scriptData.script.split("\n")[0] ||
      "تخيّل إنك تمشي في حارة قديمة بالليل… وكل خطوة بتخطيها، ظلك يمشي أسرع منك بنص ثانية."
  );
  const [busy, setBusy] = useState(false);
  const [directionBusy, setDirectionBusy] = useState(false);
  const [error, setError] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  useEffect(() => {
    setPreset(globalVoicePreset);
  }, [globalVoicePreset]);

  const checkProviders = async () => {
    try {
      const [elResp, inResp] = await Promise.all([
        fetch("/api/elevenlabs/meta").catch(() => null),
        fetch("/api/instinct/discover").catch(() => null),
      ]);
      if (elResp) {
        const elData = (await elResp.json()) as ElevenLabsMeta;
        setElevenMeta(elData);
        if (elData.sadaltagerVerified && elData.sadaltagerVoiceId && !preset.voiceId) {
          const next = {
            ...preset,
            voiceId: elData.sadaltagerVoiceId,
            voiceIdVerified: true,
          };
          setPreset(next);
          onUpdateVoicePreset(next);
        }
      }
      if (inResp) {
        setInstinctDiscovery((await inResp.json()) as InstinctDiscovery);
      }
    } catch {
      // ignore initial check errors
    }
  };

  useEffect(() => {
    checkProviders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const savePresetChanges = (next: VoicePreset) => {
    const updated: VoicePreset = {
      ...next,
      version: next.version + 1,
      lastModified: new Date().toISOString(),
    };
    setPreset(updated);
    onUpdateVoicePreset(updated);
    setInfoMsg(`تم حفظ إعدادات الراوي الدائم Sadaltager (v${updated.version})`);
    setTimeout(() => setInfoMsg(""), 2500);
  };

  const selectedElevenModel = elevenMeta?.models?.find(
    (m) => m.modelId === preset.modelId
  );

  const synthesizeSpeech = async (text: string): Promise<{
    rawBase64: string;
    mimeType: string;
    processedWavUrl: string;
    processedWavBase64: string;
    durationSec: number;
    usedProvider: VoiceProviderType;
    usedModel: string;
    usedVoiceId: string;
  }> => {
    let rawBase64 = "";
    let mimeType = "audio/wav";
    let usedModel = preset.modelId;
    let usedVoiceId = preset.voiceId;

    if (preset.provider === "instinct") {
      if (!instinctDiscovery?.ttsSupported) {
        throw new Error(
          "واجهة Instinct المتصلة حالياً لا توفر أداة توليد كلام (TTS) وتدعم الموسيقى فقط. يرجى اختيار ElevenLabs أو Gemini TTS."
        );
      }
      throw new Error("استخدم المزود المعتمد للخطاب الصوتي (ElevenLabs أو Gemini TTS).");
    }

    if (preset.provider === "elevenlabs") {
      const resp = await fetch("/api/elevenlabs/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          voiceId: preset.voiceId,
          modelId: preset.modelId,
          voiceSettings: {
            stability: preset.stability,
            similarityBoost: preset.similarityBoost,
            style: selectedElevenModel?.supportsStyle === false ? undefined : preset.style,
            speed: preset.speakingSpeed,
            useSpeakerBoost: preset.useSpeakerBoost,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "فشل توليد الصوت عبر ElevenLabs.");
      }
      rawBase64 = data.audioBase64;
      mimeType = data.mimeType || "audio/mpeg";
      usedModel = data.model || preset.modelId;
      usedVoiceId = data.voiceId || preset.voiceId;
    } else {
      const resp = await fetch("/api/gemini/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          voiceName: preset.voiceId || "Sadaltager",
          styleDirection:
            project.voiceData.directionPackage?.styleInstructions ||
            `${preset.voiceDirection}\nSystem Direction: ${globalVoiceInstruction.content}`,
          model: preset.modelId.startsWith("gemini-")
            ? preset.modelId
            : "gemini-3.8-flash-lite-tts",
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "فشل توليد الصوت عبر Gemini TTS.");
      }
      if (data.fallbackUsed) {
        setInfoMsg(
          `تم التبديل التلقائي إلى الصوت البديل (${data.voiceId}) وتطبيق معالجة النغمة (-1.5 st) و 3kHz EQ محلياً.`
        );
      }
      rawBase64 = data.audioBase64;
      mimeType = data.mimeType || "audio/wav";
      usedModel = data.model;
      usedVoiceId = data.voiceId;
    }

    // Apply requested pitch shift & 3kHz EQ via Web Audio processor
    const processed = await processVoiceAudio(rawBase64, mimeType, {
      pitchSemitones: preset.pitchSemitones,
      speed: preset.provider === "gemini" ? preset.speakingSpeed : 1.0,
      eqFrequencyHz: preset.eqFrequencyHz,
      eqGainDb: preset.eqGainDb,
    });

    return {
      rawBase64,
      mimeType,
      processedWavUrl: processed.objectUrl,
      processedWavBase64: processed.wavBase64,
      durationSec: processed.durationSec,
      usedProvider: preset.provider,
      usedModel,
      usedVoiceId,
    };
  };

  const handleGenerateVoiceDirection = async () => {
    const scriptText = project.scriptData.script.trim();
    if (!scriptText) {
      setError("أدخل أو ولّد السكربت في المرحلة 02 قبل تجهيز خريطة الأداء الصوتي.");
      return;
    }
    setDirectionBusy(true);
    setError("");
    try {
      const resp = await fetch("/api/gemini/voice-direction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          approvedScript: scriptText,
          selectedProvider:
            preset.provider === "elevenlabs" ? "ELEVENLABS" : "GEMINI_3_8_FLASH_TTS",
          configuredVoiceId: preset.voiceId || "Sadaltager",
          capabilityFlags: {
            supportsPitchParam: false,
            supportsSpeedParam: preset.provider === "elevenlabs",
            supportsAudioTags: preset.modelId.includes("v3"),
            localDspApplied: {
              pitchSemitones: preset.pitchSemitones,
              speed: preset.speakingSpeed,
              eqHz: preset.eqFrequencyHz,
              eqDb: preset.eqGainDb,
            },
          },
          globalRules: globalRulesInstruction.active ? globalRulesInstruction.content : "",
          systemInstruction: globalVoiceInstruction.active
            ? globalVoiceInstruction.content
            : project.promptSnapshot.instructionVersions.voiceoverGeneration.content,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error || "تعذر توليد خريطة التوجيه الصوتي (SYS-04).");
        return;
      }

      const r = (data.result ?? {}) as Record<string, unknown>;
      const emoMap = Array.isArray(r.B_emotional_performance_map)
        ? r.B_emotional_performance_map
        : [];
      const ttsSegs = Array.isArray(r.C_tts_ready_segments) ? r.C_tts_ready_segments : [];

      const segments = emoMap.map((item: Record<string, unknown>, idx: number) => {
        const segId = String(item.segment_id || `SEG-${String(idx + 1).padStart(2, "0")}`);
        const matchPayload = ttsSegs.find(
          (t: Record<string, unknown>) => String(t.segment_id || "") === segId
        ) as Record<string, unknown> | undefined;
        return {
          segmentId: segId,
          exactScriptTextAr: String(item.exact_script_text_ar || ""),
          emotionalState: String(item.emotional_state || ""),
          emotionalIntensity: Number(item.emotional_intensity_1_to_5) || 3,
          vocalDelivery: String(item.vocal_delivery || ""),
          speakingPace: String(item.speaking_pace || ""),
          pitchIntention: String(item.pitch_intention || ""),
          emphasisWordsAr: Array.isArray(item.emphasis_words_ar)
            ? item.emphasis_words_ar.map((w) => String(w))
            : [],
          providerPayloadText: String(
            matchPayload?.provider_payload_text || item.exact_script_text_ar || ""
          ),
          providerStyleField: String(
            matchPayload?.provider_style_field || item.tts_style_instructions_en || ""
          ),
        };
      });

      const dirPkg: VoiceDirectionPackage = {
        generatedAt: new Date().toISOString(),
        model: String(data.model || "gemini-4-hydrogen"),
        selectedProvider: String(r.selected_provider || preset.provider),
        configuredVoiceId: String(r.configured_voice_id || preset.voiceId || "Sadaltager"),
        segments,
        styleInstructions: String(r.D_provider_specific_style_instructions || ""),
        inlineTagsUsed: Array.isArray(r.E_provider_specific_inline_tags_used)
          ? r.E_provider_specific_inline_tags_used.map((x) => String(x))
          : [],
        pronunciationNotes: Array.isArray(r.G_pronunciation_notes)
          ? r.G_pronunciation_notes.map((p: Record<string, unknown>) => ({
              word: String(p.word || ""),
              guidance: String(p.guidance || ""),
            }))
          : [],
        confidenceWarnings: Array.isArray(r.J_confidence_warnings)
          ? r.J_confidence_warnings.map((w) => String(w))
          : [],
      };

      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        voiceData: {
          ...prev.voiceData,
          directionPackage: dirPkg,
        },
      }));
      setInfoMsg("تم توليد خريطة الأداء الصوتي للراوي Sadaltager (SYS-04) بنجاح.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ أثناء الاتصال بخدمة SYS-04.");
    } finally {
      setDirectionBusy(false);
    }
  };

  const executeAudition = async () => {
    setBusy(true);
    setError("");
    try {
      const out = await synthesizeSpeech(auditionText);
      const now = new Date().toISOString();
      const newAudition: VoiceAudition = {
        id: `AUD-${Date.now().toString().slice(-4)}`,
        label: `تجربة ${project.voiceData.auditions.length + 1}`,
        sampleText: auditionText,
        provider: out.usedProvider,
        model: out.usedModel,
        voiceId: out.usedVoiceId,
        rawBase64: out.processedWavBase64,
        rawMimeType: "audio/wav",
        processedWavUrl: out.processedWavUrl,
        durationSec: out.durationSec,
        eqGainDb: preset.eqGainDb,
        pitchSemitones: preset.pitchSemitones,
        speed: preset.speakingSpeed,
        createdAt: now,
        approved: false,
      };
      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: now,
        voiceData: {
          ...prev.voiceData,
          auditions: [...prev.voiceData.auditions, newAudition],
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل توليد التجربة الصوتية.");
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateAudition = () => {
    if (!auditionText.trim()) {
      setError("أدخل جملة تجربة أولاً.");
      return;
    }
    if (project.voiceData.auditions.length >= 3) {
      setError("تم الوصول للحد الأقصى (٣ نسخ تجريبية). احذف إحدى التجارب لتوليد تجربة جديدة.");
      return;
    }

    if (preset.provider === "gemini") {
      void executeAudition();
      return;
    }

    onRequestPaidConfirmation({
      title: "تأكيد توليد تجربة صوتية قصيرة",
      provider: "ElevenLabs TTS",
      model: preset.modelId,
      estimatedCreditsText: `${auditionText.length} حرف (تجربة قصيرة)`,
      details: `سيتم توليد عينة بصوت ${preset.presetName} (${preset.voiceId || "افتراضي"}) مع تطبيق Pitch ${preset.pitchSemitones}st و EQ ${preset.eqFrequencyHz}Hz (${preset.eqGainDb} dB).`,
      onConfirm: executeAudition,
    });
  };

  const handleApproveAudition = (auditionId: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      voiceData: {
        ...prev.voiceData,
        approvedAuditionId: auditionId,
        auditions: prev.voiceData.auditions.map((a) => ({
          ...a,
          approved: a.id === auditionId,
        })),
      },
    }));
  };

  const executeFullNarration = async (fullText: string) => {
    setBusy(true);
    setError("");
    try {
      const out = await synthesizeSpeech(fullText);
      const now = new Date().toISOString();
      const filename = `${project.id}_sadaltager_narration.wav`;
      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: now,
        promptSnapshot: {
          ...prev.promptSnapshot,
          voicePresetVersion: preset.version,
          voicePreset: JSON.parse(JSON.stringify(preset)),
          instructionVersions: {
            ...prev.promptSnapshot.instructionVersions,
            voiceoverGeneration: {
              version: globalVoiceInstruction.version,
              content: globalVoiceInstruction.content,
            },
          },
        },
        voiceData: {
          ...prev.voiceData,
          status: "draft",
          finalAudio: {
            filename,
            durationSec: out.durationSec,
            provider: out.usedProvider,
            model: out.usedModel,
            voiceId: out.usedVoiceId,
            mimeType: "audio/wav",
            audioUrl: out.processedWavUrl,
            audioBase64: out.processedWavBase64,
            eqGainDb: preset.eqGainDb,
            pitchSemitones: preset.pitchSemitones,
            speed: preset.speakingSpeed,
            costCredits: 0,
            createdAt: now,
          },
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "فشل توليد التعليق الكامل.");
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateFullNarration = () => {
    const fullText = project.scriptData.script.trim();
    if (!fullText) {
      setError("السكربت فارغ. أنشئ السكربت في المرحلة 02 أولاً.");
      return;
    }

    if (preset.provider === "gemini") {
      void executeFullNarration(fullText);
      return;
    }

    onRequestPaidConfirmation({
      title: "تأكيد توليد التعليق الصوتي الكامل",
      provider: "ElevenLabs TTS",
      model: preset.modelId,
      estimatedCreditsText: `${fullText.length} حرف`,
      details: `سيتم توليد التعليق الكامل للحلقة بصوت ${preset.presetName} (${preset.voiceId || "افتراضي"}) وحفظ ملف WAV المعالج للتوقيت في المرحلة 06.`,
      onConfirm: () => executeFullNarration(fullText),
    });
  };

  const handleManualAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const processed = await processVoiceAudio(file, file.type || "audio/wav", {
        pitchSemitones: preset.pitchSemitones,
        speed: 1.0,
        eqFrequencyHz: preset.eqFrequencyHz,
        eqGainDb: preset.eqGainDb,
      });
      const fallbackRaw = arrayBufferToBase64(await file.arrayBuffer());
      const exactDuration =
        processed.durationSec || (await measureAudioDurationSec(file, file.type));
      const now = new Date().toISOString();
      onUpdateProject((prev) => ({
        ...prev,
        updatedAt: now,
        voiceData: {
          ...prev.voiceData,
          status: "approved",
          finalAudio: {
            filename: file.name.replace(/\.[^.]+$/, "") + "_processed.wav",
            durationSec: exactDuration,
            provider: "manual",
            model: "ملف صوتي مرفوع + معالجة EQ/Pitch",
            voiceId: preset.presetName,
            mimeType: "audio/wav",
            audioUrl: processed.objectUrl,
            audioBase64: processed.wavBase64 || fallbackRaw,
            eqGainDb: preset.eqGainDb,
            pitchSemitones: preset.pitchSemitones,
            speed: preset.speakingSpeed,
            costCredits: 0,
            createdAt: now,
            approvedAt: now,
          },
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر قراءة الملف الصوتي المرفوع.");
    } finally {
      setBusy(false);
    }
  };

  const approveFinalVoice = () => {
    if (!project.voiceData.finalAudio) {
      setError("لا يوجد ملف صوتي نهائي لاعتماده.");
      return;
    }
    const now = new Date().toISOString();
    onUpdateProject((prev) => ({
      ...prev,
      updatedAt: now,
      voiceData: {
        ...prev.voiceData,
        status: "approved",
        finalAudio: prev.voiceData.finalAudio
          ? { ...prev.voiceData.finalAudio, approvedAt: now }
          : undefined,
      },
    }));
  };

  const finalAudioSrc =
    project.voiceData.finalAudio?.audioUrl ||
    (project.voiceData.finalAudio?.audioBase64
      ? `data:${project.voiceData.finalAudio.mimeType};base64,${project.voiceData.finalAudio.audioBase64}`
      : "");

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1F2532] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#EDF0F5]">
            المرحلة 05 — استوديو الصوت والراوي الدائم ({preset.presetName})
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#8892A6] tabular-nums">
            <span>الراوي: {preset.presetName}</span>
            <span aria-hidden="true">·</span>
            <span>النموذج: {preset.modelId}</span>
            <span aria-hidden="true">·</span>
            <span>Pitch: {preset.pitchSemitones} st</span>
            <span aria-hidden="true">·</span>
            <span>Speed: {preset.speakingSpeed}x</span>
            <span aria-hidden="true">·</span>
            <span>EQ 3kHz: {preset.eqGainDb} dB</span>
          </div>
        </div>

        <button
          type="button"
          onClick={checkProviders}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3244] px-3 py-2 text-xs text-[#CBD3E1] hover:bg-[#1B212E]"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>التحقق من الأصوات والنماذج</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#DC2626]/40 bg-[#DC2626]/10 p-3.5 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}
      {infoMsg && (
        <div className="rounded-xl border border-[#16A34A]/40 bg-[#16A34A]/10 p-3 text-xs text-[#34D399]">
          {infoMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Permanent Narrator Preset Config */}
        <div className="lg:col-span-5 rounded-xl border border-[#1F2532] bg-[#12161E] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#1F2532] pb-3">
            <h2 className="text-base font-bold text-[#EDF0F5]">
              إعدادات الراوي الدائم ({preset.presetName})
            </h2>
            <button
              type="button"
              onClick={() => savePresetChanges(preset)}
              className="rounded-lg bg-[#D99B38] px-3 py-1.5 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C]"
            >
              حفظ الإعدادات الدائمة
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label htmlFor="voice-provider-select" className="block text-[#8892A6] mb-1">
                مزود الصوت (Voice Provider)
              </label>
              <select
                id="voice-provider-select"
                value={preset.provider}
                onChange={(e) => {
                  const prov = e.target.value as VoiceProviderType;
                  setPreset({
                    ...preset,
                    provider: prov,
                    modelId:
                      prov === "gemini"
                        ? "gemini-3.8-flash-lite-tts"
                        : "eleven_multilingual_v2",
                    voiceId: prov === "gemini" ? "Sadaltager" : preset.voiceId,
                  });
                }}
                className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-2 text-[#EDF0F5]"
              >
                <option value="gemini">Gemini Text-to-Speech API (مجاني · Sadaltager)</option>
                <option value="elevenlabs">ElevenLabs Text-to-Speech API (اختياري)</option>
              </select>
            </div>

            {preset.provider === "instinct" && !instinctDiscovery?.ttsSupported && (
              <div className="rounded-lg border border-[#D99B38]/40 bg-[#D99B38]/10 p-2.5 text-[#FBE6B8]">
                واجهة Instinct AI الحالية لا تكشف أداة توليد كلام (TTS) وتقتصر على توليد الموسيقى. استخدم ElevenLabs أو Gemini TTS.
              </div>
            )}

            {preset.provider === "elevenlabs" && (
              <>
                <div>
                  <label htmlFor="el-voice-id" className="block text-[#8892A6] mb-1">
                    معرّف الصوت الفعلي (Voice ID) —{" "}
                    {elevenMeta?.sadaltagerVerified ? (
                      <span className="text-[#34D399]">تم التحقق من Sadaltager</span>
                    ) : (
                      <span className="text-[#F59E0B]">
                        تحقق من المعرّف الفعلي في حسابك (الاسم Sadaltager ليس ID تلقائياً)
                      </span>
                    )}
                  </label>
                  {elevenMeta?.voices && elevenMeta.voices.length > 0 ? (
                    <select
                      id="el-voice-id"
                      value={preset.voiceId}
                      onChange={(e) =>
                        setPreset({
                          ...preset,
                          voiceId: e.target.value,
                          voiceIdVerified: true,
                        })
                      }
                      className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-2 text-[#EDF0F5]"
                    >
                      <option value="">اختر صوتاً متحققاً من حسابك...</option>
                      {elevenMeta.voices.map((v) => (
                        <option key={v.voiceId} value={v.voiceId}>
                          {v.name} ({v.voiceId})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="el-voice-id"
                      type="text"
                      placeholder="أدخل Voice ID الفعلي من ElevenLabs"
                      value={preset.voiceId}
                      onChange={(e) =>
                        setPreset({ ...preset, voiceId: e.target.value, voiceIdVerified: false })
                      }
                      className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-2 font-mono text-[#EDF0F5]"
                    />
                  )}
                </div>

                <div>
                  <label htmlFor="el-model-id" className="block text-[#8892A6] mb-1">
                    نموذج ElevenLabs (Model ID)
                  </label>
                  <select
                    id="el-model-id"
                    value={preset.modelId}
                    onChange={(e) => setPreset({ ...preset, modelId: e.target.value })}
                    className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-2 text-[#EDF0F5]"
                  >
                    {elevenMeta?.models && elevenMeta.models.length > 0 ? (
                      elevenMeta.models.map((m) => (
                        <option key={m.modelId} value={m.modelId}>
                          {m.name} ({m.modelId})
                        </option>
                      ))
                    ) : (
                      <>
                        <option value="eleven_multilingual_v2">Eleven Multilingual v2</option>
                        <option value="eleven_v3">Eleven v3 (يدعم Audio Tags)</option>
                        <option value="eleven_flash_v2_5">Eleven Flash v2.5</option>
                      </>
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#8892A6] mb-1 tabular-nums">
                      Stability ({preset.stability})
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={preset.stability}
                      onChange={(e) =>
                        setPreset({ ...preset, stability: Number(e.target.value) })
                      }
                      className="w-full accent-[#D99B38]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#8892A6] mb-1 tabular-nums">
                      Similarity Boost ({preset.similarityBoost})
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={preset.similarityBoost}
                      onChange={(e) =>
                        setPreset({ ...preset, similarityBoost: Number(e.target.value) })
                      }
                      className="w-full accent-[#D99B38]"
                    />
                  </div>
                </div>
              </>
            )}

            {preset.provider === "gemini" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="gem-tts-model" className="block text-[#8892A6] mb-1">
                    نموذج Gemini TTS
                  </label>
                  <select
                    id="gem-tts-model"
                    value={preset.modelId}
                    onChange={(e) => setPreset({ ...preset, modelId: e.target.value })}
                    className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-2 text-[#EDF0F5]"
                  >
                    <option value="gemini-3.8-flash-lite-tts">gemini-3.8-flash-lite-tts</option>
                    <option value="gemini-3.8-flash-tts">gemini-3.8-flash-tts</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="gem-tts-voice" className="block text-[#8892A6] mb-1">
                    الصوت المسبق (Prebuilt)
                  </label>
                  <select
                    id="gem-tts-voice"
                    value={preset.voiceId || "Sadaltager"}
                    onChange={(e) => setPreset({ ...preset, voiceId: e.target.value })}
                    className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-2 text-[#EDF0F5]"
                  >
                    <option value="Sadaltager">Sadaltager (راوي NOVEL STUDIO المعتمد)</option>
                    <option value="Charon">Charon (عميق ودافئ)</option>
                    <option value="Fenrir">Fenrir</option>
                    <option value="Puck">Puck</option>
                    <option value="Kore">Kore</option>
                    <option value="Zephyr">Zephyr</option>
                  </select>
                </div>
              </div>
            )}

            {/* Shared Speed, Pitch, 3kHz EQ controls */}
            <div className="grid grid-cols-3 gap-2 border-t border-[#1F2532] pt-3">
              <div>
                <label className="block text-[#8892A6] mb-1 tabular-nums">
                  السرعة ({preset.speakingSpeed}x)
                </label>
                <input
                  type="number"
                  step={0.02}
                  min={0.7}
                  max={1.3}
                  value={preset.speakingSpeed}
                  onChange={(e) =>
                    setPreset({ ...preset, speakingSpeed: Number(e.target.value) || 1 })
                  }
                  className="w-full rounded border border-[#252D3D] bg-[#0B0D11] px-2 py-1 font-mono text-xs text-[#EDF0F5]"
                />
              </div>
              <div>
                <label className="block text-[#8892A6] mb-1 tabular-nums">
                  النغمة ({preset.pitchSemitones} st)
                </label>
                <input
                  type="number"
                  step={0.5}
                  min={-6}
                  max={6}
                  value={preset.pitchSemitones}
                  onChange={(e) =>
                    setPreset({ ...preset, pitchSemitones: Number(e.target.value) })
                  }
                  className="w-full rounded border border-[#252D3D] bg-[#0B0D11] px-2 py-1 font-mono text-xs text-[#EDF0F5]"
                />
              </div>
              <div>
                <label className="block text-[#8892A6] mb-1 tabular-nums">
                  EQ 3kHz ({preset.eqGainDb} dB)
                </label>
                <input
                  type="number"
                  step={0.5}
                  min={-6}
                  max={6}
                  value={preset.eqGainDb}
                  onChange={(e) =>
                    setPreset({ ...preset, eqGainDb: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded border border-[#252D3D] bg-[#0B0D11] px-2 py-1 font-mono text-xs text-[#EDF0F5]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[#8892A6] mb-1">
                التوجيه الأدائي للراوي (Narration Direction)
              </label>
              <textarea
                rows={3}
                dir="auto"
                value={preset.voiceDirection}
                onChange={(e) => setPreset({ ...preset, voiceDirection: e.target.value })}
                className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] p-2.5 text-xs text-[#EDF0F5]"
              />
            </div>
          </div>
        </div>

        {/* Auditions (3 versions), SYS-04 Direction & Full Narration */}
        <div className="lg:col-span-7 space-y-5">
          {/* SYS-04 Voice Direction Card */}
          <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#EDF0F5]">
                  مخطط الأداء الصوتي وتوجيه الراوي (SYS-04)
                </h2>
                <p className="text-xs text-[#8892A6]">
                  توليد خريطة التوقفات والانفعالات وملاحظات النطق؛ وتُطبَّق إعدادات (-1.5 st, 1.12x, ~3 kHz) محلياً عبر معالج WAV.
                </p>
              </div>
              <button
                type="button"
                disabled={directionBusy}
                onClick={handleGenerateVoiceDirection}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D99B38]/60 bg-[#D99B38]/10 px-3.5 py-2 text-xs font-medium text-[#FBE6B8] hover:bg-[#D99B38]/20 disabled:opacity-40"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{directionBusy ? "جارٍ التحليل..." : "تجهيز توجيه الأداء (SYS-04)"}</span>
              </button>
            </div>

            {project.voiceData.directionPackage && (
              <div className="space-y-2 border-t border-[#1F2532] pt-3 text-xs">
                <div className="text-[#CBD3E1]">
                  <strong className="text-[#D99B38]">التوجيه العام: </strong>
                  {project.voiceData.directionPackage.styleInstructions}
                </div>
                {project.voiceData.directionPackage.segments.length > 0 && (
                  <div className="max-h-40 overflow-y-auto space-y-1.5">
                    {project.voiceData.directionPackage.segments.map((seg) => (
                      <div
                        key={seg.segmentId}
                        className="rounded border border-[#1F2532] bg-[#0B0D11] p-2 space-y-0.5"
                      >
                        <div className="flex items-center justify-between font-mono text-[11px] text-[#D99B38]">
                          <span>
                            {seg.segmentId} · {seg.emotionalState} ({seg.emotionalIntensity}/5)
                          </span>
                          <span className="text-[#8892A6]">{seg.speakingPace}</span>
                        </div>
                        <p className="text-[#EDF0F5]">{seg.exactScriptTextAr}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3 Auditions Panel */}
          <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#EDF0F5]">
                تجارب الأداء الصوتي ({project.voiceData.auditions.length}/3)
              </h2>
              <span className="text-xs text-[#8892A6]">
                اختبر النبرة والـ 3kHz EQ قبل توليد السكربت الكامل
              </span>
            </div>

            <textarea
              rows={2}
              aria-label="نص التجربة الصوتية"
              value={auditionText}
              onChange={(e) => setAuditionText(e.target.value)}
              className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] p-3 text-sm text-[#EDF0F5]"
            />

            <button
              type="button"
              disabled={busy || project.voiceData.auditions.length >= 3}
              onClick={handleGenerateAudition}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D99B38] px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C] disabled:opacity-40"
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{busy ? "جارٍ التوليد..." : "توليد تجربة صوتية"}</span>
            </button>

            {project.voiceData.auditions.length > 0 && (
              <div className="space-y-2 border-t border-[#1F2532] pt-3">
                {project.voiceData.auditions.map((aud) => (
                  <div
                    key={aud.id}
                    className={`rounded-lg border p-3 space-y-2 ${
                      aud.approved
                        ? "border-[#16A34A] bg-[#16A34A]/5"
                        : "border-[#1F2532] bg-[#0B0D11]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#EDF0F5]">
                        {aud.label} · {aud.provider} ({aud.model})
                      </span>
                      <span className="font-mono text-[#8892A6] tabular-nums">
                        {aud.durationSec}s · EQ {aud.eqGainDb}dB
                      </span>
                    </div>
                    {aud.processedWavUrl || aud.rawBase64 ? (
                      <audio
                        controls
                        src={
                          aud.processedWavUrl ||
                          `data:${aud.rawMimeType || "audio/wav"};base64,${aud.rawBase64}`
                        }
                        className="w-full h-9"
                      />
                    ) : (
                      <div className="text-xs text-[#8892A6]">
                        تم حفظ البيانات الوصفية للتجربة.
                      </div>
                    )}
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleApproveAudition(aud.id)}
                        className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs ${
                          aud.approved
                            ? "bg-[#16A34A] text-white"
                            : "border border-[#2A3244] text-[#CBD3E1]"
                        }`}
                      >
                        <Check className="h-3 w-3" />
                        <span>{aud.approved ? "صوت معتمد" : "اعتماد الصوت"}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Full Narration Production */}
          <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#EDF0F5]">
                  التعليق الصوتي الكامل للحلقة
                </h2>
                <p className="text-xs text-[#8892A6]">
                  لن يتم توليد الملف الكامل إلا بعد موافقتك. يمكنك أيضاً رفع ملف صوتي مسجل خارجياً.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateFullNarration}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D99B38] px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C] disabled:opacity-40"
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>توليد التعليق الكامل</span>
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2A3244] px-3 py-2 text-xs text-[#EDF0F5] hover:bg-[#1B212E]">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>رفع ملف صوتي</span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleManualAudioUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            {project.voiceData.finalAudio ? (
              <div className="rounded-xl border border-[#252D3D] bg-[#0B0D11] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="font-mono text-[#EDF0F5]">
                    {project.voiceData.finalAudio.filename}
                  </span>
                  <span className="text-[#8892A6]">
                    المدة الفعلية: {project.voiceData.finalAudio.durationSec}s ·{" "}
                    {project.voiceData.finalAudio.provider} / {project.voiceData.finalAudio.model}
                  </span>
                </div>

                {finalAudioSrc && (
                  <audio controls src={finalAudioSrc} className="w-full h-10" />
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    {finalAudioSrc && (
                      <a
                        href={finalAudioSrc}
                        download={project.voiceData.finalAudio.filename}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3244] px-3 py-1.5 text-xs text-[#CBD3E1] hover:bg-[#1B212E]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>تنزيل الصوت (WAV)</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={approveFinalVoice}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                        project.voiceData.status === "approved"
                          ? "bg-[#16A34A] text-white"
                          : "border border-[#16A34A]/60 text-[#34D399]"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>
                        {project.voiceData.status === "approved"
                          ? "تم اعتماد التعليق الصوتي"
                          : "اعتماد التعليق الصوتي"}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onNextStage}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D99B38]/15 border border-[#D99B38]/50 px-3.5 py-1.5 text-xs font-medium text-[#FBE6B8] hover:bg-[#D99B38]/25"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>تحليل الصوت وبناء التايم لاين</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-[#1F2532] bg-[#0B0D11] p-6 text-center text-xs text-[#8892A6]">
                لم يتم توليد أو رفع ملف التعليق الصوتي الكامل بعد.
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
