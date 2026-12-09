import { useEffect, useState } from "react";
import {
  InstructionKey,
  NovelProject,
  ProviderCapabilities,
  StageId,
  SystemInstructionDoc,
  VisualBible,
  VoicePreset,
} from "./types/studio";
import {
  loadWorkspaceState,
  saveWorkspaceState,
  StudioWorkspaceState,
} from "./utils/storage";
import { createProjectSnapshot } from "./utils/studioLogic";
import { exportWorkspaceBackupJson } from "./utils/exportPackage";
import { TopBar } from "./components/TopBar";
import { Sidebar } from "./components/Sidebar";
import { CreativeBiblePanel } from "./components/CreativeBiblePanel";
import { Stage01StoryInput } from "./components/Stage01StoryInput";
import { Stage02ScriptStudio } from "./components/Stage02ScriptStudio";
import { Stage03Storyboard } from "./components/Stage03Storyboard";
import { Stage04ImageGen } from "./components/Stage04ImageGen";
import { Stage05VoiceStudio } from "./components/Stage05VoiceStudio";
import { Stage06EditingTimeline } from "./components/Stage06EditingTimeline";
import { Stage07AnimationStudio } from "./components/Stage07AnimationStudio";
import { Stage08ProductionRoom } from "./components/Stage08ProductionRoom";
import {
  ConfirmGenerationModal,
  PendingPaidAction,
} from "./components/ConfirmGenerationModal";

export default function App() {
  const [workspace, setWorkspace] = useState<StudioWorkspaceState>(() =>
    loadWorkspaceState()
  );
  const [activeStage, setActiveStage] = useState<StageId>("story");
  const [capabilities, setCapabilities] = useState<ProviderCapabilities>({
    geminiConfigured: false,
    instinctConfigured: false,
    elevenlabsConfigured: false,
  });
  const [pendingAction, setPendingAction] = useState<PendingPaidAction | null>(
    null
  );
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Persist workspace to localStorage whenever state updates
  useEffect(() => {
    saveWorkspaceState(workspace);
  }, [workspace]);

  // Query server capabilities once on mount
  useEffect(() => {
    fetch("/api/capabilities")
      .then((r) => r.json())
      .then((data) => setCapabilities(data))
      .catch(() => {
        // leave default capabilities if server offline
      });
  }, []);

  const activeProject =
    workspace.projects.find((p) => p.id === workspace.activeProjectId) ||
    workspace.projects[0];

  const updateActiveProject = (updater: (prev: NovelProject) => NovelProject) => {
    setWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id ? updater(p) : p
      ),
    }));
  };

  const handleCreateProject = () => {
    const now = new Date().toISOString();
    const nextNum = workspace.projects.length + 1;
    const newProj: NovelProject = {
      id: `proj-${Date.now().toString(36)}`,
      createdAt: now,
      updatedAt: now,
      characterReferencesText: "",
      environmentReferencesText: "",
      storyInput: {
        projectTitle: `حلقة جديدة #${nextNum}`,
        novelTitle: "",
        author: "",
        format: "9:16 Vertical Storytelling (Reels / Shorts)",
        targetDuration: "60 ثانية",
        targetAudience: "جمهور السرد الروائي العربي",
        storySummary: "",
        mainConcept: "",
        importantCharacters: "",
        worldRules: "",
        mainConflict: "",
        importantLocations: "",
        confirmedFacts: "",
        spoilerRestrictions: "",
        researchNotes: "",
      },
      scriptData: {
        status: "draft",
        hookAlternatives: [],
        selectedHook: "",
        hookSelectionReason: "",
        script: "",
        narrationNotes: "",
        emotionalDelivery: "",
        estimatedDurationSec: 0,
        sceneDivisions: [],
        factualClaimsToVerify: [],
        spoilerAssessment: "",
        revisions: [],
      },
      storyboard: [],
      images: [],
      voiceData: {
        status: "draft",
        auditions: [],
      },
      timelineData: {
        status: "draft",
        finalAudioDurationSec: 0,
        finalVideoDurationSec: 0,
        alignmentMethodNote: "",
        masterTimeline: [],
        soundDesignPlan: "",
        animationPrompts: [],
        confirmationPoints: [],
      },
      animations: [],
      publishingNotes: "",
      costLog: [],
      promptSnapshot: createProjectSnapshot(
        workspace.visualBible,
        workspace.voicePreset,
        workspace.instructions
      ),
    };

    setWorkspace((prev) => ({
      ...prev,
      projects: [newProj, ...prev.projects],
      activeProjectId: newProj.id,
    }));
    setActiveStage("story");
  };

  const handleDeleteProject = (id: string) => {
    if (workspace.projects.length <= 1) return;
    setWorkspace((prev) => {
      const remaining = prev.projects.filter((p) => p.id !== id);
      return {
        ...prev,
        projects: remaining,
        activeProjectId:
          prev.activeProjectId === id ? remaining[0].id : prev.activeProjectId,
      };
    });
  };

  const handleUpdateInstruction = (
    key: InstructionKey,
    updated: SystemInstructionDoc
  ) => {
    setWorkspace((prev) => ({
      ...prev,
      instructions: {
        ...prev.instructions,
        [key]: updated,
      },
    }));
  };

  const handleUpdateVisualBible = (vb: VisualBible) => {
    setWorkspace((prev) => ({
      ...prev,
      visualBible: vb,
    }));
  };

  const handleUpdateVoicePreset = (preset: VoicePreset) => {
    setWorkspace((prev) => ({
      ...prev,
      voicePreset: preset,
    }));
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingAction) return;
    setConfirmBusy(true);
    try {
      await pendingAction.onConfirm();
    } finally {
      setConfirmBusy(false);
      setPendingAction(null);
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#0B0D11] text-[#EDF0F5] flex flex-col">
      <TopBar
        activeStage={activeStage}
        onSelectStage={setActiveStage}
        onExportBackup={() => exportWorkspaceBackupJson(workspace)}
        onCreateProject={handleCreateProject}
      />

      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row">
        <Sidebar
          projects={workspace.projects}
          activeProject={activeProject}
          activeStage={activeStage}
          capabilities={capabilities}
          onSelectProject={(id) =>
            setWorkspace((prev) => ({ ...prev, activeProjectId: id }))
          }
          onDeleteProject={handleDeleteProject}
          onSelectStage={setActiveStage}
        />

        <main id="workspace" className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          {activeStage === "bible" && (
            <CreativeBiblePanel
              instructions={workspace.instructions}
              visualBible={workspace.visualBible}
              onUpdateInstruction={handleUpdateInstruction}
              onUpdateVisualBible={handleUpdateVisualBible}
              onRestoreWorkspaceBackup={(restored) => setWorkspace(restored)}
              onExportWorkspaceBackup={() => exportWorkspaceBackupJson(workspace)}
            />
          )}

          {activeStage === "story" && (
            <Stage01StoryInput
              project={activeProject}
              onChangeStoryInput={(storyInput) =>
                updateActiveProject((p) => ({
                  ...p,
                  updatedAt: new Date().toISOString(),
                  storyInput,
                }))
              }
              onChangeRefs={(characterReferencesText, environmentReferencesText) =>
                updateActiveProject((p) => ({
                  ...p,
                  updatedAt: new Date().toISOString(),
                  characterReferencesText,
                  environmentReferencesText,
                }))
              }
              onNextStage={() => setActiveStage("script")}
            />
          )}

          {activeStage === "script" && (
            <Stage02ScriptStudio
              project={activeProject}
              globalRulesInstruction={workspace.instructions.globalRules}
              globalScriptInstruction={workspace.instructions.scriptWriting}
              globalVisualBible={workspace.visualBible}
              onUpdateProject={updateActiveProject}
              onNextStage={() => setActiveStage("storyboard")}
            />
          )}

          {activeStage === "storyboard" && (
            <Stage03Storyboard
              project={activeProject}
              globalRulesInstruction={workspace.instructions.globalRules}
              globalStoryboardInstruction={workspace.instructions.storyboardPlanning}
              globalVisualBible={workspace.visualBible}
              onUpdateProject={updateActiveProject}
              onGoToImageStage={() => setActiveStage("images")}
            />
          )}

          {activeStage === "images" && (
            <Stage04ImageGen
              project={activeProject}
              globalRulesInstruction={workspace.instructions.globalRules}
              globalImageQcInstruction={workspace.instructions.imageGeneration}
              globalVisualBible={workspace.visualBible}
              onUpdateProject={updateActiveProject}
              onRequestPaidConfirmation={(action) => setPendingAction(action)}
            />
          )}

          {activeStage === "voice" && (
            <Stage05VoiceStudio
              project={activeProject}
              globalVoicePreset={workspace.voicePreset}
              globalRulesInstruction={workspace.instructions.globalRules}
              globalVoiceInstruction={workspace.instructions.voiceoverGeneration}
              onUpdateVoicePreset={handleUpdateVoicePreset}
              onUpdateProject={updateActiveProject}
              onRequestPaidConfirmation={(action) => setPendingAction(action)}
              onNextStage={() => setActiveStage("timeline")}
            />
          )}

          {activeStage === "timeline" && (
            <Stage06EditingTimeline
              project={activeProject}
              globalRulesInstruction={workspace.instructions.globalRules}
              globalEditingInstruction={workspace.instructions.audioEditing}
              globalVisualBible={workspace.visualBible}
              onUpdateProject={updateActiveProject}
              onNextStage={() => setActiveStage("animation")}
            />
          )}

          {activeStage === "animation" && (
            <Stage07AnimationStudio
              project={activeProject}
              globalRulesInstruction={workspace.instructions.globalRules}
              globalAnimationInstruction={workspace.instructions.instinctAnimation}
              onUpdateProject={updateActiveProject}
              onRequestPaidConfirmation={(action) => setPendingAction(action)}
              onNextStage={() => setActiveStage("export")}
            />
          )}

          {activeStage === "export" && (
            <Stage08ProductionRoom
              project={activeProject}
              globalRulesInstruction={workspace.instructions.globalRules}
              globalQcInstruction={workspace.instructions.finalQualityControl}
              globalVisualBible={workspace.visualBible}
              onUpdateProject={updateActiveProject}
            />
          )}
        </main>
      </div>

      <ConfirmGenerationModal
        pending={
          pendingAction
            ? {
                ...pendingAction,
                onConfirm: handleConfirmPendingAction,
              }
            : null
        }
        busy={confirmBusy}
        onClose={() => {
          if (!confirmBusy) setPendingAction(null);
        }}
      />
    </div>
  );
}
