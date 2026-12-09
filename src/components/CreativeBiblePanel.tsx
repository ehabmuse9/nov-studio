import React, { useState } from "react";
import { Check, Play, RotateCcw, Save, Upload } from "lucide-react";
import {
  InstructionKey,
  SystemInstructionDoc,
  VisualBible,
  VisualReferenceAsset,
} from "../types/studio";
import {
  applyPromptUpdate,
  restoreDefaultVersion,
  restorePreviousVersion,
} from "../utils/studioLogic";
import { StudioWorkspaceState } from "../utils/storage";

interface CreativeBiblePanelProps {
  instructions: Record<InstructionKey, SystemInstructionDoc>;
  visualBible: VisualBible;
  onUpdateInstruction: (key: InstructionKey, updated: SystemInstructionDoc) => void;
  onUpdateVisualBible: (vb: VisualBible) => void;
  onRestoreWorkspaceBackup: (state: StudioWorkspaceState) => void;
  onExportWorkspaceBackup: () => void;
}

const INSTRUCTION_KEYS: InstructionKey[] = [
  "globalRules",
  "scriptWriting",
  "storyboardPlanning",
  "imageGeneration",
  "voiceoverGeneration",
  "audioEditing",
  "instinctAnimation",
  "finalQualityControl",
];

export const CreativeBiblePanel: React.FC<CreativeBiblePanelProps> = ({
  instructions,
  visualBible,
  onUpdateInstruction,
  onUpdateVisualBible,
  onRestoreWorkspaceBackup,
  onExportWorkspaceBackup,
}) => {
  const [tab, setTab] = useState<"instructions" | "visualBible" | "backup">("instructions");
  const [selectedKey, setSelectedKey] = useState<InstructionKey>("globalRules");
  const selectedDoc = instructions[selectedKey];

  const [draftText, setDraftText] = useState<string>(selectedDoc.content);
  const [draftActive, setDraftActive] = useState<boolean>(selectedDoc.active);
  const [testInput, setTestInput] = useState<string>(
    "اكتب فقرة اختبارية قصيرة بالعامية المصرية عن بطل يكتشف ساعة متوقفة في مكتبة قديمة."
  );
  const [testOutput, setTestOutput] = useState<string>("");
  const [testError, setTestError] = useState<string>("");
  const [testing, setTesting] = useState<boolean>(false);
  const [saveFeedback, setSaveFeedback] = useState<string>("");

  const [vbDraft, setVbDraft] = useState<VisualBible>(visualBible);
  const [newRefLabel, setNewRefLabel] = useState("");
  const [newRefCategory, setNewRefCategory] = useState<"style" | "character" | "environment">("character");
  const [newRefNotes, setNewRefNotes] = useState("");
  const [backupMessage, setBackupMessage] = useState("");

  const handleSelectKey = (key: InstructionKey) => {
    setSelectedKey(key);
    setDraftText(instructions[key].content);
    setDraftActive(instructions[key].active);
    setTestOutput("");
    setTestError("");
    setSaveFeedback("");
  };

  const handleSaveInstruction = () => {
    let next = applyPromptUpdate(selectedDoc, draftText, "حفظ تعديلات المستخدم");
    if (next.active !== draftActive) {
      next = { ...next, active: draftActive, lastModified: new Date().toISOString() };
    }
    onUpdateInstruction(selectedKey, next);
    setSaveFeedback(`تم حفظ الإصدار v${next.version}`);
    setTimeout(() => setSaveFeedback(""), 3000);
  };

  const handleRestorePrevious = () => {
    const next = restorePreviousVersion(selectedDoc);
    onUpdateInstruction(selectedKey, next);
    setDraftText(next.content);
    setSaveFeedback(`تمت استعادة النسخة السابقة (v${next.version})`);
    setTimeout(() => setSaveFeedback(""), 3000);
  };

  const handleRestoreDefault = () => {
    const next = restoreDefaultVersion(selectedDoc);
    onUpdateInstruction(selectedKey, next);
    setDraftText(next.content);
    setSaveFeedback(`تمت استعادة التعليمات الافتراضية (v${next.version})`);
    setTimeout(() => setSaveFeedback(""), 3000);
  };

  const handleTestPrompt = async () => {
    setTesting(true);
    setTestOutput("");
    setTestError("");
    try {
      const resp = await fetch("/api/gemini/test-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: draftText,
          testInput,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setTestError(data.error || "تعذر تنفيذ اختبار التعليمات.");
      } else {
        setTestOutput(data.output || "");
      }
    } catch (err) {
      setTestError(err instanceof Error ? err.message : "خطأ في الاتصال بالخادم.");
    } finally {
      setTesting(false);
    }
  };

  const handleSaveVisualBible = () => {
    const updated: VisualBible = {
      ...vbDraft,
      version: visualBible.version + 1,
      lastModified: new Date().toISOString(),
    };
    onUpdateVisualBible(updated);
    setVbDraft(updated);
    setSaveFeedback(`تم حفظ الكتاب البصري v${updated.version}`);
    setTimeout(() => setSaveFeedback(""), 3000);
  };

  const handleUploadVisualRef = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === "string" ? reader.result : "";
      if (!url) return;
      const item: VisualReferenceAsset = {
        id: `REF-${Date.now().toString().slice(-4)}`,
        label: newRefLabel.trim() || file.name,
        category: newRefCategory,
        url,
        notes: newRefNotes.trim() || "مرجع بصري مضاف يدوياً",
      };
      const updatedRefs = [...vbDraft.references, item];
      setVbDraft({ ...vbDraft, references: updatedRefs });
      setNewRefLabel("");
      setNewRefNotes("");
    };
    reader.readAsDataURL(file);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || "{}")) as StudioWorkspaceState;
        if (!parsed.projects || !parsed.instructions || !parsed.visualBible) {
          setBackupMessage("ملف النسخة الاحتياطية لا يحتوي على بنية NOVEL STUDIO صالحة.");
          return;
        }
        onRestoreWorkspaceBackup(parsed);
        setBackupMessage("تمت استعادة مساحة العمل بالكامل بنجاح.");
      } catch {
        setBackupMessage("فشل قراءة ملف JSON.");
      }
    };
    reader.readAsText(file);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1F2532] pb-5">
        <div>
          <h1 className="text-2xl font-bold text-[#EDF0F5]">
            الكتاب الإبداعي وتعليمات النظام الدائمة
          </h1>
          <p className="mt-1 text-sm text-[#9AA4B8]">
            تحكم مركزي في القواعد الدائمة (SYS-00) وتعليمات الوحدات الإنتاجية والهوية البصرية. تحتفظ المشاريع المعتمدة بنسخة محفوظة (Snapshot) من الإصدار المستخدم أثناء إنتاجها.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#141923] p-1 border border-[#222938]">
          <button
            type="button"
            onClick={() => setTab("instructions")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === "instructions"
                ? "bg-[#D99B38] text-[#0B0D11]"
                : "text-[#9AA4B8] hover:text-white"
            }`}
          >
            تعليمات النظام (٨)
          </button>
          <button
            type="button"
            onClick={() => setTab("visualBible")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === "visualBible"
                ? "bg-[#D99B38] text-[#0B0D11]"
                : "text-[#9AA4B8] hover:text-white"
            }`}
          >
            الكتاب البصري (Visual Bible)
          </button>
          <button
            type="button"
            onClick={() => setTab("backup")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === "backup"
                ? "bg-[#D99B38] text-[#0B0D11]"
                : "text-[#9AA4B8] hover:text-white"
            }`}
          >
            النسخ الاحتياطي والاستعادة
          </button>
        </div>
      </div>

      {tab === "instructions" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Instruction list */}
          <div className="lg:col-span-4 space-y-2">
            {INSTRUCTION_KEYS.map((key) => {
              const doc = instructions[key];
              const isSelected = key === selectedKey;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectKey(key)}
                  className={`w-full rounded-xl border p-3.5 text-right transition-colors ${
                    isSelected
                      ? "border-[#D99B38] bg-[#161B24]"
                      : "border-[#1F2532] bg-[#11151C] hover:border-[#2E374A]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[#EDF0F5]">
                      {doc.titleAr}
                    </span>
                    <span className="font-mono text-xs text-[#8892A6] tabular-nums">
                      v{doc.version}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-[#8892A6]">
                    <span>{doc.title}</span>
                    <span aria-hidden="true">·</span>
                    <span className={doc.active ? "text-[#34D399]" : "text-[#F87171]"}>
                      {doc.active ? "مفعّل" : "معطّل"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active instruction editor */}
          <div className="lg:col-span-8 rounded-xl border border-[#1F2532] bg-[#12161E] p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1F2532] pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#EDF0F5]">
                  {selectedDoc.titleAr} — {selectedDoc.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#9AA4B8]">
                  {selectedDoc.purpose}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#8892A6] tabular-nums">
                  <span>الإصدار: v{selectedDoc.version}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    آخر تعديل: {new Date(selectedDoc.lastModified).toLocaleString("ar-EG")}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>السجل: {selectedDoc.history.length} إصدارات</span>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#CBD3E1] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftActive}
                  onChange={(e) => setDraftActive(e.target.checked)}
                  className="h-4 w-4 accent-[#D99B38]"
                />
                <span>مفعّل في التوليد</span>
              </label>
            </div>

            {selectedKey === "globalRules" && (
              <div className="rounded-lg border border-[#D99B38]/40 bg-[#D99B38]/10 p-3 text-xs text-[#FBE6B8]">
                تُحقن وثيقة SYS-00 تلقائياً في بداية كل استدعاء للذكاء الاصطناعي عبر المراحل (02 إلى 08) لضمان ثبات الهوية البصرية 2.5D واقتصاد الحركة 80/20 وقواعد السرد.
              </div>
            )}

            <div>
              <label
                htmlFor="system-instruction-textarea"
                className="block text-xs font-medium text-[#CBD3E1] mb-2"
              >
                نص تعليمات النظام (System Instructions)
              </label>
              <textarea
                id="system-instruction-textarea"
                dir="auto"
                rows={14}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] p-3.5 font-mono text-xs leading-relaxed text-[#E2E8F0] focus:border-[#D99B38] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveInstruction}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D99B38] px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C] whitespace-nowrap shrink-0"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>حفظ التعديلات</span>
                </button>
                <button
                  type="button"
                  onClick={handleRestorePrevious}
                  disabled={selectedDoc.history.length < 2}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A3244] px-3 py-2 text-xs font-medium text-[#CBD3E1] hover:bg-[#1B212E] disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>استعادة النسخة السابقة</span>
                </button>
                <button
                  type="button"
                  onClick={handleRestoreDefault}
                  className="rounded-lg border border-[#2A3244] px-3 py-2 text-xs font-medium text-[#9AA4B8] hover:bg-[#1B212E] hover:text-white whitespace-nowrap shrink-0"
                >
                  استعادة الافتراضي
                </button>
              </div>
              {saveFeedback && (
                <span className="inline-flex items-center gap-1 text-xs text-[#34D399]">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  {saveFeedback}
                </span>
              )}
            </div>

            {/* Test Prompt area */}
            <div className="border-t border-[#1F2532] pt-4 space-y-3">
              <label htmlFor="test-prompt-input" className="block text-xs font-medium text-[#CBD3E1]">
                اختبار التعليمات مباشرة عبر Gemini (Test Prompt)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="test-prompt-input"
                  type="text"
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  className="flex-1 rounded-lg border border-[#252D3D] bg-[#0B0D11] px-3 py-2 text-xs text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleTestPrompt}
                  disabled={testing}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D99B38]/60 bg-[#D99B38]/10 px-4 py-2 text-xs font-medium text-[#FBE6B8] hover:bg-[#D99B38]/20 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{testing ? "جارٍ الاختبار..." : "اختبار التعليمات"}</span>
                </button>
              </div>

              {testError && (
                <div className="rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/10 p-3 text-xs text-[#FCA5A5]">
                  {testError}
                </div>
              )}
              {testOutput && (
                <div className="rounded-lg border border-[#252D3D] bg-[#0B0D11] p-3 text-xs leading-relaxed text-[#E2E8F0] whitespace-pre-wrap">
                  {testOutput}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "visualBible" && (
        <div className="space-y-6 rounded-xl border border-[#1F2532] bg-[#12161E] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1F2532] pb-4">
            <div>
              <h2 className="text-lg font-bold text-[#EDF0F5]">{vbDraft.identityName}</h2>
              <p className="text-xs text-[#8892A6] tabular-nums">
                الإصدار الدائم v{visualBible.version} · آخر تحديث{" "}
                {new Date(visualBible.lastModified).toLocaleDateString("ar-EG")}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {saveFeedback && (
                <span className="text-xs text-[#34D399]">{saveFeedback}</span>
              )}
              <button
                type="button"
                onClick={handleSaveVisualBible}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D99B38] px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C] whitespace-nowrap shrink-0"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>حفظ الكتاب البصري</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                ["artStyle", "الهوية الفنية (Painterly 2.5D Graphic Novel)"],
                ["colorPalette", "لوحة الألوان الدافئة / الباردة"],
                ["lightingRules", "قواعد الإضاءة والكياروسكورو"],
                ["characterConsistency", "ثبات الشخصيات"],
                ["environmentConsistency", "ثبات البيئات والأماكن"],
                ["cameraLanguage", "لغة الكاميرا"],
                ["compositionRules", "قواعد التكوين (9:16)"],
                ["animationPhilosophy", "فلسفة التحريك"],
                ["typographyRules", "قواعد النصوص والعناوين"],
                ["storytellingPersonality", "شخصية السرد المصري"],
              ] as Array<[keyof VisualBible, string]>
            ).map(([field, label]) => (
              <div key={field}>
                <label className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
                  {label}
                </label>
                <textarea
                  dir="auto"
                  rows={3}
                  value={String(vbDraft[field] ?? "")}
                  onChange={(e) =>
                    setVbDraft({ ...vbDraft, [field]: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#252D3D] bg-[#0B0D11] p-3 text-xs leading-relaxed text-[#E2E8F0] focus:border-[#D99B38] focus:outline-none"
                />
              </div>
            ))}
          </div>

          {/* Visual References Gallery */}
          <div className="border-t border-[#1F2532] pt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-[#EDF0F5]">
                المرجعيات البصرية المعتمدة ({vbDraft.references.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="اسم المرجع"
                  value={newRefLabel}
                  onChange={(e) => setNewRefLabel(e.target.value)}
                  className="rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-1.5 text-xs text-[#EDF0F5]"
                />
                <select
                  aria-label="تصنيف المرجع البصري"
                  value={newRefCategory}
                  onChange={(e) =>
                    setNewRefCategory(e.target.value as "style" | "character" | "environment")
                  }
                  className="rounded-lg border border-[#252D3D] bg-[#0B0D11] px-2.5 py-1.5 text-xs text-[#EDF0F5]"
                >
                  <option value="style">أسلوب بصري</option>
                  <option value="character">شخصية</option>
                  <option value="environment">بيئة</option>
                </select>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D99B38]/60 bg-[#D99B38]/10 px-3 py-1.5 text-xs font-medium text-[#FBE6B8] hover:bg-[#D99B38]/20">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>إضافة صورة مرجعية</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadVisualRef}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {vbDraft.references.map((ref) => (
                <div
                  key={ref.id}
                  className="overflow-hidden rounded-xl border border-[#222938] bg-[#0B0D11]"
                >
                  <div className="aspect-[9/12] w-full bg-[#141923] overflow-hidden">
                    <img
                      src={ref.url}
                      alt={ref.label}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-3 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[#D99B38]">{ref.id}</span>
                      <span className="text-[#8892A6]">{ref.category}</span>
                    </div>
                    <div className="text-xs font-semibold text-[#EDF0F5]">{ref.label}</div>
                    <p className="text-xs text-[#9AA4B8]">{ref.notes}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "backup" && (
        <div className="rounded-xl border border-[#1F2532] bg-[#12161E] p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#EDF0F5]">
            النسخ الاحتياطي المحلي (LocalStorage JSON)
          </h2>
          <p className="text-sm text-[#9AA4B8] leading-relaxed">
            جميع المشاريع وتعليمات النظام والكتاب البصري محفوظة محلياً في متصفحك بدون قاعدة بيانات خارجية. يمكنك تنزيل نسخة كاملة أو استعادتها في أي وقت.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onExportWorkspaceBackup}
              className="rounded-lg bg-[#D99B38] px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C]"
            >
              تنزيل نسخة احتياطية كاملة (JSON)
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2A3244] px-4 py-2 text-xs font-medium text-[#EDF0F5] hover:bg-[#1B212E]">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>استعادة من ملف JSON</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackup}
                className="sr-only"
              />
            </label>
          </div>
          {backupMessage && (
            <p className="text-xs text-[#34D399]">{backupMessage}</p>
          )}
        </div>
      )}
    </section>
  );
};
