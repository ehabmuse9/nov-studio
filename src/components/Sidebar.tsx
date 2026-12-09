import React from "react";
import {
  BookOpen,
  Clapperboard,
  FileText,
  Film,
  Image as ImageIcon,
  Layers,
  Mic,
  PackageCheck,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { NovelProject, ProviderCapabilities, StageId } from "../types/studio";
import { calculateTotalCost } from "../utils/studioLogic";

interface SidebarProps {
  projects: NovelProject[];
  activeProject: NovelProject;
  activeStage: StageId;
  capabilities: ProviderCapabilities;
  onSelectProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onSelectStage: (stage: StageId) => void;
}

const STAGE_ITEMS: Array<{
  id: StageId;
  num: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "story", num: "01", label: "إدخال القصة", icon: BookOpen },
  { id: "script", num: "02", label: "السكربت السردي", icon: FileText },
  { id: "storyboard", num: "03", label: "الستوري بورد", icon: Layers },
  { id: "images", num: "04", label: "توليد الصور", icon: ImageIcon },
  { id: "voice", num: "05", label: "استوديو الصوت", icon: Mic },
  { id: "timeline", num: "06", label: "تايم لاين المونتاج", icon: Clapperboard },
  { id: "animation", num: "07", label: "التحريك (مجاني)", icon: Film },
  { id: "export", num: "08", label: "غرفة الإنتاج النهائية", icon: PackageCheck },
];

export const Sidebar: React.FC<SidebarProps> = ({
  projects,
  activeProject,
  activeStage,
  capabilities,
  onSelectProject,
  onDeleteProject,
  onSelectStage,
}) => {
  const getStageStatusText = (id: StageId): string => {
    switch (id) {
      case "story":
        return activeProject.storyInput.storySummary.trim() ? "جاهز" : "مطلوب";
      case "script":
        return activeProject.scriptData.status === "approved"
          ? "معتمد"
          : activeProject.scriptData.script
          ? "مسودة"
          : "فارغ";
      case "storyboard":
        return activeProject.storyboard.length > 0
          ? `${activeProject.storyboard.length} مشهد`
          : "فارغ";
      case "images":
        return activeProject.images.length > 0
          ? `${activeProject.images.filter((i) => i.status === "approved").length}/${activeProject.storyboard.length}`
          : "0 صورة";
      case "voice":
        return activeProject.voiceData.status === "approved"
          ? "معتمد"
          : activeProject.voiceData.auditions.length > 0
          ? "تجارب"
          : "غير جاهز";
      case "timeline":
        return activeProject.timelineData.masterTimeline.length > 0
          ? `${activeProject.timelineData.masterTimeline.length} مقطع`
          : "فارغ";
      case "animation":
        return activeProject.animations.length > 0
          ? `${activeProject.animations.length} لقطة`
          : "اختياري";
      case "export":
        return activeProject.qcReport ? "مفحوص" : "الحزمة";
      default:
        return "";
    }
  };

  const totalCost = calculateTotalCost(activeProject.costLog);

  return (
    <aside className="w-full lg:w-[270px] shrink-0 border-b lg:border-b-0 lg:border-l border-[#1F2532] bg-[#0F1218] p-4">
      <div className="space-y-6">
        {/* Project Selector */}
        <div>
          <label
            htmlFor="project-switcher"
            className="block text-xs font-medium text-[#8892A6] mb-2"
          >
            المشروع النشط ({projects.length})
          </label>
          <div className="flex items-center gap-2">
            <select
              id="project-switcher"
              value={activeProject.id}
              onChange={(e) => onSelectProject(e.target.value)}
              className="w-full rounded-lg border border-[#252D3D] bg-[#141923] px-3 py-2 text-sm text-[#EDF0F5] focus:border-[#D99B38] focus:outline-none"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.storyInput.projectTitle || "مشروع بدون عنوان"}
                </option>
              ))}
            </select>
            {projects.length > 1 && (
              <button
                type="button"
                onClick={() => onDeleteProject(activeProject.id)}
                aria-label={`حذف مشروع ${activeProject.storyInput.projectTitle}`}
                className="rounded-lg border border-[#252D3D] p-2 text-[#9AA4B8] hover:border-[#DC2626]/50 hover:text-[#F87171]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-[#8892A6] tabular-nums">
            <span>السكربت v{activeProject.promptSnapshot.instructionVersions.scriptWriting.version}</span>
            <span aria-hidden="true">·</span>
            <span>الهوية v{activeProject.promptSnapshot.visualBibleVersion}</span>
          </div>
        </div>

        {/* Pipeline Stages */}
        <nav aria-label="مراحل الإنتاج" className="space-y-1 border-t border-[#1F2532] pt-4">
          <div className="mb-2 text-xs font-medium text-[#8892A6]">خط الإنتاج</div>
          {STAGE_ITEMS.map((stage) => {
            const Icon = stage.icon;
            const isActive = activeStage === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => onSelectStage(stage.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-right text-sm transition-colors ${
                  isActive
                    ? "bg-[#1A202C] text-[#EDF0F5] font-semibold"
                    : "text-[#9AA4B8] hover:bg-[#141923] hover:text-[#EDF0F5]"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-[#D99B38]" : "text-[#6D778B]"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="font-mono text-xs text-[#6D778B] tabular-nums">
                    {stage.num}
                  </span>
                  <span className="truncate">{stage.label}</span>
                </span>
                <span className="text-xs text-[#8892A6] tabular-nums shrink-0">
                  {getStageStatusText(stage.id)}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Central Creative Bible Button */}
        <div className="border-t border-[#1F2532] pt-4">
          <button
            type="button"
            onClick={() => onSelectStage("bible")}
            className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
              activeStage === "bible"
                ? "border-[#D99B38] bg-[#D99B38]/10 text-[#FBE6B8] font-semibold"
                : "border-[#252D3D] bg-[#141923] text-[#CBD3E1] hover:border-[#3A455C]"
            }`}
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#D99B38]" aria-hidden="true" />
              <span>الكتاب الإبداعي والتعليمات</span>
            </span>
          </button>
        </div>

        {/* Provider Connection Summary (Factual, unboxed metadata) */}
        <div className="border-t border-[#1F2532] pt-4 text-xs text-[#8892A6] space-y-1.5">
          <div className="font-medium text-[#CBD3E1]">حالة الاتصال بالخادم</div>
          <div className="flex items-center justify-between">
            <span>Gemini API</span>
            <span className={capabilities.geminiConfigured ? "text-[#34D399]" : "text-[#F59E0B]"}>
              {capabilities.geminiConfigured ? "متصل على الخادم" : "غير مهيأ في Secrets"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>محركات الصور والفيديو</span>
            <span className={capabilities.freeMediaReady !== false ? "text-[#34D399]" : "text-[#9AA4B8]"}>
              {capabilities.freeMediaReady !== false ? "مجاني تماماً (0 رصيد)" : "جاهز"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>ElevenLabs (اختياري)</span>
            <span className={capabilities.elevenlabsConfigured ? "text-[#34D399]" : "text-[#9AA4B8]"}>
              {capabilities.elevenlabsConfigured ? "متصل على الخادم" : "Gemini TTS مجاني نشط"}
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-[#1F2532] pt-2 text-[#CBD3E1] tabular-nums">
            <span>إجمالي الرصيد المسجل</span>
            <span className="font-mono">{totalCost} رصيد</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
