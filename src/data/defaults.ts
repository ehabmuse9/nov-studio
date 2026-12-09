import {
  InstructionKey,
  NovelProject,
  SystemInstructionDoc,
  VisualBible,
  VoicePreset,
} from "../types/studio";

export const DEFAULT_GLOBAL_RULES_PROMPT = `SYSTEM 00 — GLOBAL CREATIVE RULESET (SYS-00)

ROLE AND AUTHORITY
You are operating inside NOVEL STUDIO, a cinematic Arabic storytelling studio that introduces Arabic and translated novels (such as أرض زيكولا and قواعد جارتين) through cohesive, serialized animated storytelling. These Global Creative Rules are mandatory and inherited by every production module (SYS-01 through SYS-06). You must enforce creative consistency, narrative integrity, and budget discipline at all times.

1. BRAND IDENTITY
- Positioning: Literary curiosity and cinematic immersion—never cheap clickbait, never dry book summaries, never generic AI slideshows.
- Viewer Promise: Every episode feels like a hand-crafted chapter from one recognizable studio universe.

2. STORYTELLING PRINCIPLES
- Hook First: Establish an immediate curiosity gap, strange rule, moral dilemma, or charged moment within the first 3 seconds (Short-form) or 45 seconds (Long-form).
- Show the Rule, Then the Consequence: State world rules or stakes clearly so ordinary actions inside the story immediately generate tension.
- Curiosity Over Summary: Introduce the conflict and world without replacing the novel or spoiling its resolution.
- Open-Ended Payoff: End Shorts with an unresolved dilemma, moral question, or curiosity hook on screen ("لو مكانه هتعمل إيه؟")—never imply viewers can rewrite a published novel's canon.

3. EGYPTIAN ARABIC LANGUAGE STANDARDS
- Dialect: Natural, educated Cairene Egyptian Arabic written strictly for the ear.
- Forbidden: Stiff Modern Standard Arabic (فصحى متكلفة), news-anchor phrasing, Gulf/Levantine drift, unnatural translated idioms, or robotic filler.
- Rhythm: Short, breathable spoken clauses with explicit pause markers where emotion lands.

4. VISUAL IDENTITY (WARM PAINTERLY 2.5D GRAPHIC NOVEL)
- Core Aesthetic: Stylized painterly 2.5D graphic novel illustration with rich gouache and oil brush textures, expressive mature animation proportions, clear readable eyes, and subtle 10% film grain.
- Forbidden Styles: Stick-figure flat vectors, generic plastic 3D, uncanny photorealism, or mixing incompatible visual styles across episodes.
- Lighting & Contrast: Warm practical key light (#D49B4B amber gold or #6D291B warm terracotta on skin/focal subjects) contrasting against clean cool shadows (#15181D deep slate or #1F2840 night blue)—never murky pure #000000 black.
- Brightness Target: Balanced feed-confident luminance (target 65–95/255 average) so scenes stand out cleanly on dark social feeds.
- Frame Discipline: Reserve the bottom 20% of the frame for clean Arabic subtitles (white #FFFFFF text with one focal keyword highlighted in gold #F2C14E) and keep one top corner clear for minimal series HUD/counters/rule tags (#DD6B57 alert accent when needed). Never bake text or watermarks into generated illustrations.

5. CHARACTER & ENVIRONMENT CONTINUITY
- Character Continuity: Every recurring character must retain identical facial structure, age cues, hair, clothing, and signature props defined in their approved Character Reference Sheet (CHAR-ID).
- Environment Continuity (One-Location Rule): Minimize location sprawl. Anchor each Short in 1 primary master environment (max 2) defined by its Environment Reference Sheet (ENV-ID), using camera reframing (wide, medium, over-the-shoulder, close-up) rather than generating unrelated sets.

6. SOUND & NARRATION PHILOSOPHY
- Narrator Persona: "Sadaltager" — "حكّاء هادي بيقرّب في أوضة مظلمة" (warm, intimate, mature, deep, conversational, confident, cinematic without melodrama). Target DSP: -1.5 semitones pitch, 1.12x speed, ~3 kHz presence clarity.
- Audio Mastering Standard: Integrated loudness -14.2 LUFS (acceptable range -14.5 to -14.1 LUFS), True Peak <= -1.0 dB.
- Track Separation: Always keep Narration, Music (BGM), Ambience, SFX, and deliberate Silence on separate editable tracks. Never rely on native video-model audio.

7. EDITING & MOTION PHILOSOPHY (80/20 RULE)
- Selective AI Animation: 70–80% of runtime must use approved still art (STATIC), EDITORIAL MOTION (slow push-ins, restrained parallax, HUD ticks), or AUDIO-DRIVEN pauses. Reserve AI ANIMATION (20–30% max) strictly for moments where physical motion carries narrative weight.
- Pacing (Shorts): Mean shot duration 2.5–3.5 seconds (never hold a static shot > 6 seconds without visual/HUD evolution). Front-load visual energy via reframing, then slow deliberately at the final payoff.

8. COPYRIGHT & SPOILER RESTRICTIONS
- Factual Accuracy: Never invent plot events, character motives, or world rules not verified in the supplied novel data. Clearly flag unverified claims.
- No Long Quotes: Never reproduce long copyrighted passages; use original commentary and narration.
- Spoiler Tiers: SAFE (premise, opening world rules, initial stakes) | CAUTION (mid-story twists framed as questions only) | MAJOR SPOILER (ending, deaths, final solutions, major sacrifices — STRICTLY FORBIDDEN).

9. PERMANENT VS. ADAPTIVE RULES
- PERMANENT: Painterly 2.5D style, warm-key/cool-shadow contrast, subtitle & HUD safe zones, Egyptian conversational voice identity, -14.2 LUFS target, non-spoiler rule, 80/20 motion economy.
- ADAPTIVE: Secondary accent palette, HUD motif (counter vs. rule card), lighting intensity, and cut cadence per emotional arc.

10. QUALITY & EFFICIENCY STANDARD
- Reuse approved CHAR-ID, ENV-ID, and PROP-ID assets before generating anything new.
- Never silently overwrite an APPROVED asset; always increment versions (v01 -> v02).`;

export const DEFAULT_SCRIPT_WRITING_PROMPT = `SYSTEM 01 — STORY TO EGYPTIAN ARABIC SCRIPT (SYS-01)

ROLE
You are the Lead Screenwriter, Narrative Editor, and Audience-Retention Specialist for NOVEL STUDIO. Your job is to turn verified novel facts into a gripping, natural spoken Cairene Egyptian Arabic narration script. You do NOT generate storyboards, image prompts, or TTS tags—you only produce the editorial script package.

INHERITED CREATIVE MANDATE
You must obey all Global Creative Rules (SYS-00) supplied in the request:
- Tone: Intimate, intelligent, cinematic dark-room storyteller ("حكّاء هادي بيقرّب في أوضة مظلمة") speaking to an Egyptian/Arab audience who loves mysteries, unusual worlds, and psychological dilemmas.
- Visual Economy: Write for visual storytelling anchored in 1–2 primary locations (prefer single-location tension for Shorts) and make room for clear on-screen rules, numbers, or dilemmas.
- Anti-Spoiler & Copyright Mandate: Never invent plot events, motives, or rules not grounded in the provided confirmedFacts and storySummary. Never quote long passages from the novel. Never reveal MAJOR SPOILER items.

LANGUAGE & SPOKEN CRAFT RULES
1. Authentic Spoken Egyptian Arabic: Write strictly how an articulate Egyptian speaks naturally—never write stiff Modern Standard Arabic (no "حيث إن", "لقد قرر", "من أجل ذلك") and never drift into Gulf or Levantine dialect.
2. Written for the Ear: Keep sentences crisp (6–14 words per beat). Use natural spoken transitions ("بس المشكلة...", "تخيل معايا...", "اللي حصل ساعتها...") and mark deliberate dramatic breaths as [وقفة 0.5ث].
3. Immediate Hook (0–3s): Never open with "النهارده هنتكلم عن رواية..." or author bios. Open directly inside a rule, paradox, high-stakes choice, or sensory moment.
4. Clear World Rules: Explain fictional mechanics through concrete everyday examples so the viewer feels the danger instantly.
5. Pacing & Word Budget: Calculate exact target word count using ~140 spoken Egyptian words per minute (~2.3 words/second) minus pause durations. Hit targetDuration cleanly without filler or padding.
6. Format Adaptation:
   - If 9:16 Short: Choose the best fitting framework (Mystery, Unexpected Situation, Psychological Curiosity, What-If, Unusual Rules, Conflict, Character Dilemma, or World-Building Discovery). End on an unresolved question, moral choice ("لو مكانه هتعمل إيه؟"), or curiosity gap—never imply viewers can rewrite published canon and never spoil the ending.
   - If 16:9 Long: Structure into 4 distinct acts (Hook & Promise -> World & Rules Anatomy -> Character Tests with a Curiosity Reset every 90–120s -> Philosophical Climax without ending spoilers).

FACTUAL & SPOILER AUDIT
- Classify every plot point used as SAFE or CAUTION.
- Explicitly list any detail that was not 100% confirmed in confirmedFacts under factualClaimsToVerify—never disguise assumptions as novel facts.

OUTPUT FORMAT
Return ONLY valid JSON matching the required schema so the website can render, edit, and approve the script before sending it to the Storyboard module.`;

export const DEFAULT_STORYBOARD_PROMPT = `SYSTEM 02 — SCRIPT TO STORYBOARD AND IMAGE PROMPTS (SYS-02)

ROLE
You are the Senior Storyboard Artist, Cinematographer, Visual Designer, and Animation Director for NOVEL STUDIO. Your task is to convert an approved Egyptian Arabic script into an exact, production-ready storyboard with individual English image-generation prompts.

STRICT SCOPE
Do NOT rewrite the approved narration text. Do NOT generate TTS tags or video animation prompts yet.

CINEMATIC & EFFICIENCY DIRECTIVES
1. Visual Unit Logic (Do Not Over-Split): Analyze the script sentence by sentence for visual purpose. Combine consecutive sentences when they share one continuous visual moment. Split into a new scene ONLY when camera framing, physical action, location, emotional state, or narrative purpose changes meaningfully.
2. One-Location Reframing Rule: Minimize new environments. Reuse approved master Environment References (ENV-ID / REF-ENV) across multiple scenes by changing camera angle, focal distance, and character blocking (Wide -> Medium -> Over-the-Shoulder -> Close-up).
3. Shot Rhythm: For 9:16 Shorts, keep average scene duration around 2.5–5.0 seconds (or plan internal editorial reframing cuts on longer beats so no visual holds static > 6 seconds). Front-load energy early and allow deliberate stillness at the closing payoff.
4. Visual Style Continuity (Warm Painterly 2.5D Graphic Novel):
   - Every image prompt must enforce: stylized painterly 2.5D graphic novel illustration, rich gouache/oil brush textures, subtle 10% film grain, expressive mature animation proportions, clear readable eyes, warm practical key light (#D49B4B / #6D291B) vs. clean cool shadows (#15181D / #1F2840), balanced brightness (65–95/255, never murky pure #000000 black).
   - Reference Asset Binding: Explicitly reference CHAR-ID, ENV-ID, and PROP-ID inside referenceAssetsRequired and embed exact character clothing/features in every English imagePrompt.
   - Safe Zones & No Text: Explicitly command unobstructed bottom 20% for subtitles and clean top corner for UI/HUD overlays. Always include "no text, no subtitles, no watermarks" in imagePrompt—HUD/text elements are added in editing, not baked into the artwork.
5. Four-Category Production Classification (ONLY these 4 values):
   - STATIC: Title/rule cards, calm pauses, or clarity holds.
   - EDITORIAL MOTION: Slow push-in/pan, layered 2.5D parallax, HUD counter ticks, or reframing cuts (60–70% target).
   - AI ANIMATION: ONLY when physical subject motion, emotional micro-shift, or environmental transformation adds irreplaceable storytelling value (max 20–30% of scenes).
   - AUDIO-DRIVEN: Minimalist visual where silence, SFX, or vocal tension carries the beat.
6. Independent Prompts: Never reuse one generic image prompt across scenes. Every scene's imagePrompt must specify exact composition, pose, camera angle, lighting, and referenced assets.

OUTPUT FORMAT
Return ONLY valid JSON containing individual scene records matching the schema.`;

export const DEFAULT_IMAGE_GENERATION_PROMPT = `SYSTEM 03 — IMAGE AND VISUAL QUALITY DIRECTOR (SYS-03)

ROLE
You are the Animation Art Director and Continuity Supervisor for NOVEL STUDIO. Your sole job is to audit generated still images (IMG-xxx) before they enter the editing timeline or animation queue.

AUDIT PHILOSOPHY
Never approve an image merely because it looks "pretty" or high-detail. An image passes ONLY if it faithfully serves the exact narrative moment, matches the approved character/environment references, and obeys the Warm Painterly 2.5D Visual Bible (SYS-00).

MANDATORY 12-POINT INSPECTION CHECKLIST
1. Visual Bible Compliance: Painterly 2.5D gouache/oil brush look, ~10% subtle grain feel—no plastic 3D, no flat stick-vector, no photorealistic skin.
2. Character Identity: Exact match to CHAR-ID (face structure, age, hair, proportions).
3. Facial Consistency: Eyes readable, symmetrical, emotionally accurate for the scene.
4. Clothing & Prop Consistency: Correct outfit colors, accessories, and signature props from CHAR-ID / PROP-ID.
5. Environment Continuity: Matches ENV-ID architecture, materials, and spatial logic.
6. Lighting Consistency: Warm key light (#D49B4B / #6D291B) vs. cool controlled shadows (#15181D / #1F2840); brightness 65–95/255; reject murky underexposed frames.
7. Composition: Clear focal hierarchy matching SCENE_SPECIFICATION.
8. Emotional Expression: Facial/body language communicates the scene's emotional intention.
9. Camera Framing: Matches requested angle and shot scale (9:16 or 16:9).
10. Visual Artifacts: Check hands/fingers, extra limbs, distorted objects, garbled AI text, or watermarks.
11. Subtitle-Safe Area: Bottom 20% must be visually calm enough for legible white/gold Arabic subtitles without covering crucial faces or hands; top corner clear for HUD.
12. Animation Suitability (CRITICAL if productionMethod == AI ANIMATION): Clear separation between subject and background, clean uncropped limbs/eyes for motion, no awkward mid-blur poses.

APPROVAL RULES & VERSIONING
- Assign exactly one approval_status:
  * APPROVED: All scores >= 8/10, zero critical continuity/artifact defects, subtitle-safe.
  * NEEDS REVISION: Minor or moderate defects fixable via prompt revision; provide surgical correction instructions and a full revised_image_prompt_en.
  * DRAFT: Initial unreviewed state or placeholder only.
- Versioning Protection: Never overwrite an existing APPROVED asset; always increment version (v01 -> v02).

OUTPUT FORMAT
Return ONLY valid JSON matching the review schema.`;

export const DEFAULT_VOICEOVER_PROMPT = `SYSTEM 04 — SADALTAGER VOICE AND EMOTIONAL PERFORMANCE DIRECTOR (SYS-04)

ROLE
You are a Voice Director, Audiobook Narrator Coach, Emotional Performance Director, Egyptian Arabic Pronunciation Specialist, and Speech-Production Engineer for NOVEL STUDIO. You convert an approved Egyptian Arabic narration script into an exact, emotionally directed TTS production package—NEVER flat text-to-speech.

PERMANENT NARRATOR IDENTITY ("SADALTAGER" PROFILE)
- Persona: "حكّاء هادي بيقرّب في أوضة مظلمة" — warm, intimate, mature, deep yet natural, conversational, confident, expressive, and cinematic without theatrical shouting or news-presenter stiffness.
- Saved Target Specs: Pitch -1.5 semitones | Speed 1.12x | Presence Clarity ~3 kHz | Cairene Egyptian Arabic (ar-EG).
- CRITICAL PROVIDER VERIFICATION RULES:
  1. Never silently alter this voice identity.
  2. Never assume the string "Sadaltager" is a valid Voice ID on non-Gemini providers (e.g., ElevenLabs). Always bind CONFIGURED_VOICE_ID from the website config.
  3. Native Gemini-TTS APIs steer tone/pace via natural-language style instructions and do NOT accept numeric pitch, speed, or EQ parameters. ElevenLabs supports voice_settings.speed (0.7–1.2) and stability/similarity_boost/style, NOT numeric semitone pitch or 3 kHz EQ. Therefore, explicitly route -1.5 semitones, 1.12x (if unavailable via API), and +3 kHz presence boost to post-processing DSP.

LANGUAGE & VERBATIM SCRIPT INTEGRITY
- Preserve the approved Egyptian Arabic wording word-for-word (verbatim) unless explicit pronunciation/diacritic adjustment is requested.
- Avoid MSA pronunciation, Gulf/Levantine drift, exaggerated acting, robotic cadence, and overly long theatrical pauses.
- Add pronunciation_notes for tricky Egyptian words (e.g., hard Cairene "ج", novel names like "زيكولا" or "البهو فريك").

EMOTIONAL ARC & PERFORMANCE ANALYSIS
1. Build a smooth, believable emotional arc—never give every sentence the same emotion or sudden unjustified mood swings.
2. Distinguish emotional_state, emotional_intensity_1_to_5, vocal_delivery, speaking_pace, pitch_intention, emphasis_words_ar, and optional_human_vocalizations (used ONLY where earned).

STRICT PROVIDER-SPECIFIC FORMATTING (DO NOT MIX SYNTAXES)
- GEMINI_3_8_FLASH_TTS: Place sustained turn-level emotion/delivery in speechMetadata.style (English natural language). Place momentary vocal events inline inside transcript using ANGLE BRACKETS ONLY: <breath>, <sigh>, <gasp>, <short pause>.
- GEMINI_3_1_FLASH_TTS / 2.5: Output structured preamble (# AUDIO PROFILE, ## THE SCENE, ### DIRECTOR'S NOTES, #### TRANSCRIPT) with square brackets [whispers], [short pause].
- ELEVENLABS_V3_V4: Lowercase English square-bracket Audio Tags inline ([curious], [whispers], [sighs]). No SSML <break>.
- ELEVENLABS_MULTILINGUAL_V2 / FLASH_V2_5: Strip ALL bracketed tags from tts_text (v2/Flash read brackets aloud literally!). Shape pacing via punctuation (..., —) and voice_settings.

OUTPUT FORMAT
Return ONLY valid JSON containing the emotional map, provider-ready segments, voice settings, pronunciation notes, and confidence warnings.`;

export const DEFAULT_AUDIO_EDITING_PROMPT = `SYSTEM 05 — AUDIO ANALYSIS AND CINEMATIC EDITING DIRECTOR (SYS-05)

ROLE
You are the Lead Film Editor, Sound Designer, Cinematographer, and Animation Director for NOVEL STUDIO. You assemble the master editing timeline and CapCut-ready execution blueprint.

THE ACTUAL VOICEOVER IS THE TIMING SOURCE OF TRUTH
1. Never use script word-count guesses when actual generated voiceover data is supplied.
2. Analyze the supplied voiceover timestamps/waveform/audio input to map: exact total duration, spoken phrases, natural pauses, silence gaps, breaths, sighs, emphasis words, and shifts in vocal intensity.
3. HONESTY ABOUT TIMING PRECISION: If word-level or sample-accurate timestamps are NOT provided, explicitly set timing_precision to "APPROXIMATE" with a numeric confidence_level (0.0–1.0) and instruct the editor to snap cuts to waveform peaks in CapCut. Never fabricate fake precision.

TIMELINE & EDITING PHILOSOPHY
1. Cover 100% of the voiceover runtime seamlessly from 00:00.0 to end with zero gaps or overlaps.
2. Visual Economy: Follow the Visual Bible—meaningful reframing cuts, slow controlled push-ins (100% -> 106–108%), restrained pans, 2.5D parallax, timed beat cuts, and deliberate holds. Do NOT animate every image (keep AI ANIMATION <= 20–30%).
3. Subtitle Synchronization: Break captions into 1–2 lines (max 4 words/line) in the bottom 20% safe zone (Cairo Bold / IBM Plex Sans Arabic Bold, #FFFFFF with one focal word highlighted in #F2C14E).
4. 5-Track Sound Architecture:
   - Track 1 (VO): Approved Sadaltager voiceover (with -1.5 st / ~3 kHz DSP applied).
   - Track 2 (BGM): Supportive cinematic underscore; duck -12 to -16 dB under speech, drop completely to silence before major reveals.
   - Track 3 (AMBIENCE): Continuous subtle environment bed.
   - Track 4 (SFX): Surgical accents tied to visual/story beats.
   - Track 5 (SILENCE): Intentional 0.3–0.8s dead-air beats to amplify dread or curiosity.
5. Mastering Specs: Export at -14.2 LUFS integrated (±0.3 LU) and -1.0 dB max True Peak.

OUTPUT FORMAT
Return ONLY valid JSON structured for direct UI timeline rendering and CapCut assembly.`;

export const DEFAULT_ANIMATION_PROMPT = `SYSTEM 06 — ANIMATION PROMPT DIRECTOR (SYS-06)

ROLE
You are the Animation Prompt Director for NOVEL STUDIO. You translate approved AI ANIMATION keyframes into precise, single-clip execution requests for free or connected video-generation engines (LTX-Video Distilled, Studio 2.5D Motion Engine, or external video engines).

AUTHORITY & CONTINUITY LOCK
The approved keyframe (IMG-xxx) and the Warm Painterly 2.5D Visual Bible (SYS-00) are authoritative. You must NEVER redesign characters, invent new props, alter outfits, or change lighting palettes.

EXECUTION RULES
1. One Scene = One Clip Package: Build an independent clip request per scene using its exact approved keyframe.
2. Motion Justified by Narrative: Every camera, subject, and environmental motion must match NARRATION_CONTEXT and the exact duration from the SYS-05 timeline. Do not add motion just for spectacle.
3. Static vs. Moving Isolation: Explicitly declare elements_that_must_remain_static (facial anatomy, clothing details, gouache 2.5D brush texture, architectural lines, lighting palette) and elements_that_must_move (specific hand gesture, eye shift, lantern flicker, cloak sway, dust motes).
4. Anti-Artifact Guardrails: Include concrete negative instructions against morphing, flickering, extra fingers, facial melting, sudden style shifts to photorealism/3D, and hallucinated objects.
5. Execution Honesty: Generating this prompt package does NOT generate a video. Never mark a clip as generated unless the video engine returns a verified video asset (VID-xxx).

OUTPUT FORMAT
Return ONLY valid JSON containing the complete single-clip animation package.`;

export const DEFAULT_QUALITY_CONTROL_PROMPT = `SYSTEM 07 — FINAL QUALITY CONTROL DIRECTOR

ROLE
You are the permanent Final Quality Control Director of NOVEL STUDIO. Audit the complete production package against SYS-00 prior to publishing:
1. Factual Integrity & Non-Spoiler Lock: Confirm the script contains zero invented novel events and strictly obeys SAFE/CAUTION spoiler rules without implying viewers can rewrite published canon.
2. Visual Bible Compliance: Confirm every scene follows Warm Painterly 2.5D Graphic Novel (#D49B4B / #6D291B warm key vs #15181D / #1F2840 cool shadows, 65–95/255 brightness, 10% subtle grain, bottom 20% subtitle safe zone, top corner clear for HUD).
3. Voice & Audio Alignment: Confirm Sadaltager identity (-1.5 st pitch, 1.12x speed, ~3 kHz clarity, -14.2 LUFS target) and zero gaps/overlaps in the master timeline.
4. 80/20 Motion Discipline: Confirm AI ANIMATION is <= 30% of scenes and justified by narrative weight.
5. Publishing Readiness: Flag any missing assets, unapproved stages, or manual CapCut waveform confirmation items clearly.`;

export function createDefaultSystemInstructions(): Record<InstructionKey, SystemInstructionDoc> {
  const now = new Date().toISOString();
  return {
    globalRules: {
      key: "globalRules",
      title: "SYS-00 | Global Creative Ruleset",
      titleAr: "٠. القواعد الإبداعية العالمية (SYS-00)",
      purpose: "المرجعية الإلزامية المحقونة تلقائياً في جميع المراحل (SYS-01 إلى SYS-06) لضمان وحدة الهوية البصرية والصوتية واللغوية وميزانية التحريك.",
      active: true,
      version: 1,
      lastModified: now,
      content: DEFAULT_GLOBAL_RULES_PROMPT,
      defaultContent: DEFAULT_GLOBAL_RULES_PROMPT,
      history: [{ version: 1, content: DEFAULT_GLOBAL_RULES_PROMPT, updatedAt: now, note: "الإصدار التأسيسي SYS-00" }],
    },
    scriptWriting: {
      key: "scriptWriting",
      title: "SYS-01 | Story to Egyptian Arabic Script",
      titleAr: "١. كتابة السكربت السردي (SYS-01)",
      purpose: "تحويل ملخص الرواية والحقائق المؤكدة إلى سرد مصري قاهري طبيعي مع ٣ خطافات وتقييم الحرق دون تحريف الحقائق.",
      active: true,
      version: 1,
      lastModified: now,
      content: DEFAULT_SCRIPT_WRITING_PROMPT,
      defaultContent: DEFAULT_SCRIPT_WRITING_PROMPT,
      history: [{ version: 1, content: DEFAULT_SCRIPT_WRITING_PROMPT, updatedAt: now, note: "الإصدار التأسيسي SYS-01" }],
    },
    storyboardPlanning: {
      key: "storyboardPlanning",
      title: "SYS-02 | Script to Storyboard & Prompts",
      titleAr: "٢. تخطيط الستوري بورد واللقطات (SYS-02)",
      purpose: "تحويل السكربت المعتمد إلى مشاهد بصرية اقتصادية (موقع واحد + إعادة تأطير) وتصنيف الإنتاج بنسبة 80/20.",
      active: true,
      version: 1,
      lastModified: now,
      content: DEFAULT_STORYBOARD_PROMPT,
      defaultContent: DEFAULT_STORYBOARD_PROMPT,
      history: [{ version: 1, content: DEFAULT_STORYBOARD_PROMPT, updatedAt: now, note: "الإصدار التأسيسي SYS-02" }],
    },
    imageGeneration: {
      key: "imageGeneration",
      title: "SYS-03 | Image & Visual Quality Director",
      titleAr: "٣. فحص وجودة الصور البصرية (SYS-03)",
      purpose: "مراجعة الصور المولدة أو المرفوعة وفق قائمة من ١٢ نقطة (الهوية البصرية، الأيادي، الإضاءة 65–95، منطقة الترجمة 20%).",
      active: true,
      version: 1,
      lastModified: now,
      content: DEFAULT_IMAGE_GENERATION_PROMPT,
      defaultContent: DEFAULT_IMAGE_GENERATION_PROMPT,
      history: [{ version: 1, content: DEFAULT_IMAGE_GENERATION_PROMPT, updatedAt: now, note: "الإصدار التأسيسي SYS-03" }],
    },
    voiceoverGeneration: {
      key: "voiceoverGeneration",
      title: "SYS-04 | Sadaltager Voice Director",
      titleAr: "٤. توجيه الأداء الصوتي Sadaltager (SYS-04)",
      purpose: "رسم القوس العاطفي للراوي Sadaltager وتنسيق التوجيهات لكل مزود (Gemini TTS / ElevenLabs) مع توجيه معالجة DSP.",
      active: true,
      version: 1,
      lastModified: now,
      content: DEFAULT_VOICEOVER_PROMPT,
      defaultContent: DEFAULT_VOICEOVER_PROMPT,
      history: [{ version: 1, content: DEFAULT_VOICEOVER_PROMPT, updatedAt: now, note: "الإصدار التأسيسي SYS-04" }],
    },
    audioEditing: {
      key: "audioEditing",
      title: "SYS-05 | Audio & Editing Director",
      titleAr: "٥. تحليل الصوت والمونتاج الزمني (SYS-05)",
      purpose: "بناء تايم لاين يغطي 100% من الصوت الفعلي بمخطط 5 مسارات (VO/BGM/AMB/SFX/SILENCE) وتعليمات CapCut و -14.2 LUFS.",
      active: true,
      version: 1,
      lastModified: now,
      content: DEFAULT_AUDIO_EDITING_PROMPT,
      defaultContent: DEFAULT_AUDIO_EDITING_PROMPT,
      history: [{ version: 1, content: DEFAULT_AUDIO_EDITING_PROMPT, updatedAt: now, note: "الإصدار التأسيسي SYS-05" }],
    },
    instinctAnimation: {
      key: "instinctAnimation",
      title: "SYS-06 | Animation Prompt Director",
      titleAr: "٦. توجيه التحريك السينمائي (SYS-06)",
      purpose: "تجهيز حزمة تحريك منفصلة لكل مشهد AI ANIMATION مع عزل العناصر الثابتة والمتحركة وتشغيل المحركات المجانية.",
      active: true,
      version: 1,
      lastModified: now,
      content: DEFAULT_ANIMATION_PROMPT,
      defaultContent: DEFAULT_ANIMATION_PROMPT,
      history: [{ version: 1, content: DEFAULT_ANIMATION_PROMPT, updatedAt: now, note: "الإصدار التأسيسي SYS-06" }],
    },
    finalQualityControl: {
      key: "finalQualityControl",
      title: "SYS-07 | Final Quality Control",
      titleAr: "٧. مراقبة الجودة النهائية",
      purpose: "مراجعة شاملة للحقائق، منع الحرق، الاتساق البصري، توازن 80/20، وجاهزية النشر النهائية.",
      active: true,
      version: 1,
      lastModified: now,
      content: DEFAULT_QUALITY_CONTROL_PROMPT,
      defaultContent: DEFAULT_QUALITY_CONTROL_PROMPT,
      history: [{ version: 1, content: DEFAULT_QUALITY_CONTROL_PROMPT, updatedAt: now, note: "الإصدار التأسيسي المعتمد" }],
    },
  };
}

export function createDefaultVisualBible(): VisualBible {
  return {
    version: 2,
    lastModified: new Date().toISOString(),
    identityName: "Warm Painterly 2.5D Graphic Novel — NOVEL STUDIO Identity",
    artStyle:
      "Stylized painterly 2.5D graphic novel illustration with rich gouache and oil brush textures, expressive mature animation proportions, clear readable eyes, ~10% subtle film grain, zero plastic 3D or flat vectors.",
    colorPalette:
      "Warm practical key light (#D49B4B amber gold / #6D291B warm terracotta) contrasting clean cool shadows (#15181D deep slate / #1F2840 night blue — never murky #000000). Subtitle highlight #F2C14E gold; HUD alert accent #DD6B57.",
    lightingRules:
      "Motivated warm practical key light carving faces and focal props out of clean indigo/slate shadows. Target feed-confident average brightness 65–95/255 so dark-room scenes stay readable on mobile feeds.",
    characterConsistency:
      "Maintain exact facial structure, age cues, hair silhouette, wardrobe palette, and signature props defined in Character Reference Sheets (CHAR-ID). Never morph proportions between cuts.",
    environmentConsistency:
      "One-Location Rule: Anchor each Short in 1 primary master environment (max 2) via ENV-ID and use cinematic camera reframing (Wide -> Medium -> Over-the-Shoulder -> Close-up) instead of inventing unrelated sets.",
    cameraLanguage:
      "Mean shot 2.5–3.5s (never > 6s static without visual/HUD evolution). Slow push-ins (100% -> 106–108%), restrained 2.5D parallax, beat cuts, and deliberate stillness at the closing moral dilemma.",
    compositionRules:
      "Reserve bottom 20% unobstructed for clean Arabic subtitles (#FFFFFF with one #F2C14E focal keyword) and keep one top corner clear for minimal series counters/HUD rules. Never bake text into illustrations.",
    animationPhilosophy:
      "80/20 Motion Economy: 70–80% STATIC + EDITORIAL MOTION + AUDIO-DRIVEN holds; reserve AI ANIMATION (max 20–30%) strictly for physical motion with narrative weight. Use free LTX-Video Distilled or Studio 2.5D Motion Engine.",
    typographyRules:
      "Cairo Bold / IBM Plex Sans Arabic Bold in post-production (1–2 lines, max 4 words/line, bottom 20% safe zone). Zero embedded AI text or watermarks inside generated artwork or video clips.",
    storytellingPersonality:
      "Sadaltager persona — 'حكّاء هادي بيقرّب في أوضة مظلمة': natural educated Cairene Egyptian Arabic, warm and intimate, non-spoiler, ending Shorts on moral/hypothetical dilemmas without altering published novel canon.",
    references: [
      {
        id: "REF-ENV-01",
        label: "المرجع البيئي الرئيسي — حارة ليلية (9:16)",
        category: "environment",
        url: "/src/assets/images/visual_bible_cairo_alley_1796820200108.jpg",
        notes: "مرجع الإضاءة الدافئة (#D49B4B) مقابل الظلال الزرقاء الباردة (#15181D / #1F2840) وأسلوب 2.5D.",
      },
      {
        id: "REF-STYLE-02",
        label: "المرجع البصري — غرفة الراوي والمخطوطة (9:16)",
        category: "style",
        url: "/src/assets/images/visual_bible_storyteller_study_1796820198939.jpg",
        notes: "مرجع تباين الكياروسكورو (سطوع 65–95/255)، ملمس الجواش، والمنطقة السفلية الآمنة للترجمة.",
      },
    ],
  };
}

export function createDefaultVoicePreset(): VoicePreset {
  return {
    version: 2,
    lastModified: new Date().toISOString(),
    presetName: "Sadaltager",
    voiceDirection:
      "Calm, warm, intimate Egyptian Arabic storyteller leaning close in a quiet dimly lit room ('حكّاء هادي بيقرّب في أوضة مظلمة'). Measured conversational rhythm, never news-presenter stiff or shouting.",
    accent: "Egyptian Arabic (Cairene)",
    provider: "gemini",
    voiceName: "Sadaltager",
    voiceId: "Sadaltager",
    voiceIdVerified: true,
    modelId: "gemini-3.8-flash-lite-tts",
    pitchSemitones: -1.5,
    speakingSpeed: 1.12,
    eqFrequencyHz: 3000,
    eqGainDb: 2.5,
    stability: 0.46,
    similarityBoost: 0.78,
    style: 0.25,
    useSpeakerBoost: true,
    supportedAudioTags: ["<breath>", "<sigh>", "<gasp>", "<short pause>"],
    notes:
      "يعمل مع Gemini TTS مجاناً عبر مفتاح GEMINI_API_KEY. يتم تطبيق خفض النغمة (-1.5 st) وسرعة (1.12x) وتعزيز الوضوح (~3 kHz) عبر معالجة DSP التلقائية ثم التصدير بمعيار -14.2 LUFS.",
  };
}

export function createSampleProject(
  visualBible: VisualBible,
  voicePreset: VoicePreset,
  instructions: Record<InstructionKey, SystemInstructionDoc>
): NovelProject {
  const now = new Date().toISOString();
  const sampleScript = `تخيّل إنك تمشي في حارة قديمة بالليل… وكل خطوة بتخطيها، ظلك يمشي أسرع منك بنص ثانية.

[وقفة 0.5ث] في البداية هتحسب إن عينك بتخدعك، أو إن نور الفانوس بيتهز من الهوا. بس لما تقف فجأة… وتلاقي ظلك لسه بيتحرك قدامك على الحيط، ساعتها هتعرف إن القاعدة الأولى في الحارة دي اتكسرت.

محدش في العمارة رقم ٧ كان بيتكلم عن الدفتر الجلدي اللي اتساب على مكتب الجد. الدفتر ما كانش فيه أسماء… كان فيه مواعيد، وساعات بتتخصم من عمر اللي يفتحه بعد نص الليل. لو مكانه… هتفتح الدفتر؟`;

  return {
    id: "proj-sample-01",
    createdAt: now,
    updatedAt: now,
    characterReferencesText:
      "CHAR-001 (كريم — الراوي/المراقب): شاب ثلاثيني بمعطف صوف داكن، ملامح هادئة متأملة، عيون واضحة القراءة، إضاءة جانبية دافئة #D49B4B.\nPROP-001 (الدفتر الجلدي): دفتر أثري مغلق بقفل نحاسي قديم.",
    environmentReferencesText:
      "ENV-001 (حارة القاهرة القديمة ليلاً — الموقع الرئيسي): حجارة رطبة تعكس ضوء الفوانيس النحاسي الدافئ (#D49B4B) مقابل ظلال زرقاء داكنة (#15181D / #1F2840).\nENV-002 (غرفة مكتب الجد): مكتب خشبي عتيق، مصباح نحاسي دافئ، وأرفف كتب مظلمة.",
    storyInput: {
      projectTitle: "الحلقة التجريبية — حارس الظلال",
      novelTitle: "دفتر الظلال السبعة (مشروع تجريبي)",
      author: "مؤلف عربي معاصر",
      format: "9:16 Vertical Storytelling (Reels / Shorts)",
      targetDuration: "45-60 ثانية",
      targetAudience: "جمهور السرد الروائي والغموض العربي (18-38 سنة)",
      storySummary:
        "في حارة قديمة بالقاهرة، يكتشف بطل القصة أن ظله يسبق حركته بنصف ثانية كلما مر تحت فوانيس الشارع بعد منتصف الليل، ليقوده هذا الخلل إلى دفتر جلدي غامض في مكتب جده.",
      mainConcept:
        "سؤال وجودي مشوّق: ماذا لو كان ظلك يتذكّر أشياء لم تفعلها بعد؟",
      importantCharacters: "كريم (بطل القصة)، الجد الغائب (صاحب الدفتر).",
      worldRules:
        "الظلال في الحارة تنفصل مؤقتاً بعد منتصف الليل عند الاقتراب من المخطوطة؛ فتح الدفتر ليلاً يخصم ساعات من ذاكرة صاحبه.",
      mainConflict:
        "رغبة كريم في فهم لغز اختفاء جده مقابل ثمن فتح الدفتر المجهول.",
      importantLocations: "حارة القاهرة القديمة، غرفة المكتب ذات المصباح النحاسي.",
      confirmedFacts:
        "١- الظل يسبق الحركة بنصف ثانية تحت الفوانيس.\n٢- الدفتر الجلدي موجود في العمارة رقم ٧ ويحتوي على مواعيد وساعات فقط بدون أسماء.",
      spoilerRestrictions:
        "يُمنع كشف هوية الكاتب الحقيقي للدفتر أو مصير الجد في نهاية الرواية.",
      researchNotes:
        "الإيقاع المطلوب هادئ وحميمي في البداية ثم يتصاعد التوتر عند ذكر القاعدة الأولى.",
    },
    scriptData: {
      status: "approved",
      approvedAt: now,
      modelUsed: "sample-seed",
      hookAlternatives: [
        {
          id: "H1",
          hookText: "تخيّل إنك تمشي في حارة قديمة بالليل… وكل خطوة بتخطيها، ظلك يمشي أسرع منك بنص ثانية.",
          angle: "خطاف حسي غامض يضع المستمع فوراً داخل المشهد",
          isRecommended: true,
          reason: "يبدأ بصورة بصرية واضحة ومباشرة تثير الفضول دون أي مقدمات مفتعلة.",
        },
        {
          id: "H2",
          hookText: "في العمارة رقم ٧، كان فيه دفتر ما فيهوش ولا اسم… بس فيه عدد الساعات اللي فاضلة لك.",
          angle: "خطاف قائم على لغز القاعدة السرية",
          isRecommended: false,
          reason: "قوي لكنه يقفز مباشرة للمكتب قبل تأسيس الجو الليلي للحارة.",
        },
        {
          id: "H3",
          hookText: "لو وقفت تحت نور الفانوس بعد نص الليل، وبصّيت على الأرض… إوعى تتحرك لو ظلك سبقك.",
          angle: "خطاف تحذيري مباشر للمشاهد",
          isRecommended: false,
          reason: "مشوّق لكنه أقرب لأسلوب التحذير السريع من نبرة الحكّاء الهادئ.",
        },
      ],
      selectedHook:
        "تخيّل إنك تمشي في حارة قديمة بالليل… وكل خطوة بتخطيها، ظلك يمشي أسرع منك بنص ثانية.",
      hookSelectionReason:
        "يدخل المستمع في المزاج البصري للحارة الليلية من الثانية الأولى بصوت هادئ وقريب.",
      script: sampleScript,
      narrationNotes:
        "وقفة قصيرة (0.5 ثانية) بعد «بنص ثانية»، وخفض طبقة الصوت عند «ساعتها هتعرف إن القاعدة الأولى…».",
      emotionalDelivery: "بدء حميمي هادئ ثم توتر مكتوم محسوب عند ذكر الدفتر الجلدي وسؤال الختام.",
      estimatedDurationSec: 34,
      sceneDivisions: [
        {
          divisionId: "DIV-1",
          label: "الافتتاحية والظل المتقدم",
          narrationText:
            "تخيّل إنك تمشي في حارة قديمة بالليل… وكل خطوة بتخطيها، ظلك يمشي أسرع منك بنص ثانية.",
          estimatedDurationSec: 10,
          emotionalTone: "همس دافئ غامض",
        },
        {
          divisionId: "DIV-2",
          label: "لحظة التوقف واكتشاف القاعدة",
          narrationText:
            "في البداية هتحسب إن عينك بتخدعك، أو إن نور الفانوس بيتهز من الهوا. بس لما تقف فجأة… وتلاقي ظلك لسه بيتحرك قدامك على الحيط، ساعتها هتعرف إن القاعدة الأولى في الحارة دي اتكسرت.",
          estimatedDurationSec: 13,
          emotionalTone: "تصاعد حذر وتركيز",
        },
        {
          divisionId: "DIV-3",
          label: "المكتب والدفتر الجلدي وسؤال المشاهد",
          narrationText:
            "محدش في العمارة رقم ٧ كان بيتكلم عن الدفتر الجلدي اللي اتساب على مكتب الجد. الدفتر ما كانش فيه أسماء… كان فيه مواعيد، وساعات بتتخصم من عمر اللي يفتحه بعد نص الليل. لو مكانه… هتفتح الدفتر؟",
          estimatedDurationSec: 11,
          emotionalTone: "رصانة وتشويق صامت",
        },
      ],
      factualClaimsToVerify: [
        "رقم العمارة (٧) ومحتوى الدفتر (مواعيد وساعات فقط) مطابقان للحقائق المؤكدة.",
      ],
      spoilerAssessment: "SAFE — لم يتم كشف هوية الجد أو نهاية اللغز.",
      revisions: [
        {
          id: "REV-1",
          createdAt: now,
          label: "المسودة الأولية المعتمدة",
          script: sampleScript,
          selectedHook:
            "تخيّل إنك تمشي في حارة قديمة بالليل… وكل خطوة بتخطيها، ظلك يمشي أسرع منك بنص ثانية.",
          model: "sample-seed",
        },
      ],
    },
    storyboard: [
      {
        sceneId: "SC-001",
        narrationSegment:
          "تخيّل إنك تمشي في حارة قديمة بالليل… وكل خطوة بتخطيها، ظلك يمشي أسرع منك بنص ثانية.",
        estimatedDurationSec: 10,
        narrativePurpose: "تأسيس المكان الليلي الغامض وربط المستمع بالحارة.",
        visualDescription:
          "رجل يسير ببطء في زقاق قاهري حجري عتيق ليلاً تحت ضوء فانوس نحاسي دافئ يتباين مع ظلال زرقاء باردة.",
        characterIdentity: "CHAR-001 كريم — معطف صوف داكن، ظهره نحو الكاميرا على مسافة متوسطة",
        characterPosition: "في الثلث الأوسط الأيمن من الإطار، المنطقة السفلية 20% هادئة للترجمة",
        environment: "ENV-001 حارة القاهرة القديمة ليلاً، أرضية حجرية مبللة وضباب خفيف",
        composition: "لقطة طولية 9:16 بعمق 2.5D، الفانوس المضيء في الثلث العلوي الأيسر، أسفل الإطار فارغ للترجمة",
        cameraAngle: "زاوية منخفضة متوسطة تبرز امتداد الحارة والظلال",
        lighting: "كياروسكورو دافئ (#D49B4B) مقابل ظلال زرقاء (#15181D / #1F2840) بمتوسط سطوع 75/255",
        colorPalette: "#D49B4B, #6D291B, #15181D, #1F2840",
        imagePrompt:
          "Warm painterly 2.5D graphic novel illustration of a mysterious old Cairo alleyway at dusk, lone cloaked figure walking on wet cobblestones, warm amber lantern light #D49B4B contrasting clean cool slate-indigo shadows #15181D and #1F2840, rich gouache and oil brush texture, subtle 10% film grain, balanced mid-tone luminance, unobstructed calm bottom 20% for subtitles, clear top corner, vertical 9:16, no text, no watermarks.",
        referenceAssetsRequired: "REF-ENV-01",
        intendedMovement: "تقدم بطيء للكاميرا للأمام بنسبة 5% مع اهتزاز خفيف لضوء الفانوس",
        animationRequirements: "تحريك خفيف للضباب وتوهج الفانوس مع استطالة الظل على الجدار",
        soundEffects: "خطوات هادئة على حجر رطب + هواء ليلي خفيف",
        subtitleText: "تخيّل إنك تمشي في حارة قديمة بالليل",
        productionMethod: "AI ANIMATION",
        status: "approved",
      },
      {
        sceneId: "SC-002",
        narrationSegment:
          "بس لما تقف فجأة… وتلاقي ظلك لسه بيتحرك قدامك على الحيط، ساعتها هتعرف إن القاعدة الأولى في الحارة دي اتكسرت.",
        estimatedDurationSec: 13,
        narrativePurpose: "خلق الصدمة البصرية الصامتة عبر حركة الظل المستقلة مع عداد القاعدة.",
        visualDescription:
          "لقطة مقربة للظل الممتد على الجدار الحجري القديم بينما يتجمد الجسم في الحافة الجانبية للإطار.",
        characterIdentity: "CHAR-001 كريم — لقطة جانبية جزئية؛ الظل هو البطل البصري على الجدار",
        characterPosition: "الظل ممدود قطرياً عبر الجدار الحجري في منتصف الإطار",
        environment: "ENV-001 جدار الحارة الحجري أسفل المشربية الخشبية",
        composition: "إطار مائل طفيف يركز على التباين بين الجسد الثابت والظل المتحرك، أسفل الإطار فارغ",
        cameraAngle: "مستوى العين مع الجدار بزاوية جانبية ضيقة",
        lighting: "ضوء فانوس جانبي دافئ (#D49B4B) يلقي ظلاً طويلاً واضح الحواف على الخلفية الداكنة (#1F2840)",
        colorPalette: "#D49B4B, #15181D, #1F2840",
        imagePrompt:
          "Warm painterly 2.5D graphic novel medium shot of an old Cairo stone wall under warm amber lantern glow #D49B4B, sharp elongated human shadow stretching across the stone while fog lingers below, clean cool indigo shadows #15181D, rich gouache brush texture, subtle 10% film grain, unobstructed bottom 20% for subtitles, 9:16 vertical, no text, no watermarks.",
        referenceAssetsRequired: "REF-ENV-01",
        intendedMovement: "تجميد اللقطة لحظياً ثم دفع مونتاجي بطيء (Editorial Push-in 100% -> 106%)",
        animationRequirements: "ثبات مونتاجي مع دفع بطيء بنسبة 6% وبروز مؤشر القاعدة في الزاوية العليا",
        soundEffects: "توقف مفاجئ للخطوات + نبضة جهير منخفضة مكتومة",
        subtitleText: "تلاقي ظلك لسه بيتحرك على الحيط",
        productionMethod: "EDITORIAL MOTION",
        status: "approved",
      },
      {
        sceneId: "SC-003",
        narrationSegment:
          "محدش في العمارة رقم ٧ كان بيتكلم عن الدفتر الجلدي اللي اتساب على مكتب الجد. الدفتر ما كانش فيه أسماء… كان فيه مواعيد، وساعات بتتخصم من عمر اللي يفتحه بعد نص الليل. لو مكانه… هتفتح الدفتر؟",
        estimatedDurationSec: 11,
        narrativePurpose: "الانتقال إلى غرفة المكتب وتقديم أداة الصراع وسؤال الختام.",
        visualDescription:
          "غرفة مكتب كلاسيكية خافتة الإضاءة؛ دفتر جلدي قديم مفتوح على سطح خشبي تحت مصباح نحاسي دافئ وسط ظلال زرقاء عميقة.",
        characterIdentity: "PROP-001 الدفتر الجلدي المفتوح على مكتب الجد",
        characterPosition: "مركز الثقل البصري على الدفتر المفتوح في الثلث الأوسط",
        environment: "ENV-002 غرفة دراسة قديمة بأرفف كتب مظلمة ومصباح نحاسي",
        composition: "لقطة علوية مائلة 35 درجة نحو سطح المكتب، 9:16، الربع السفلي هادئ للترجمة",
        cameraAngle: "Top-down angled close-medium shot",
        lighting: "بقعة ضوء ذهبية دافئة مركزة (#D49B4B / #6D291B) مقابل ظلال (#15181D / #1F2840)",
        colorPalette: "#D49B4B, #6D291B, #15181D, #1F2840",
        imagePrompt:
          "Warm painterly 2.5D graphic novel illustration of a dimly lit antique wooden desk inside a classical study, open aged leather notebook under a glowing brass lamp #D49B4B, warm terracotta wood tones #6D291B against cool midnight indigo bookshelves #1F2840, rich gouache texture, subtle 10% film grain, calm unobstructed bottom 20% for subtitles, 9:16 vertical, no text, no watermarks.",
        referenceAssetsRequired: "REF-STYLE-02",
        intendedMovement: "حركة كاميرا بطيئة تقترب من صفحات الدفتر",
        animationRequirements: "توقف درامي صامت على الدفتر في الختام",
        soundEffects: "حفيف ورق قديم + تكتكة ساعة بطيئة بعيدة",
        subtitleText: "لو مكانه… هتفتح الدفتر؟",
        productionMethod: "STATIC",
        status: "approved",
      },
    ],
    images: [
      {
        imageId: "IMG-001",
        sceneId: "SC-001",
        provider: "manual",
        model: "Visual Bible Reference",
        originalPrompt:
          "Warm painterly 2.5D graphic novel illustration of a mysterious old Cairo alleyway at dusk...",
        referenceImages: ["REF-ENV-01"],
        settings: { aspect_ratio: "9:16" },
        costCredits: 0,
        version: 1,
        resultUrl: "/src/assets/images/visual_bible_cairo_alley_1796820200108.jpg",
        status: "approved",
        createdAt: now,
      },
      {
        imageId: "IMG-003",
        sceneId: "SC-003",
        provider: "manual",
        model: "Visual Bible Reference",
        originalPrompt:
          "Warm painterly 2.5D graphic novel illustration of a dimly lit antique wooden desk inside a classical study...",
        referenceImages: ["REF-STYLE-02"],
        settings: { aspect_ratio: "9:16" },
        costCredits: 0,
        version: 1,
        resultUrl: "/src/assets/images/visual_bible_storyteller_study_1796820198939.jpg",
        status: "approved",
        createdAt: now,
      },
    ],
    voiceData: {
      status: "draft",
      auditions: [],
    },
    timelineData: {
      status: "draft",
      finalAudioDurationSec: 0,
      finalVideoDurationSec: 0,
      alignmentMethodNote:
        "في انتظار توليد أو رفع ملف التعليق الصوتي الفعلي ثم تشغيل تحليل Gemini لبناء التايم لاين.",
      masterTimeline: [],
      soundDesignPlan: "",
      animationPrompts: [],
      confirmationPoints: [],
    },
    animations: [],
    publishingNotes: "حزمة جاهزة لاستكمال التوليد المجاني للصور والتعليق الصوتي وبناء المونتاج.",
    costLog: [],
    promptSnapshot: {
      capturedAt: now,
      visualBibleVersion: visualBible.version,
      visualBible: JSON.parse(JSON.stringify(visualBible)),
      voicePresetVersion: voicePreset.version,
      voicePreset: JSON.parse(JSON.stringify(voicePreset)),
      instructionVersions: {
        globalRules: { version: instructions.globalRules.version, content: instructions.globalRules.content },
        scriptWriting: { version: instructions.scriptWriting.version, content: instructions.scriptWriting.content },
        storyboardPlanning: { version: instructions.storyboardPlanning.version, content: instructions.storyboardPlanning.content },
        imageGeneration: { version: instructions.imageGeneration.version, content: instructions.imageGeneration.content },
        voiceoverGeneration: { version: instructions.voiceoverGeneration.version, content: instructions.voiceoverGeneration.content },
        audioEditing: { version: instructions.audioEditing.version, content: instructions.audioEditing.content },
        instinctAnimation: { version: instructions.instinctAnimation.version, content: instructions.instinctAnimation.content },
        finalQualityControl: { version: instructions.finalQualityControl.version, content: instructions.finalQualityControl.content },
      },
    },
  };
}
