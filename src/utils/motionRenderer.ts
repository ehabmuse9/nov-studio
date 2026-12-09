export type MotionStyle25D = "push-in" | "pull-out" | "pan-left" | "pan-right";

export interface Local25dMotionOptions {
  imageUrl: string;
  durationSec?: number;
  aspectRatio?: string;
  motionStyle?: MotionStyle25D;
}

export interface Local25dMotionResult {
  blobUrl: string;
  videoDataUrl: string;
  mimeType: string;
  durationSec: number;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("تعذر تحميل الصورة المرجعية لتشغيل التحريك المحلي."));
    img.src = src;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("تعذر تحويل مقطع الفيديو المحلي."));
    reader.readAsDataURL(blob);
  });
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

export async function renderLocal25dMotionClip({
  imageUrl,
  durationSec = 3.5,
  aspectRatio = "9:16",
  motionStyle = "push-in",
}: Local25dMotionOptions): Promise<Local25dMotionResult> {
  if (typeof document === "undefined" || typeof MediaRecorder === "undefined") {
    throw new Error("المتصفح الحالي لا يدعم محرك تسجيل الفيديو المحلي (MediaRecorder).");
  }

  const safeDuration = Math.min(8, Math.max(1.5, Number(durationSec) || 3.5));
  const isLandscape = aspectRatio.includes("16:9");
  const is34 = aspectRatio.includes("3:4");
  const width = isLandscape ? 1024 : is34 ? 648 : 576;
  const height = isLandscape ? 576 : is34 ? 864 : 1024;

  const img = await loadImageElement(imageUrl);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("تعذر تهيئة سياق الرسم 2.5D على المتصفح.");
  }

  const preferredMimes = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  const mimeType =
    preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || "video/webm";

  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 2_200_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  // Pre-seed deterministic floating atmospheric dust motes
  const motes = Array.from({ length: 24 }, (_, idx) => ({
    x: ((idx * 73) % 100) / 100,
    y: ((idx * 41) % 100) / 100,
    r: 1.2 + (idx % 3) * 0.7,
    speedY: 0.015 + (idx % 5) * 0.006,
    driftX: ((idx % 2 === 0 ? 1 : -1) * (0.006 + (idx % 4) * 0.003)),
    alpha: 0.14 + (idx % 4) * 0.06,
  }));

  const drawFrame = (progress: number) => {
    const eased = easeInOutSine(Math.min(1, Math.max(0, progress)));

    // Cover-fit image base scale
    const coverScale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
    let zoom = 1.0;
    let offsetX = 0;
    let offsetY = 0;

    if (motionStyle === "push-in") {
      zoom = 1.0 + 0.075 * eased;
      offsetY = -height * 0.012 * eased;
    } else if (motionStyle === "pull-out") {
      zoom = 1.075 - 0.075 * eased;
      offsetY = height * 0.01 * eased;
    } else if (motionStyle === "pan-left") {
      zoom = 1.08;
      offsetX = width * 0.03 * (0.5 - eased);
    } else {
      zoom = 1.08;
      offsetX = -width * 0.03 * (0.5 - eased);
    }

    const drawW = img.naturalWidth * coverScale * zoom;
    const drawH = img.naturalHeight * coverScale * zoom;
    const drawX = (width - drawW) / 2 + offsetX;
    const drawY = (height - drawH) / 2 + offsetY;

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    // Subtle warm amber lantern vignette pulse (#D49B4B) preserving readable center & bottom subtitle safe zone
    const pulse = 0.06 + 0.04 * Math.sin(progress * Math.PI * 2);
    const glowGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.38,
      width * 0.1,
      width * 0.5,
      height * 0.45,
      width * 0.85
    );
    glowGrad.addColorStop(0, `rgba(212, 155, 75, ${pulse.toFixed(3)})`);
    glowGrad.addColorStop(0.65, "rgba(21, 24, 29, 0.03)");
    glowGrad.addColorStop(1, "rgba(15, 18, 25, 0.28)");
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, width, height);

    // Drifting warm dust motes (avoiding bottom 20% subtitle safe area)
    for (const m of motes) {
      const mx = ((m.x + m.driftX * progress * 3) % 1 + 1) % 1;
      const my = ((m.y - m.speedY * progress * 3) % 0.78 + 0.78) % 0.78;
      ctx.beginPath();
      ctx.arc(mx * width, my * height, m.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(242, 193, 78, ${m.alpha})`;
      ctx.fill();
    }
  };

  const stoppedPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
  });

  recorder.start(100);
  const fps = 30;
  const totalFrames = Math.max(24, Math.round(safeDuration * fps));
  const frameDelayMs = Math.round(1000 / fps);

  for (let frame = 0; frame < totalFrames; frame++) {
    drawFrame(frame / Math.max(1, totalFrames - 1));
    await new Promise((r) => setTimeout(r, frameDelayMs));
  }

  recorder.stop();
  const blob = await stoppedPromise;
  const blobUrl = URL.createObjectURL(blob);
  const videoDataUrl = await blobToDataUrl(blob);

  return {
    blobUrl,
    videoDataUrl,
    mimeType,
    durationSec: safeDuration,
  };
}
