import React from "react";
import { ArrowLeft, Paperclip } from "lucide-react";
import { NovelProject, StoryInput } from "../types/studio";

interface Stage01StoryInputProps {
  project: NovelProject;
  onChangeStoryInput: (updated: StoryInput) => void;
  onChangeRefs: (charRefs: string, envRefs: string) => void;
  onNextStage: () => void;
}

export const Stage01StoryInput: React.FC<Stage01StoryInputProps> = ({
  project,
  onChangeStoryInput,
  onChangeRefs,
  onNextStage,
}) => {
  const s = project.storyInput;

  const updateField = <K extends keyof StoryInput>(key: K, value: StoryInput[K]) => {
    onChangeStoryInput({ ...s, [key]: value });
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onChangeStoryInput({
        ...s,
        attachmentName: file.name,
        attachmentText: typeof reader.result === "string" ? reader.result.slice(0, 15000) : "",
      });
    };
    reader.readAsText(file);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1F2532] pb-4">
        <div>
          <h1 className="text-2xl font-bold text-[#EDF0F5]">
            المرحلة 01 — إدخال مادة الرواية والحقائق
          </h1>
          <p className="mt-1 text-sm text-[#9AA4B8]">
            أدخل ملخص الرواية والحقائق المؤكدة ومحظورات الحرق. لن يخترع النظام أي أحداث غير مذكورة هنا.
          </p>
        </div>

        <button
          type="button"
          onClick={onNextStage}
          className="inline-flex items-center gap-2 rounded-lg bg-[#D99B38] px-4 py-2 text-xs font-semibold text-[#0B0D11] hover:bg-[#E5AD4C] whitespace-nowrap shrink-0"
        >
          <span>الانتقال لتوليد السكربت</span>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label htmlFor="story-project-title" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            عنوان المشروع / الحلقة
          </label>
          <input
            id="story-project-title"
            type="text"
            value={s.projectTitle}
            onChange={(e) => updateField("projectTitle", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] px-3 py-2 text-sm text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="story-novel-title" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            اسم الرواية
          </label>
          <input
            id="story-novel-title"
            type="text"
            value={s.novelTitle}
            onChange={(e) => updateField("novelTitle", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] px-3 py-2 text-sm text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="story-author" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            المؤلف
          </label>
          <input
            id="story-author"
            type="text"
            value={s.author}
            onChange={(e) => updateField("author", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] px-3 py-2 text-sm text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="story-format" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            الصيغة والأبعاد (Format)
          </label>
          <select
            id="story-format"
            value={s.format}
            onChange={(e) => updateField("format", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] px-3 py-2 text-sm text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          >
            <option value="9:16 Vertical Storytelling (Reels / Shorts)">
              9:16 طولي (Reels / Shorts / TikTok)
            </option>
            <option value="16:9 Widescreen YouTube">
              16:9 عرضي (YouTube)
            </option>
          </select>
        </div>

        <div>
          <label htmlFor="story-duration" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            المدة المستهدفة
          </label>
          <input
            id="story-duration"
            type="text"
            value={s.targetDuration}
            onChange={(e) => updateField("targetDuration", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] px-3 py-2 text-sm text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="story-audience" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            الجمهور المستهدف
          </label>
          <input
            id="story-audience"
            type="text"
            value={s.targetAudience}
            onChange={(e) => updateField("targetAudience", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] px-3 py-2 text-sm text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="story-summary" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            ملخص القصة (Story Summary)
          </label>
          <textarea
            id="story-summary"
            rows={4}
            value={s.storySummary}
            onChange={(e) => updateField("storySummary", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] p-3 text-sm leading-relaxed text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="story-concept" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            الفكرة الرئيسية / الخطاف الفكري (Main Concept)
          </label>
          <textarea
            id="story-concept"
            rows={4}
            value={s.mainConcept}
            onChange={(e) => updateField("mainConcept", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] p-3 text-sm leading-relaxed text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="story-characters" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            الشخصيات المهمة
          </label>
          <textarea
            id="story-characters"
            rows={3}
            value={s.importantCharacters}
            onChange={(e) => updateField("importantCharacters", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] p-3 text-sm leading-relaxed text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="story-world-rules" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            قوانين العالم (World Rules)
          </label>
          <textarea
            id="story-world-rules"
            rows={3}
            value={s.worldRules}
            onChange={(e) => updateField("worldRules", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] p-3 text-sm leading-relaxed text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="story-conflict" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            الصراع الرئيسي
          </label>
          <textarea
            id="story-conflict"
            rows={3}
            value={s.mainConflict}
            onChange={(e) => updateField("mainConflict", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] p-3 text-sm leading-relaxed text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="story-locations" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            الأماكن الرئيسية
          </label>
          <textarea
            id="story-locations"
            rows={3}
            value={s.importantLocations}
            onChange={(e) => updateField("importantLocations", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] p-3 text-sm leading-relaxed text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="story-facts" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            الحقائق المؤكدة من الرواية (Confirmed Facts)
          </label>
          <textarea
            id="story-facts"
            rows={4}
            value={s.confirmedFacts}
            onChange={(e) => updateField("confirmedFacts", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] p-3 text-sm leading-relaxed text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="story-spoilers" className="block text-xs font-medium text-[#FCA5A5] mb-1.5">
            محظورات حرق الأحداث (Spoiler Restrictions)
          </label>
          <textarea
            id="story-spoilers"
            rows={4}
            value={s.spoilerRestrictions}
            onChange={(e) => updateField("spoilerRestrictions", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] p-3 text-sm leading-relaxed text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[#1F2532] pt-5">
        <div>
          <label htmlFor="story-char-refs" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            مرجعيات الشخصيات المعتمدة لهذا المشروع
          </label>
          <textarea
            id="story-char-refs"
            rows={3}
            value={project.characterReferencesText}
            onChange={(e) =>
              onChangeRefs(e.target.value, project.environmentReferencesText)
            }
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] p-3 text-xs leading-relaxed text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="story-env-refs" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            مرجعيات البيئات المعتمدة لهذا المشروع
          </label>
          <textarea
            id="story-env-refs"
            rows={3}
            value={project.environmentReferencesText}
            onChange={(e) =>
              onChangeRefs(project.characterReferencesText, e.target.value)
            }
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] p-3 text-xs leading-relaxed text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label htmlFor="story-research" className="block text-xs font-medium text-[#CBD3E1] mb-1.5">
            ملاحظات البحث والإيقاع
          </label>
          <textarea
            id="story-research"
            rows={3}
            value={s.researchNotes}
            onChange={(e) => updateField("researchNotes", e.target.value)}
            className="w-full rounded-lg border border-[#252D3D] bg-[#12161E] p-3 text-sm leading-relaxed text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
          />
        </div>

        <div className="rounded-xl border border-[#222938] bg-[#12161E] p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-[#CBD3E1]">
              مرفق نصي اختياري (ملف ملخص أو اقتباسات)
            </div>
            <p className="mt-1 text-xs text-[#8892A6]">
              يدعم ملفات .txt و .md لإرفاق نصوص البحث مباشرة داخل المشروع.
            </p>
            {s.attachmentName && (
              <div className="mt-2 text-xs text-[#34D399]">
                مرفق: {s.attachmentName} ({s.attachmentText?.length ?? 0} حرف)
              </div>
            )}
          </div>
          <label className="mt-3 inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-[#2A3244] px-3 py-2 text-xs text-[#EDF0F5] hover:bg-[#1A202C]">
            <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
            <span>إرفاق ملف نصي</span>
            <input
              type="file"
              accept=".txt,.md,text/plain"
              onChange={handleFileAttach}
              className="sr-only"
            />
          </label>
        </div>
      </div>
    </section>
  );
};
