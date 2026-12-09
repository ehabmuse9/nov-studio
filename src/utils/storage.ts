import {
  createDefaultSystemInstructions,
  createDefaultVisualBible,
  createDefaultVoicePreset,
  createSampleProject,
} from "../data/defaults";
import {
  InstructionKey,
  NovelProject,
  SystemInstructionDoc,
  VisualBible,
  VoicePreset,
} from "../types/studio";

const STORAGE_KEY = "novel_studio_v2_workspace";

export interface StudioWorkspaceState {
  schemaVersion: number;
  instructions: Record<InstructionKey, SystemInstructionDoc>;
  visualBible: VisualBible;
  voicePreset: VoicePreset;
  projects: NovelProject[];
  activeProjectId: string;
}

export function createInitialWorkspaceState(): StudioWorkspaceState {
  const instructions = createDefaultSystemInstructions();
  const visualBible = createDefaultVisualBible();
  const voicePreset = createDefaultVoicePreset();
  const sample = createSampleProject(visualBible, voicePreset, instructions);

  return {
    schemaVersion: 3,
    instructions,
    visualBible,
    voicePreset,
    projects: [sample],
    activeProjectId: sample.id,
  };
}

export function loadWorkspaceState(): StudioWorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialWorkspaceState();
      saveWorkspaceState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<StudioWorkspaceState>;
    const defaults = createInitialWorkspaceState();
    const mergedInstructions = { ...defaults.instructions };
    if (parsed.instructions) {
      (Object.keys(defaults.instructions) as InstructionKey[]).forEach((k) => {
        const saved = parsed.instructions?.[k];
        if (saved && saved.version > 1) {
          // Keep user-modified custom prompt versions
          mergedInstructions[k] = saved;
        } else if (saved && !saved.content.includes("SYS-0") && parsed.schemaVersion && parsed.schemaVersion < 3) {
          // Upgrade untouched legacy v1 defaults to the new SYS-00..SYS-07 suite
          mergedInstructions[k] = defaults.instructions[k];
        } else if (saved) {
          mergedInstructions[k] = {
            ...defaults.instructions[k],
            ...saved,
            defaultContent: defaults.instructions[k].defaultContent,
          };
        }
      });
    }

    const visualBible = parsed.visualBible ?? defaults.visualBible;
    const voicePreset =
      parsed.voicePreset && parsed.schemaVersion === 3
        ? parsed.voicePreset
        : defaults.voicePreset;

    const rawProjects =
      Array.isArray(parsed.projects) && parsed.projects.length > 0
        ? parsed.projects
        : defaults.projects;

    const projects = rawProjects.map((p) => ({
      ...p,
      promptSnapshot: {
        ...p.promptSnapshot,
        instructionVersions: {
          ...Object.fromEntries(
            (Object.keys(defaults.instructions) as InstructionKey[]).map((k) => [
              k,
              p.promptSnapshot?.instructionVersions?.[k] ?? {
                version: mergedInstructions[k].version,
                content: mergedInstructions[k].content,
              },
            ])
          ),
        } as Record<InstructionKey, { version: number; content: string }>,
      },
    }));

    const activeProjectId =
      parsed.activeProjectId && projects.some((p) => p.id === parsed.activeProjectId)
        ? parsed.activeProjectId
        : projects[0].id;

    return {
      schemaVersion: 3,
      instructions: mergedInstructions,
      visualBible,
      voicePreset,
      projects,
      activeProjectId,
    };
  } catch {
    return createInitialWorkspaceState();
  }
}

/**
 * Strips oversized inline audio/data URLs if localStorage quota is tight
 * so project text, settings, prompts, timelines, and metadata always save reliably.
 */
function sanitizeForLocalStorage(state: StudioWorkspaceState): StudioWorkspaceState {
  return {
    ...state,
    projects: state.projects.map((p) => ({
      ...p,
      voiceData: {
        ...p.voiceData,
        auditions: p.voiceData.auditions.map((a) => ({
          ...a,
          rawBase64:
            a.rawBase64 && a.rawBase64.length > 180000 ? undefined : a.rawBase64,
          processedWavUrl: a.processedWavUrl?.startsWith("blob:")
            ? undefined
            : a.processedWavUrl,
        })),
        finalAudio: p.voiceData.finalAudio
          ? {
              ...p.voiceData.finalAudio,
              audioBase64:
                p.voiceData.finalAudio.audioBase64 &&
                p.voiceData.finalAudio.audioBase64.length > 250000
                  ? undefined
                  : p.voiceData.finalAudio.audioBase64,
              audioUrl: p.voiceData.finalAudio.audioUrl?.startsWith("blob:")
                ? undefined
                : p.voiceData.finalAudio.audioUrl,
            }
          : undefined,
      },
      images: p.images.map((img) => ({
        ...img,
        resultUrl:
          img.resultUrl.startsWith("data:") && img.resultUrl.length > 250000
            ? ""
            : img.resultUrl,
      })),
    })),
  };
}

export function saveWorkspaceState(state: StudioWorkspaceState): { saved: boolean; trimmedMedia?: boolean } {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { saved: true };
  } catch {
    try {
      const compact = sanitizeForLocalStorage(state);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
      return { saved: true, trimmedMedia: true };
    } catch {
      return { saved: false };
    }
  }
}
