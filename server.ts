import "dotenv/config";
import express, { Request, Response } from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import os from "os";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const INSTINCT_MCP_URL = "https://instinctai.org/api/mcp";
const ELEVENLABS_API_BASE = "https://api.elevenlabs.io/v1";

let cachedAiClient: GoogleGenAI | null = null;
let cachedTtsAiClient: GoogleGenAI | null = null;
let cachedAiKey = "";

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  if (!cachedAiClient || cachedAiKey !== key) {
    cachedAiKey = key;
    cachedAiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    cachedTtsAiClient = new GoogleGenAI({
      apiKey: key,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return cachedAiClient;
}

function getGeminiTtsClient(): GoogleGenAI | null {
  getGeminiClient();
  return cachedTtsAiClient;
}

interface McpRpcResponse<T = unknown> {
  jsonrpc?: string;
  id?: number | string;
  result?: T;
  error?: { code?: number; message?: string; data?: unknown };
}

async function callInstinctMcp<T = unknown>(
  method: string,
  params: Record<string, unknown> = {}
): Promise<T> {
  const apiKey = process.env.INSTINCT_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("INSTINCT_API_KEY_MISSING");
  }

  const response = await fetch(INSTINCT_MCP_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Date.now(),
      method,
      params,
    }),
  });

  const contentType = response.headers.get("content-type") || "";
  const rawText = await response.text();

  if (!response.ok) {
    throw new Error(
      `Instinct MCP HTTP ${response.status}: ${rawText.slice(0, 400)}`
    );
  }

  let parsed: McpRpcResponse<T> | null = null;

  if (contentType.includes("text/event-stream")) {
    // Parse SSE data lines and pick the last JSON-RPC payload with result or error
    const lines = rawText.split(/\r?\n/);
    for (const line of lines) {
      if (line.startsWith("data:")) {
        const jsonPart = line.slice(5).trim();
        if (!jsonPart || jsonPart === "[DONE]") continue;
        try {
          const obj = JSON.parse(jsonPart) as McpRpcResponse<T>;
          if (obj.result !== undefined || obj.error !== undefined) {
            parsed = obj;
          }
        } catch {
          // Ignore non-JSON SSE heartbeats
        }
      }
    }
  } else {
    parsed = JSON.parse(rawText) as McpRpcResponse<T>;
  }

  if (!parsed) {
    throw new Error("Invalid or empty response from Instinct MCP endpoint");
  }
  if (parsed.error) {
    throw new Error(
      parsed.error.message || `Instinct MCP error (${parsed.error.code})`
    );
  }

  return parsed.result as T;
}

function extractMcpToolPayload(result: unknown): unknown {
  if (!result || typeof result !== "object") return result;
  const r = result as {
    content?: Array<{ type?: string; text?: string }>;
    structuredContent?: unknown;
  };
  if (r.structuredContent !== undefined) return r.structuredContent;
  if (Array.isArray(r.content)) {
    const textChunk = r.content
      .filter((c) => c.type === "text" && typeof c.text === "string")
      .map((c) => c.text!)
      .join("\n")
      .trim();
    if (textChunk) {
      try {
        return JSON.parse(textChunk);
      } catch {
        return { text: textChunk };
      }
    }
  }
  return result;
}

async function withGeminiRetry<T>(
  fn: () => Promise<T>,
  retries = 2
): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes("503") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("high demand") ||
        msg.includes("ECONNRESET") ||
        msg.includes("ETIMEDOUT");
      if (!isTransient || attempt >= retries) {
        throw err;
      }
      const delayMs = 1500 * Math.pow(2, attempt);
      attempt += 1;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

function getReadableGeminiError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("GEMINI_API_KEY_MISSING")) {
    return {
      status: 503,
      code: "MISSING_API_KEY",
      message:
        "مفتاح GEMINI_API_KEY غير مهيأ على الخادم. يرجى إضافته في إعدادات الأسرار (Secrets) على الخادم ثم إعادة المحاولة.",
    };
  }
  if (
    raw.includes("503") ||
    raw.includes("UNAVAILABLE") ||
    raw.toLowerCase().includes("high demand")
  ) {
    return {
      status: 503,
      code: "SERVICE_UNAVAILABLE",
      message:
        "خدمة Gemini تشهد ضغطاً مؤقتاً حالياً (503). يرجى إعادة المحاولة خلال لحظات.",
    };
  }
  if (raw.includes("403") || raw.includes("PERMISSION_DENIED")) {
    return {
      status: 403,
      code: "PERMISSION_DENIED",
      message:
        "تم رفض الوصول من Gemini API (403). يرجى التحقق من صلاحية GEMINI_API_KEY في لوحة Secrets.",
    };
  }
  if (raw.includes("429") || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      code: "RESOURCE_EXHAUSTED",
      message:
        "تم تجاوز حد الحصة (429) لـ Gemini API. تحقق من مستوى الخطة أو أعد المحاولة لاحقاً.",
    };
  }
  if (raw.includes("404") || raw.includes("NOT_FOUND")) {
    return {
      status: 404,
      code: "MODEL_NOT_FOUND",
      message: `النموذج المطلوب غير متاح أو غير مدعوم: ${raw}`,
    };
  }
  return {
    status: 500,
    code: "GEMINI_ERROR",
    message: raw,
  };
}

function validateSafeModel(requested: unknown, allowed: string[], fallback: string): string {
  if (typeof requested === "string" && allowed.includes(requested)) {
    return requested;
  }
  return fallback;
}

function mergeSystemWithGlobalRules(
  stageInstruction: unknown,
  globalRules: unknown,
  fallback: string
): string {
  const stage =
    typeof stageInstruction === "string" && stageInstruction.trim()
      ? stageInstruction.trim()
      : fallback;
  const global =
    typeof globalRules === "string" && globalRules.trim()
      ? globalRules.trim()
      : "";
  if (!global) return stage;
  return `${global}\n\n====================\nACTIVE MODULE INSTRUCTIONS\n====================\n${stage}`;
}

async function resolveImageToBuffer(
  imageUrlOrDataUrl: string
): Promise<{ buffer: Buffer; mimeType: string }> {
  if (imageUrlOrDataUrl.startsWith("data:")) {
    const match = /^data:([^;]+);base64,(.+)$/.exec(imageUrlOrDataUrl);
    if (!match) throw new Error("صيغة الصورة المرفقة غير صالحة.");
    return {
      mimeType: match[1] || "image/png",
      buffer: Buffer.from(match[2], "base64"),
    };
  }
  if (imageUrlOrDataUrl.startsWith("/src/assets/")) {
    const safeRel = imageUrlOrDataUrl.replace(/^\/+/, "");
    const localPath = path.resolve(__dirname, safeRel);
    if (!localPath.startsWith(path.resolve(__dirname, "src", "assets"))) {
      throw new Error("مسار الصورة المحلي غير مصرح به.");
    }
    const buffer = fs.readFileSync(localPath);
    const ext = path.extname(localPath).toLowerCase();
    const mimeType =
      ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
    return { buffer, mimeType };
  }
  if (imageUrlOrDataUrl.startsWith("http://") || imageUrlOrDataUrl.startsWith("https://")) {
    const resp = await fetch(imageUrlOrDataUrl);
    if (!resp.ok) throw new Error(`تعذر تحميل الصورة من الرابط (${resp.status}).`);
    const mimeType = resp.headers.get("content-type") || "image/jpeg";
    const buffer = Buffer.from(await resp.arrayBuffer());
    return { buffer, mimeType };
  }
  throw new Error("مصدر الصورة غير مدعوم.");
}

async function callGradioSpaceEndpoint(
  spaceBaseUrl: string,
  endpointName: string,
  dataPayload: unknown[]
): Promise<unknown[]> {
  const hfToken = process.env.HF_TOKEN?.trim();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (hfToken) {
    headers.Authorization = `Bearer ${hfToken}`;
  }
  const submitResp = await fetch(`${spaceBaseUrl}/gradio_api/call/${endpointName}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ data: dataPayload }),
  });
  if (!submitResp.ok) {
    const txt = await submitResp.text();
    throw new Error(`Gradio Space HTTP ${submitResp.status}: ${txt.slice(0, 220)}`);
  }
  const { event_id } = (await submitResp.json()) as { event_id?: string };
  if (!event_id) {
    throw new Error("لم يرجع المحرك المجاني معرف مهمة (event_id).");
  }

  const sseResp = await fetch(
    `${spaceBaseUrl}/gradio_api/call/${endpointName}/${encodeURIComponent(event_id)}`,
    hfToken ? { headers: { Authorization: `Bearer ${hfToken}` } } : undefined
  );
  if (!sseResp.ok) {
    throw new Error(`تعذر استلام نتيجة التوليد (${sseResp.status}).`);
  }
  const sseText = await sseResp.text();
  const lines = sseText.split(/\r?\n/);
  let currentEvent = "";
  let lastData = "";
  for (const line of lines) {
    if (line.startsWith("event:")) {
      currentEvent = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      lastData = line.slice(5).trim();
    }
  }

  if (currentEvent === "error") {
    throw new Error(
      lastData && lastData !== "null"
        ? `خطأ من المحرك المجاني: ${lastData.slice(0, 220)}`
        : "المحرك المجاني مزدحم أو وصل للحد المؤقت على ZeroGPU. جرّب المحرك البديل أو التوليد المحلي 2.5D."
    );
  }
  if (!lastData || lastData === "null") {
    throw new Error("أرجع المحرك المجاني نتيجة فارغة.");
  }
  const parsed = JSON.parse(lastData) as unknown;
  return Array.isArray(parsed) ? parsed : [parsed];
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "35mb" }));

  // 1. Capabilities endpoint (booleans only — never exposes secret values)
  app.get("/api/capabilities", (_req: Request, res: Response) => {
    res.json({
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      instinctConfigured: Boolean(process.env.INSTINCT_API_KEY?.trim()),
      elevenlabsConfigured: Boolean(process.env.ELEVENLABS_API_KEY?.trim()),
      freeMediaReady: true,
      environment: process.env.NODE_ENV || "development",
      serverTime: new Date().toISOString(),
    });
  });

  // 2. Gemini: Test any System Instruction prompt
  app.post("/api/gemini/test-prompt", async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      if (!ai) throw new Error("GEMINI_API_KEY_MISSING");

      const { systemInstruction, testInput, model } = req.body ?? {};
      if (typeof systemInstruction !== "string" || !systemInstruction.trim()) {
        res.status(400).json({ error: "تعليمات النظام مطلوبة للاختبار." });
        return;
      }

      const selectedModel = validateSafeModel(
        model,
        ["gemini-4-hydrogen", "gemini-3.1-flash-lite", "gemini-4-neon"],
        "gemini-4-hydrogen"
      );

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: selectedModel,
          contents:
            typeof testInput === "string" && testInput.trim()
              ? testInput
              : "قدّم اختباراً سريعاً يثبت التزامك بهذه التعليمات في فقرة واحدة مركزة باللهجة المصرية أو بحسب المهمة المطلوبة.",
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );

      res.json({
        output: response.text ?? "",
        model: selectedModel,
      });
    } catch (err) {
      const parsed = getReadableGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  // 3. Gemini: Script Generation (Stage 02)
  app.post("/api/gemini/script", async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      if (!ai) throw new Error("GEMINI_API_KEY_MISSING");

      const {
        storyInput,
        visualBibleSummary,
        systemInstruction,
        globalRules,
        mode,
        existingScript,
        improvementNotes,
        model,
      } = req.body ?? {};

      if (!storyInput || typeof storyInput !== "object") {
        res.status(400).json({ error: "بيانات القصة غير صالحة." });
        return;
      }

      const selectedModel = validateSafeModel(
        model,
        ["gemini-4-hydrogen", "gemini-4-neon"],
        "gemini-4-hydrogen"
      );

      const userPromptParts = [
        `NOVEL PROJECT BRIEF:`,
        `- Project Title: ${storyInput.projectTitle || ""}`,
        `- Novel Title: ${storyInput.novelTitle || ""}`,
        `- Author: ${storyInput.author || ""}`,
        `- Format: ${storyInput.format || "9:16 Vertical Storytelling"}`,
        `- Target Duration: ${storyInput.targetDuration || "60-90 seconds"}`,
        `- Target Audience: ${storyInput.targetAudience || "Arabic storytelling video audience"}`,
        `- Story Summary: ${storyInput.storySummary || ""}`,
        `- Main Concept: ${storyInput.mainConcept || ""}`,
        `- Important Characters: ${storyInput.importantCharacters || ""}`,
        `- World Rules: ${storyInput.worldRules || ""}`,
        `- Main Conflict: ${storyInput.mainConflict || ""}`,
        `- Important Locations: ${storyInput.importantLocations || ""}`,
        `- Confirmed Facts (DO NOT INVENT BEYOND THESE): ${storyInput.confirmedFacts || ""}`,
        `- Spoiler Restrictions (STRICTLY PROHIBITED): ${storyInput.spoilerRestrictions || ""}`,
        `- Research Notes: ${storyInput.researchNotes || ""}`,
        visualBibleSummary ? `\nAPPROVED VISUAL BIBLE IDENTITY:\n${visualBibleSummary}` : "",
      ];

      if (mode === "improve" && existingScript) {
        userPromptParts.push(
          `\nEXISTING DRAFT SCRIPT TO IMPROVE:\n${existingScript}`,
          `\nUSER IMPROVEMENT DIRECTION:\n${improvementNotes || "Strengthen spoken Egyptian Arabic natural flow, tighten pacing, and sharpen hooks while preserving all facts."}`
        );
      } else if (mode === "regenerate") {
        userPromptParts.push(
          `\nDIRECTION: Generate a fresh creative approach and three new hooks different from previous drafts, strictly obeying all confirmed facts and spoiler rules.`
        );
      }

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: selectedModel,
          contents: userPromptParts.filter(Boolean).join("\n"),
          config: {
            thinkingConfig: {
              thinkingLevel:
                selectedModel === "gemini-4-neon"
                  ? ThinkingLevel.MEDIUM
                  : ThinkingLevel.LOW,
            },
            systemInstruction: mergeSystemWithGlobalRules(
              systemInstruction,
              globalRules,
              "You are the permanent Egyptian Arabic storytelling screenwriter of NOVEL STUDIO."
            ),
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                hookAlternatives: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      hookText: { type: Type.STRING },
                      angle: { type: Type.STRING },
                      isRecommended: { type: Type.BOOLEAN },
                      reason: { type: Type.STRING },
                    },
                  },
                },
                selectedHook: { type: Type.STRING },
                hookSelectionReason: { type: Type.STRING },
                script: { type: Type.STRING },
                narrationNotes: { type: Type.STRING },
                emotionalDelivery: { type: Type.STRING },
                estimatedDurationSec: { type: Type.NUMBER },
                sceneDivisions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      divisionId: { type: Type.STRING },
                      label: { type: Type.STRING },
                      narrationText: { type: Type.STRING },
                      estimatedDurationSec: { type: Type.NUMBER },
                      emotionalTone: { type: Type.STRING },
                    },
                  },
                },
                factualClaimsToVerify: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                spoilerAssessment: { type: Type.STRING },
              },
            },
          },
        })
      );

      const rawJson = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawJson);
      res.json({ result: parsed, model: selectedModel });
    } catch (err) {
      const parsed = getReadableGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  // 4. Gemini: Storyboard & Shot Generator (Stage 03)
  app.post("/api/gemini/storyboard", async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      if (!ai) throw new Error("GEMINI_API_KEY_MISSING");

      const {
        approvedScript,
        visualBible,
        characterRefs,
        environmentRefs,
        systemInstruction,
        globalRules,
        outputFormat,
        targetDuration,
        singleSceneContext,
        improvementInstruction,
        model,
      } = req.body ?? {};

      if (typeof approvedScript !== "string" || !approvedScript.trim()) {
        res.status(400).json({ error: "يجب اعتماد السكربت أولاً قبل توليد الستوري بورد." });
        return;
      }

      const selectedModel = validateSafeModel(
        model,
        ["gemini-4-hydrogen", "gemini-4-neon"],
        "gemini-4-hydrogen"
      );

      const promptLines = [
        `OUTPUT FORMAT: ${outputFormat || "9:16 Vertical"}`,
        `TARGET DURATION: ${targetDuration || "60-90 seconds"}`,
        `\nAPPROVED VISUAL BIBLE:\n${JSON.stringify(visualBible ?? {}, null, 2)}`,
        characterRefs ? `\nAPPROVED CHARACTER REFERENCES:\n${characterRefs}` : "",
        environmentRefs ? `\nAPPROVED ENVIRONMENT REFERENCES:\n${environmentRefs}` : "",
        `\nAPPROVED SCRIPT:\n${approvedScript}`,
      ];

      if (singleSceneContext) {
        promptLines.push(
          `\nTASK: Regenerate or improve ONLY this single scene while maintaining total continuity with the script and Visual Bible:`,
          JSON.stringify(singleSceneContext, null, 2),
          improvementInstruction
            ? `IMPROVEMENT REQUEST: ${improvementInstruction}`
            : ""
        );
      }

      const sceneObjectSchema = {
        type: Type.OBJECT,
        properties: {
          sceneId: { type: Type.STRING },
          narrationSegment: { type: Type.STRING },
          estimatedDurationSec: { type: Type.NUMBER },
          narrativePurpose: { type: Type.STRING },
          visualDescription: { type: Type.STRING },
          characterIdentity: { type: Type.STRING },
          characterPosition: { type: Type.STRING },
          environment: { type: Type.STRING },
          composition: { type: Type.STRING },
          cameraAngle: { type: Type.STRING },
          lighting: { type: Type.STRING },
          colorPalette: { type: Type.STRING },
          imagePrompt: { type: Type.STRING },
          referenceAssetsRequired: { type: Type.STRING },
          intendedMovement: { type: Type.STRING },
          animationRequirements: { type: Type.STRING },
          soundEffects: { type: Type.STRING },
          subtitleText: { type: Type.STRING },
          productionMethod: { type: Type.STRING },
        },
      };

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: selectedModel,
          contents: promptLines.filter(Boolean).join("\n"),
          config: {
            thinkingConfig: {
              thinkingLevel:
                selectedModel === "gemini-4-neon"
                  ? ThinkingLevel.MEDIUM
                  : ThinkingLevel.LOW,
            },
            systemInstruction: mergeSystemWithGlobalRules(
              systemInstruction,
              globalRules,
              "You are the permanent Animation Director and Storyboard Artist of NOVEL STUDIO."
            ),
            responseMimeType: "application/json",
            responseSchema: singleSceneContext
              ? sceneObjectSchema
              : {
                  type: Type.OBJECT,
                  properties: {
                    scenes: {
                      type: Type.ARRAY,
                      items: sceneObjectSchema,
                    },
                  },
                },
          },
        })
      );

      const rawJson = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawJson);
      res.json({ result: parsed, model: selectedModel });
    } catch (err) {
      const parsed = getReadableGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  // 5. Gemini: Audio-Based Editing Director (Stage 06)
  app.post("/api/gemini/timeline", async (req: Request, res: Response) => {
    let uploadedFileName: string | null = null;
    let tempFilePath: string | null = null;
    try {
      const ai = getGeminiClient();
      if (!ai) throw new Error("GEMINI_API_KEY_MISSING");

      const {
        audioBase64,
        audioMimeType,
        audioDurationSec,
        approvedScript,
        storyboard,
        approvedImages,
        visualBible,
        systemInstruction,
        globalRules,
        platform,
        aspectRatio,
        model,
      } = req.body ?? {};

      if (typeof audioBase64 !== "string" || !audioBase64.trim()) {
        res.status(400).json({ error: "ملف الصوت الفعلي للتعليق الصوتي مطلوب لتحليل التوقيت." });
        return;
      }

      const selectedModel = validateSafeModel(
        model,
        ["gemini-4-hydrogen", "gemini-4-neon"],
        "gemini-4-hydrogen"
      );

      const cleanBase64 = audioBase64.includes(",")
        ? audioBase64.split(",")[1]
        : audioBase64;
      const mimeType =
        typeof audioMimeType === "string" && audioMimeType.startsWith("audio/")
          ? audioMimeType
          : "audio/wav";
      const audioBuffer = Buffer.from(cleanBase64, "base64");

      let audioContentPart: Record<string, unknown>;

      // If larger than 12MB, upload via Gemini Files API; otherwise pass inlineData directly
      if (audioBuffer.length > 12 * 1024 * 1024) {
        const ext = mimeType.includes("mpeg") || mimeType.includes("mp3") ? "mp3" : "wav";
        tempFilePath = path.join(os.tmpdir(), `novel-studio-audio-${Date.now()}.${ext}`);
        fs.writeFileSync(tempFilePath, audioBuffer);
        const uploaded = await ai.files.upload({
          file: tempFilePath,
          config: { mimeType },
        });
        uploadedFileName = uploaded.name ?? null;
        audioContentPart = {
          fileData: {
            fileUri: uploaded.uri,
            mimeType: uploaded.mimeType || mimeType,
          },
        };
      } else {
        audioContentPart = {
          inlineData: {
            mimeType,
            data: cleanBase64,
          },
        };
      }

      const contextText = [
        `ACTUAL MEASURED AUDIO DURATION (SECONDS): ${Number(audioDurationSec || 0).toFixed(3)}`,
        `TARGET PLATFORM & ASPECT RATIO: ${platform || "Shorts / Reels / TikTok"} (${aspectRatio || "9:16"})`,
        `\nAPPROVED FINAL SCRIPT:\n${approvedScript || ""}`,
        `\nAPPROVED STORYBOARD SCENES:\n${JSON.stringify(storyboard ?? [], null, 2)}`,
        `\nAPPROVED IMAGE ASSETS:\n${JSON.stringify(approvedImages ?? [], null, 2)}`,
        `\nVISUAL BIBLE:\n${JSON.stringify(visualBible ?? {}, null, 2)}`,
        `\nCRITICAL REQUIREMENT: Listen to the attached voiceover audio carefully. The first segment must start at 0.000s and the final segment must end at the exact total audio duration (${Number(audioDurationSec || 0).toFixed(3)}s) with zero gaps or overlaps. Return millisecond-accurate timestamps.`,
      ].join("\n");

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: selectedModel,
          contents: {
            parts: [audioContentPart, { text: contextText }],
          },
          config: {
            thinkingConfig: {
              thinkingLevel:
                selectedModel === "gemini-4-neon"
                  ? ThinkingLevel.MEDIUM
                  : ThinkingLevel.LOW,
            },
            systemInstruction: mergeSystemWithGlobalRules(
              systemInstruction,
              globalRules,
              "You are the permanent Senior Film Editor, Animation Director, and Sound Synchronization Specialist of NOVEL STUDIO."
            ),
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                finalAudioDurationSec: { type: Type.NUMBER },
                finalVideoDurationSec: { type: Type.NUMBER },
                timingPrecision: { type: Type.STRING },
                confidenceLevel: { type: Type.NUMBER },
                alignmentMethodNote: { type: Type.STRING },
                audioEventMarkers: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      timeSec: { type: Type.NUMBER },
                      type: { type: Type.STRING },
                      note: { type: Type.STRING },
                    },
                  },
                },
                masterTimeline: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      segmentId: { type: Type.STRING },
                      startTimeSec: { type: Type.NUMBER },
                      endTimeSec: { type: Type.NUMBER },
                      durationSec: { type: Type.NUMBER },
                      sceneId: { type: Type.STRING },
                      narrationSegment: { type: Type.STRING },
                      imageAssetId: { type: Type.STRING },
                      isAnimated: { type: Type.BOOLEAN },
                      animationClassification: { type: Type.STRING },
                      cameraMovement: { type: Type.STRING },
                      subjectMovement: { type: Type.STRING },
                      environmentalMovement: { type: Type.STRING },
                      animationIntensity: { type: Type.STRING },
                      subtitleText: { type: Type.STRING },
                      backgroundMusicBehavior: { type: Type.STRING },
                      soundEffects: { type: Type.STRING },
                      transitionType: { type: Type.STRING },
                      editingNotes: { type: Type.STRING },
                    },
                  },
                },
                soundDesignPlan: { type: Type.STRING },
                capcutReadyInstructions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                animationPrompts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      sceneId: { type: Type.STRING },
                      prompt: { type: Type.STRING },
                      durationSec: { type: Type.NUMBER },
                    },
                  },
                },
                confirmationPoints: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
            },
          },
        })
      );

      const rawJson = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawJson);
      res.json({ result: parsed, model: selectedModel });
    } catch (err) {
      const parsed = getReadableGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    } finally {
      if (tempFilePath && fs.existsSync(tempFilePath)) {
        try {
          fs.unlinkSync(tempFilePath);
        } catch {
          // ignore cleanup error
        }
      }
      if (uploadedFileName) {
        try {
          const ai = getGeminiClient();
          await ai?.files.delete({ name: uploadedFileName });
        } catch {
          // ignore cleanup error
        }
      }
    }
  });

  // 6. Gemini: Final Quality Control (using Instruction #7 + SYS-00)
  app.post("/api/gemini/qc", async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      if (!ai) throw new Error("GEMINI_API_KEY_MISSING");

      const { projectSummary, systemInstruction, globalRules, visualBible, model } = req.body ?? {};
      const selectedModel = validateSafeModel(
        model,
        ["gemini-4-hydrogen", "gemini-4-neon"],
        "gemini-4-hydrogen"
      );

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: selectedModel,
          contents: `Perform Final Quality Control audit on this NOVEL STUDIO production package:\n\nVISUAL BIBLE:\n${JSON.stringify(visualBible ?? {}, null, 2)}\n\nPROJECT PACKAGE:\n${JSON.stringify(projectSummary ?? {}, null, 2)}`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: mergeSystemWithGlobalRules(
              systemInstruction,
              globalRules,
              "You are the permanent Final Quality Control Director of NOVEL STUDIO."
            ),
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallReadiness: { type: Type.STRING },
                summary: { type: Type.STRING },
                checks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      area: { type: Type.STRING },
                      status: { type: Type.STRING },
                      finding: { type: Type.STRING },
                      recommendation: { type: Type.STRING },
                    },
                  },
                },
                publishingChecklist: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
            },
          },
        })
      );

      res.json({ result: JSON.parse((response.text ?? "{}").trim()), model: selectedModel });
    } catch (err) {
      const parsed = getReadableGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  // 6b. Gemini: SYS-03 Image & Visual Quality Director
  app.post("/api/gemini/image-qc", async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      if (!ai) throw new Error("GEMINI_API_KEY_MISSING");

      const {
        imageUrl,
        sceneSpec,
        visualBible,
        characterRefs,
        environmentRefs,
        systemInstruction,
        globalRules,
        model,
      } = req.body ?? {};

      if (typeof imageUrl !== "string" || !imageUrl.trim()) {
        res.status(400).json({ error: "صورة المشهد مطلوبة لفحص الجودة البصرية." });
        return;
      }

      const selectedModel = validateSafeModel(
        model,
        ["gemini-4-hydrogen", "gemini-4-neon"],
        "gemini-4-hydrogen"
      );

      const { buffer, mimeType } = await resolveImageToBuffer(imageUrl.trim());
      const imagePart = {
        inlineData: {
          mimeType,
          data: buffer.toString("base64"),
        },
      };

      const inspectionPrompt = [
        `Inspect this candidate keyframe image against the NOVEL STUDIO Visual Bible and Scene Specification.`,
        `\nSCENE SPECIFICATION:\n${JSON.stringify(sceneSpec ?? {}, null, 2)}`,
        `\nVISUAL BIBLE:\n${JSON.stringify(visualBible ?? {}, null, 2)}`,
        characterRefs ? `\nCHARACTER REFERENCES:\n${characterRefs}` : "",
        environmentRefs ? `\nENVIRONMENT REFERENCES:\n${environmentRefs}` : "",
        `\nEvaluate all 12 mandatory checklist points. If any major artifact, murky darkness, baked-in text, or continuity drift exists, return approval_status: "NEEDS REVISION" with a complete revised_image_prompt_en.`,
      ]
        .filter(Boolean)
        .join("\n");

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: selectedModel,
          contents: { parts: [imagePart, { text: inspectionPrompt }] },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: mergeSystemWithGlobalRules(
              systemInstruction,
              globalRules,
              "You are the Animation Art Director and Continuity Supervisor (SYS-03) for NOVEL STUDIO."
            ),
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                approval_status: { type: Type.STRING },
                scores: {
                  type: Type.OBJECT,
                  properties: {
                    overall_quality_score: { type: Type.NUMBER },
                    style_consistency_score: { type: Type.NUMBER },
                    character_consistency_score: { type: Type.NUMBER },
                    scene_accuracy_score: { type: Type.NUMBER },
                  },
                },
                checklist_flags: {
                  type: Type.OBJECT,
                  properties: {
                    subtitle_safe_area_ok: { type: Type.BOOLEAN },
                    animation_ready_ok: { type: Type.BOOLEAN },
                    artifact_free: { type: Type.BOOLEAN },
                  },
                },
                detected_defects: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      area: { type: Type.STRING },
                      severity: { type: Type.STRING },
                      description: { type: Type.STRING },
                    },
                  },
                },
                specific_correction_instructions: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                revised_image_prompt_en: { type: Type.STRING },
              },
            },
          },
        })
      );

      res.json({ result: JSON.parse((response.text ?? "{}").trim()), model: selectedModel });
    } catch (err) {
      const parsed = getReadableGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  // 6c. Gemini: SYS-04 Sadaltager Voice & Emotional Performance Director
  app.post("/api/gemini/voice-direction", async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      if (!ai) throw new Error("GEMINI_API_KEY_MISSING");

      const {
        approvedScript,
        selectedProvider,
        configuredVoiceId,
        capabilityFlags,
        systemInstruction,
        globalRules,
        model,
      } = req.body ?? {};

      if (typeof approvedScript !== "string" || !approvedScript.trim()) {
        res.status(400).json({ error: "السكربت السردي مطلوب لتجهيز التوجيه الصوتي." });
        return;
      }

      const selectedModel = validateSafeModel(
        model,
        ["gemini-4-hydrogen", "gemini-4-neon"],
        "gemini-4-hydrogen"
      );

      const prompt = [
        `SELECTED_TTS_PROVIDER: ${selectedProvider || "GEMINI_3_8_FLASH_TTS"}`,
        `CONFIGURED_VOICE_ID: ${configuredVoiceId || "Sadaltager"}`,
        `PROVIDER_CAPABILITY_FLAGS: ${JSON.stringify(capabilityFlags ?? {})}`,
        `\nAPPROVED_SCRIPT_AR:\n${approvedScript}`,
      ].join("\n");

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: selectedModel,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: mergeSystemWithGlobalRules(
              systemInstruction,
              globalRules,
              "You are the Sadaltager Voice and Emotional Performance Director (SYS-04) of NOVEL STUDIO."
            ),
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                selected_provider: { type: Type.STRING },
                configured_voice_id: { type: Type.STRING },
                A_complete_narration_text_ar: { type: Type.STRING },
                B_emotional_performance_map: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      segment_id: { type: Type.STRING },
                      exact_script_text_ar: { type: Type.STRING },
                      emotional_state: { type: Type.STRING },
                      emotional_intensity_1_to_5: { type: Type.NUMBER },
                      vocal_delivery: { type: Type.STRING },
                      speaking_pace: { type: Type.STRING },
                      pitch_intention: { type: Type.STRING },
                      emphasis_words_ar: { type: Type.ARRAY, items: { type: Type.STRING } },
                      tts_style_instructions_en: { type: Type.STRING },
                    },
                  },
                },
                C_tts_ready_segments: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      segment_id: { type: Type.STRING },
                      provider_payload_text: { type: Type.STRING },
                      provider_style_field: { type: Type.STRING },
                    },
                  },
                },
                D_provider_specific_style_instructions: { type: Type.STRING },
                E_provider_specific_inline_tags_used: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                G_pronunciation_notes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      word: { type: Type.STRING },
                      guidance: { type: Type.STRING },
                    },
                  },
                },
                J_confidence_warnings: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
            },
          },
        })
      );

      res.json({ result: JSON.parse((response.text ?? "{}").trim()), model: selectedModel });
    } catch (err) {
      const parsed = getReadableGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  // 6d. Gemini: SYS-06 Animation Clip Request Builder
  app.post("/api/gemini/animation-package", async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      if (!ai) throw new Error("GEMINI_API_KEY_MISSING");

      const {
        sceneSpec,
        narrationContext,
        timelineDurationSec,
        aspectRatio,
        systemInstruction,
        globalRules,
        modelCaps,
        model,
      } = req.body ?? {};

      const selectedModel = validateSafeModel(
        model,
        ["gemini-4-hydrogen", "gemini-4-neon"],
        "gemini-4-hydrogen"
      );

      const prompt = [
        `Build a single-clip SYS-06 Animation Package for this approved scene:`,
        `ASPECT_RATIO: ${aspectRatio || "9:16"}`,
        `TIMELINE_DURATION_SEC: ${Number(timelineDurationSec || 4)}`,
        `NARRATION_CONTEXT: ${narrationContext || ""}`,
        `VIDEO_ENGINE_CAPS: ${JSON.stringify(modelCaps ?? {})}`,
        `\nAPPROVED_SCENE_SPEC:\n${JSON.stringify(sceneSpec ?? {}, null, 2)}`,
      ].join("\n");

      const response = await withGeminiRetry(() =>
        ai.models.generateContent({
          model: selectedModel,
          contents: prompt,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction: mergeSystemWithGlobalRules(
              systemInstruction,
              globalRules,
              "You are the Animation Prompt Director (SYS-06) of NOVEL STUDIO."
            ),
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                execution_status: { type: Type.STRING },
                exact_animation_prompt_en: { type: Type.STRING },
                camera_movement: { type: Type.STRING },
                subject_movement: { type: Type.STRING },
                environmental_movement: { type: Type.STRING },
                beginning_state: { type: Type.STRING },
                ending_state: { type: Type.STRING },
                elements_that_must_remain_static: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                elements_that_must_move: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                negative_instructions: { type: Type.STRING },
              },
            },
          },
        })
      );

      res.json({ result: JSON.parse((response.text ?? "{}").trim()), model: selectedModel });
    } catch (err) {
      const parsed = getReadableGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  // 7. Gemini TTS Adapter (dedicated v1beta ttsAi client, supports Sadaltager with clean fallback)
  app.post("/api/gemini/tts", async (req: Request, res: Response) => {
    try {
      const ttsAi = getGeminiTtsClient();
      if (!ttsAi) throw new Error("GEMINI_API_KEY_MISSING");

      const { text, voiceName, styleDirection, model } = req.body ?? {};
      if (typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "النص المطلوب تحويله إلى صوت فارغ." });
        return;
      }

      const selectedModel = validateSafeModel(
        model,
        ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"],
        "gemini-3.8-flash-lite-tts"
      );
      const allowedVoices = ["Sadaltager", "Puck", "Charon", "Kore", "Fenrir", "Zephyr"];
      const safeVoice =
        typeof voiceName === "string" && allowedVoices.includes(voiceName)
          ? voiceName
          : "Sadaltager";

      const runTtsWithVoice = async (targetVoice: string) => {
        const part: Record<string, unknown> = {
          text: text.trim(),
        };
        if (typeof styleDirection === "string" && styleDirection.trim()) {
          part.speechMetadata = { style: styleDirection.trim() };
        }
        return withGeminiRetry(() =>
          ttsAi.models.generateContent({
            model: selectedModel,
            contents: [{ role: "user", parts: [part] }],
            config: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: targetVoice },
                },
              },
            },
          })
        );
      };

      let usedVoice = safeVoice;
      let fallbackUsed = false;
      let response;
      try {
        response = await runTtsWithVoice(safeVoice);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (safeVoice === "Sadaltager" && (msg.includes("400") || msg.includes("INVALID_ARGUMENT"))) {
          usedVoice = "Charon";
          fallbackUsed = true;
          response = await runTtsWithVoice("Charon");
        } else {
          throw err;
        }
      }

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: "لم يُرجع نموذج Gemini TTS بيانات صوتية." });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
        provider: "gemini",
        model: selectedModel,
        voiceId: usedVoice,
        fallbackUsed,
      });
    } catch (err) {
      const parsed = getReadableGeminiError(err);
      res.status(parsed.status).json({ error: parsed.message, code: parsed.code });
    }
  });

  // 7b. Free Media Adapters (100% Free — No API Keys Required!)
  app.post("/api/free-media/image", async (req: Request, res: Response) => {
    try {
      const { prompt, provider, aspectRatio, negativePrompt } = req.body ?? {};
      if (typeof prompt !== "string" || !prompt.trim()) {
        res.status(400).json({ error: "البرومبت الإنجليزي مطلوب لتوليد الصورة." });
        return;
      }

      const cleanPrompt = prompt.trim();
      const negPrompt =
        typeof negativePrompt === "string" && negativePrompt.trim()
          ? negativePrompt.trim()
          : "text, watermark, subtitles, logo, photorealistic, 3d plastic, extra fingers, distorted face, murky pure black";

      const isLandscape = aspectRatio === "16:9";
      const isPortrait34 = aspectRatio === "3:4";
      const width = isLandscape ? 1024 : isPortrait34 ? 768 : 576;
      const height = isLandscape ? 576 : isPortrait34 ? 1024 : 1024;

      if (provider === "aihorde") {
        // Keep area <= 576x576 and steps <= 18 so anonymous free API key (0000000000) needs 0 kudos
        const hordeW = isLandscape ? 640 : isPortrait34 ? 448 : 384;
        const hordeH = isLandscape ? 384 : isPortrait34 ? 576 : 640;
        const subResp = await fetch("https://aihorde.net/api/v2/generate/async", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: "0000000000",
            "Client-Agent": "NovelStudio:2.0:app",
          },
          body: JSON.stringify({
            prompt: `${cleanPrompt} ### ${negPrompt}`,
            params: {
              sampler_name: "k_euler_a",
              cfg_scale: 7,
              steps: 18,
              width: hordeW,
              height: hordeH,
              n: 1,
            },
            nsfw: false,
            censor_nsfw: true,
            models: ["Deliberate", "Dreamshaper"],
          }),
        });
        const subJson = (await subResp.json()) as { id?: string; message?: string };
        if (!subResp.ok || !subJson.id) {
          res.status(502).json({
            error: subJson.message || "تعذر إرسال طلب التوليد إلى AI Horde المجاني.",
          });
          return;
        }
        res.json({
          status: "pending",
          jobId: subJson.id,
          provider: "aihorde",
          model: "AI Horde Community (Free)",
          costCredits: 0,
        });
        return;
      }

      const targetSpace =
        provider === "hf-sd35"
          ? "https://stabilityai-stable-diffusion-3-5-large-turbo.hf.space"
          : "https://black-forest-labs-flux-1-schnell.hf.space";
      const modelLabel =
        provider === "hf-sd35" ? "SD 3.5 Large Turbo (Free)" : "FLUX.1 [schnell] (Free)";

      const payload =
        provider === "hf-sd35"
          ? [cleanPrompt, negPrompt, 0, true, width, height, 0, 4]
          : [cleanPrompt, 0, true, width, height, 4];

      const outputs = await callGradioSpaceEndpoint(targetSpace, "infer", payload);
      const first = (outputs[0] ?? {}) as { url?: string; path?: string };
      const remoteUrl =
        first.url ||
        (first.path ? `${targetSpace}/gradio_api/file=${first.path}` : "");

      if (!remoteUrl) {
        res.status(502).json({ error: "لم يُرجع محرك الصور المجاني رابط صورة صالحاً." });
        return;
      }

      const imgResp = await fetch(remoteUrl);
      if (!imgResp.ok) {
        res.status(502).json({ error: "تعذر تحميل الصورة المولدة من الخادم المجاني." });
        return;
      }
      const imgMime = imgResp.headers.get("content-type") || "image/webp";
      const imgBuf = Buffer.from(await imgResp.arrayBuffer());
      const imageDataUrl = `data:${imgMime};base64,${imgBuf.toString("base64")}`;

      res.json({
        status: "success",
        imageDataUrl,
        mimeType: imgMime,
        provider: provider === "hf-sd35" ? "hf-sd35" : "hf-flux",
        model: modelLabel,
        costCredits: 0,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "فشل توليد الصورة المجاني.",
      });
    }
  });

  app.get("/api/free-media/aihorde-status/:id", async (req: Request, res: Response) => {
    try {
      const id = req.params.id;
      if (!id || !/^[A-Za-z0-9-]{6,80}$/.test(id)) {
        res.status(400).json({ error: "معرف مهمة AI Horde غير صالح." });
        return;
      }
      const resp = await fetch(`https://aihorde.net/api/v2/generate/status/${id}`, {
        headers: { "Client-Agent": "NovelStudio:2.0:app" },
      });
      const data = (await resp.json()) as {
        done?: boolean;
        faulted?: boolean;
        queue_position?: number;
        wait_time?: number;
        generations?: Array<{ img?: string; model?: string }>;
      };
      if (!data.done) {
        res.json({
          status: data.faulted ? "failed" : "pending",
          queuePosition: data.queue_position ?? 0,
          waitTimeSec: data.wait_time ?? 0,
        });
        return;
      }
      const gen = data.generations?.[0];
      if (!gen?.img) {
        res.json({ status: "failed", error: "انتهت المهمة بدون صورة." });
        return;
      }
      let imageDataUrl = gen.img;
      if (gen.img.startsWith("http")) {
        const imgResp = await fetch(gen.img);
        if (imgResp.ok) {
          const mime = imgResp.headers.get("content-type") || "image/webp";
          const buf = Buffer.from(await imgResp.arrayBuffer());
          imageDataUrl = `data:${mime};base64,${buf.toString("base64")}`;
        }
      } else if (!gen.img.startsWith("data:")) {
        imageDataUrl = `data:image/webp;base64,${gen.img}`;
      }
      res.json({
        status: "success",
        imageDataUrl,
        model: gen.model || "AI Horde (Free)",
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "تعذر متابعة حالة AI Horde.",
      });
    }
  });

  app.post("/api/free-media/animate", async (req: Request, res: Response) => {
    try {
      const { imageUrl, prompt, negativePrompt, aspectRatio, durationSec } = req.body ?? {};
      if (typeof imageUrl !== "string" || !imageUrl.trim()) {
        res.status(400).json({ error: "الصورة المرجعية للمشهد مطلوبة للتحريك." });
        return;
      }

      const ltxBase = "https://lightricks-ltx-video-distilled.hf.space";
      const { buffer, mimeType } = await resolveImageToBuffer(imageUrl.trim());

      const form = new FormData();
      const ext = mimeType.includes("png") ? "png" : mimeType.includes("webp") ? "webp" : "jpg";
      form.append("files", new Blob([new Uint8Array(buffer)], { type: mimeType }), `frame.${ext}`);

      const hfToken = process.env.HF_TOKEN?.trim();
      const uploadResp = await fetch(`${ltxBase}/gradio_api/upload`, {
        method: "POST",
        headers: hfToken ? { Authorization: `Bearer ${hfToken}` } : undefined,
        body: form,
      });
      if (!uploadResp.ok) {
        throw new Error(`فشل رفع الصورة لمحرك التحريك المجاني (${uploadResp.status}).`);
      }
      const uploaded = (await uploadResp.json()) as string[];
      const uploadedPath = uploaded?.[0];
      if (!uploadedPath) {
        throw new Error("لم يتم استلام مسار الصورة من محرك التحريك.");
      }

      const isLandscape = aspectRatio === "16:9";
      const heightUi = isLandscape ? 512 : 704;
      const widthUi = isLandscape ? 704 : 512;
      const safeDuration = Math.min(4, Math.max(2, Math.round(Number(durationSec) || 2)));

      const outputs = await callGradioSpaceEndpoint(ltxBase, "image_to_video", [
        typeof prompt === "string" && prompt.trim()
          ? prompt.trim()
          : "Subtle cinematic camera push-in, gentle natural atmospheric movement, preserve painterly 2.5D graphic novel style",
        typeof negativePrompt === "string" && negativePrompt.trim()
          ? negativePrompt.trim()
          : "worst quality, inconsistent motion, blurry, jittery, distorted, morphing, extra limbs, text, watermark",
        {
          path: uploadedPath,
          url: `${ltxBase}/gradio_api/file=${uploadedPath}`,
          orig_name: `frame.${ext}`,
          meta: { _type: "gradio.FileData" },
        },
        null,
        heightUi,
        widthUi,
        "image-to-video",
        safeDuration,
        9,
        42,
        true,
        1,
        true,
      ]);

      const first = (outputs[0] ?? {}) as {
        video?: { url?: string; path?: string };
        url?: string;
        path?: string;
      };
      const videoRemoteUrl =
        first.video?.url ||
        first.url ||
        (first.video?.path ? `${ltxBase}/gradio_api/file=${first.video.path}` : "");

      if (!videoRemoteUrl) {
        throw new Error("لم يُرجع محرك التحريك المجاني ملف فيديو.");
      }

      const vidResp = await fetch(videoRemoteUrl);
      if (!vidResp.ok) {
        throw new Error("تعذر تنزيل مقطع الفيديو المولد من المحرك المجاني.");
      }
      const vidMime = vidResp.headers.get("content-type") || "video/mp4";
      const vidBuf = Buffer.from(await vidResp.arrayBuffer());
      const videoDataUrl = `data:${vidMime};base64,${vidBuf.toString("base64")}`;

      res.json({
        status: "success",
        videoDataUrl,
        mimeType: vidMime,
        provider: "hf-ltx",
        model: "LTX-Video Distilled (Free)",
        costCredits: 0,
      });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : "تعذر توليد التحريك عبر LTX-Video المجاني — يمكنك استخدام محرك التحريك 2.5D المحلي فوراً.",
      });
    }
  });

  // 8. ElevenLabs Adapter (Voices, Models & TTS)
  app.get("/api/elevenlabs/meta", async (_req: Request, res: Response) => {
    const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
    if (!apiKey) {
      res.json({
        configured: false,
        voices: [],
        models: [],
        sadaltagerVerified: false,
        sadaltagerVoiceId: null,
        error: "مفتاح ELEVENLABS_API_KEY غير مهيأ على الخادم.",
      });
      return;
    }

    try {
      const [voicesResp, modelsResp] = await Promise.all([
        fetch(`${ELEVENLABS_API_BASE}/voices`, {
          headers: { "xi-api-key": apiKey },
        }),
        fetch(`${ELEVENLABS_API_BASE}/models`, {
          headers: { "xi-api-key": apiKey },
        }),
      ]);

      if (!voicesResp.ok) {
        const text = await voicesResp.text();
        res.status(voicesResp.status).json({
          configured: true,
          voices: [],
          models: [],
          sadaltagerVerified: false,
          sadaltagerVoiceId: null,
          error: `تعذر جلب الأصوات من ElevenLabs: ${text.slice(0, 250)}`,
        });
        return;
      }

      const voicesData = (await voicesResp.json()) as {
        voices?: Array<{ voice_id: string; name: string; category?: string; labels?: Record<string, string> }>;
      };
      const modelsData = modelsResp.ok
        ? ((await modelsResp.json()) as Array<{
            model_id: string;
            name: string;
            can_do_text_to_speech?: boolean;
            languages?: Array<{ language_id: string; name: string }>;
          }>)
        : [];

      const voices = (voicesData.voices ?? []).map((v) => ({
        voiceId: v.voice_id,
        name: v.name,
        category: v.category || "library",
        labels: v.labels || {},
      }));

      const sadaltagerMatch = voices.find(
        (v) =>
          v.name.toLowerCase().includes("sadaltager") ||
          v.voiceId.toLowerCase() === "sadaltager"
      );

      res.json({
        configured: true,
        voices,
        sadaltagerVerified: Boolean(sadaltagerMatch),
        sadaltagerVoiceId: sadaltagerMatch?.voiceId || null,
        models: modelsData
          .filter((m) => m.can_do_text_to_speech !== false)
          .map((m) => ({
            modelId: m.model_id,
            name: m.name,
            supportsAudioTags:
              m.model_id.includes("v3") || m.model_id.includes("v4"),
            supportsStyle: !m.model_id.includes("flash_v2_5"),
          })),
      });
    } catch (err) {
      res.status(502).json({
        configured: true,
        voices: [],
        models: [],
        sadaltagerVerified: false,
        sadaltagerVoiceId: null,
        error: err instanceof Error ? err.message : "خطأ أثناء الاتصال بـ ElevenLabs.",
      });
    }
  });

  app.post("/api/elevenlabs/tts", async (req: Request, res: Response) => {
    const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error: "مفتاح ELEVENLABS_API_KEY غير مهيأ على الخادم.",
      });
      return;
    }

    try {
      const { text, voiceId, modelId, voiceSettings } = req.body ?? {};
      if (typeof text !== "string" || !text.trim()) {
        res.status(400).json({ error: "النص المطلوب تحويله إلى صوت فارغ." });
        return;
      }
      if (typeof voiceId !== "string" || !/^[A-Za-z0-9_-]{4,64}$/.test(voiceId.trim())) {
        res.status(400).json({
          error:
            "معرّف الصوت (Voice ID) غير صالح أو لم يتم التحقق منه عبر ElevenLabs.",
        });
        return;
      }

      const safeModelId =
        typeof modelId === "string" && modelId.trim()
          ? modelId.trim()
          : "eleven_multilingual_v2";

      const cleanSettings: Record<string, unknown> = {
        stability:
          typeof voiceSettings?.stability === "number"
            ? Math.min(1, Math.max(0, voiceSettings.stability))
            : 0.48,
        similarity_boost:
          typeof voiceSettings?.similarityBoost === "number"
            ? Math.min(1, Math.max(0, voiceSettings.similarityBoost))
            : 0.78,
        use_speaker_boost: voiceSettings?.useSpeakerBoost !== false,
      };
      if (typeof voiceSettings?.style === "number") {
        cleanSettings.style = Math.min(1, Math.max(0, voiceSettings.style));
      }
      if (typeof voiceSettings?.speed === "number") {
        cleanSettings.speed = Math.min(1.3, Math.max(0.7, voiceSettings.speed));
      }

      const resp = await fetch(
        `${ELEVENLABS_API_BASE}/text-to-speech/${encodeURIComponent(voiceId.trim())}`,
        {
          method: "POST",
          headers: {
            "xi-api-key": apiKey,
            "Content-Type": "application/json",
            Accept: "audio/mpeg",
          },
          body: JSON.stringify({
            text: text.trim(),
            model_id: safeModelId,
            voice_settings: cleanSettings,
          }),
        }
      );

      if (!resp.ok) {
        const errText = await resp.text();
        res.status(resp.status).json({
          error: `ElevenLabs API error (${resp.status}): ${errText.slice(0, 300)}`,
        });
        return;
      }

      const arrayBuffer = await resp.arrayBuffer();
      const base64Audio = Buffer.from(arrayBuffer).toString("base64");

      res.json({
        audioBase64: base64Audio,
        mimeType: "audio/mpeg",
        provider: "elevenlabs",
        model: safeModelId,
        voiceId: voiceId.trim(),
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : "فشل توليد الصوت من ElevenLabs.",
      });
    }
  });

  // 9. Instinct AI MCP Discovery, Cost Estimation, Generation & Polling
  app.get("/api/instinct/discover", async (_req: Request, res: Response) => {
    const apiKey = process.env.INSTINCT_API_KEY?.trim();
    if (!apiKey) {
      res.json({
        configured: false,
        error: "مفتاح INSTINCT_API_KEY غير مهيأ على الخادم.",
        imageTools: [],
        videoTools: [],
        speechTools: [],
        musicTools: [],
        ttsSupported: false,
      });
      return;
    }

    try {
      const listResult = (await callInstinctMcp<{
        tools?: Array<{
          name: string;
          description?: string;
          inputSchema?: Record<string, unknown>;
        }>;
      }>("tools/list")) ?? { tools: [] };

      const tools = listResult.tools ?? [];

      let balance: unknown = null;
      const balanceTool = tools.find((t) =>
        t.name.toLowerCase().includes("balance")
      );
      if (balanceTool) {
        try {
          const balRaw = await callInstinctMcp("tools/call", {
            name: balanceTool.name,
            arguments: {},
          });
          balance = extractMcpToolPayload(balRaw);
        } catch {
          balance = null;
        }
      }

      const imageTools = tools.filter(
        (t) =>
          t.name.includes("image") ||
          (t.description || "").toLowerCase().includes("image generation")
      );
      const videoTools = tools.filter(
        (t) =>
          t.name.includes("video") ||
          (t.description || "").toLowerCase().includes("video generation")
      );
      const speechTools = tools.filter(
        (t) =>
          t.name.includes("speech") ||
          t.name.includes("tts") ||
          t.name.includes("voice")
      );
      const musicTools = tools.filter((t) => t.name.includes("music"));

      res.json({
        configured: true,
        balance,
        tools,
        imageTools,
        videoTools,
        speechTools,
        musicTools,
        ttsSupported: speechTools.length > 0,
      });
    } catch (err) {
      res.status(502).json({
        configured: true,
        error: err instanceof Error ? err.message : "فشل اكتشاف أدوات Instinct AI.",
        imageTools: [],
        videoTools: [],
        speechTools: [],
        musicTools: [],
        ttsSupported: false,
      });
    }
  });

  app.post("/api/instinct/estimate", async (req: Request, res: Response) => {
    try {
      const { toolName, args } = req.body ?? {};
      if (typeof toolName !== "string" || !toolName.trim()) {
        res.status(400).json({ error: "اسم الأداة مطلوب لتقدير التكلفة." });
        return;
      }

      const raw = await callInstinctMcp("tools/call", {
        name: "estimate_cost",
        arguments: {
          tool: toolName,
          ...(typeof args === "object" && args ? args : {}),
        },
      });
      res.json({ estimate: extractMcpToolPayload(raw) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "INSTINCT_API_KEY_MISSING") {
        res.status(503).json({ error: "مفتاح INSTINCT_API_KEY غير مهيأ على الخادم." });
        return;
      }
      res.status(502).json({ error: msg });
    }
  });

  app.post("/api/instinct/generate", async (req: Request, res: Response) => {
    try {
      const { toolName, args } = req.body ?? {};
      if (typeof toolName !== "string" || !toolName.trim()) {
        res.status(400).json({ error: "اسم أداة التوليد مطلوب." });
        return;
      }

      const raw = await callInstinctMcp("tools/call", {
        name: toolName.trim(),
        arguments: typeof args === "object" && args ? args : {},
      });
      res.json({ result: extractMcpToolPayload(raw) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "INSTINCT_API_KEY_MISSING") {
        res.status(503).json({ error: "مفتاح INSTINCT_API_KEY غير مهيأ على الخادم." });
        return;
      }
      res.status(502).json({ error: msg });
    }
  });

  app.get("/api/instinct/status/:id", async (req: Request, res: Response) => {
    try {
      const generationId = req.params.id;
      if (!generationId || !/^[A-Za-z0-9_-]{2,128}$/.test(generationId)) {
        res.status(400).json({ error: "معرف عملية التوليد غير صالح." });
        return;
      }

      const raw = await callInstinctMcp("tools/call", {
        name: "wait_for_generation",
        arguments: { id: generationId, generation_id: generationId },
      });
      res.json({ result: extractMcpToolPayload(raw) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "INSTINCT_API_KEY_MISSING") {
        res.status(503).json({ error: "مفتاح INSTINCT_API_KEY غير مهيأ على الخادم." });
        return;
      }
      res.status(502).json({ error: msg });
    }
  });

  // Vite middleware in dev / static files in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`NOVEL STUDIO server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
