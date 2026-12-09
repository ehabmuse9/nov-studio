import React from "react";
import { StageId } from "../types/studio";

interface TopBarProps {
  activeStage: StageId;
  onSelectStage: (stage: StageId) => void;
  onExportBackup: () => void;
  onCreateProject: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeStage,
  onSelectStage,
  onExportBackup,
  onCreateProject,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-[#1F2532] bg-[#0B0D11]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
        <a
          href="#workspace"
          onClick={(e) => {
            e.preventDefault();
            onSelectStage("story");
          }}
          className="font-display text-lg font-bold tracking-tight text-[#EDF0F5] whitespace-nowrap shrink-0"
        >
          NOVEL STUDIO
        </a>

        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-[#9AA4B8]"
        >
          <button
            type="button"
            onClick={() => onSelectStage("story")}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#EDF0F5] ${
              activeStage !== "bible" && activeStage !== "export"
                ? "text-[#D99B38]"
                : ""
            }`}
          >
            مساحة الإنتاج
          </button>
          <button
            type="button"
            onClick={() => onSelectStage("bible")}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#EDF0F5] ${
              activeStage === "bible" ? "text-[#D99B38]" : ""
            }`}
          >
            الكتاب الإبداعي
          </button>
          <button
            type="button"
            onClick={() => onSelectStage("export")}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#EDF0F5] ${
              activeStage === "export" ? "text-[#D99B38]" : ""
            }`}
          >
            غرفة الإنتاج النهائية
          </button>
          <button
            type="button"
            onClick={onExportBackup}
            className="transition-colors whitespace-nowrap shrink-0 hover:text-[#EDF0F5]"
          >
            تصدير نسخة JSON
          </button>
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onCreateProject}
            className="rounded-lg bg-[#D99B38] px-4 py-2 text-xs font-semibold text-[#0B0D11] transition-colors hover:bg-[#E5AD4C] whitespace-nowrap shrink-0"
          >
            مشروع جديد
          </button>
        </div>
      </div>
    </header>
  );
};
