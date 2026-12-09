/**
 * Real Web Audio API post-processing for Sadaltager narrator preset:
 * - Applies adjustable peaking EQ around 3 kHz (user-controlled gain dB, never invented)
 * - Applies pitch shift in semitones & playback speed via OfflineAudioContext resampling
 * - Encodes processed output to standard 16-bit PCM WAV for clean playback, download, and Gemini audio analysis
 */

export interface AudioProcessingOptions {
  pitchSemitones: number;
  speed: number;
  eqFrequencyHz: number;
  eqGainDb: number;
}

export async function measureAudioDurationSec(blobOrBase64: Blob | string, mimeType = "audio/wav"): Promise<number> {
  const arrayBuffer =
    typeof blobOrBase64 === "string"
      ? base64ToArrayBuffer(blobOrBase64, mimeType)
      : await blobOrBase64.arrayBuffer();

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    return Number(decoded.duration.toFixed(3));
  } finally {
    await ctx.close();
  }
}

export async function processVoiceAudio(
  base64OrBlob: string | Blob,
  mimeType: string,
  options: AudioProcessingOptions
): Promise<{
  wavBlob: Blob;
  wavBase64: string;
  objectUrl: string;
  durationSec: number;
}> {
  const inputBuffer =
    typeof base64OrBlob === "string"
      ? base64ToArrayBuffer(base64OrBlob, mimeType)
      : await base64OrBlob.arrayBuffer();

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const liveCtx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await liveCtx.decodeAudioData(inputBuffer.slice(0));
  } finally {
    await liveCtx.close();
  }

  // Compute combined playbackRate ratio from semitone shift + speed
  // Note: OfflineAudioContext resamples cleanly via BufferSource playbackRate
  const pitchFactor = Math.pow(2, options.pitchSemitones / 12);
  const safeSpeed = Math.min(1.5, Math.max(0.65, options.speed || 1));
  const combinedRate = Math.min(1.8, Math.max(0.5, pitchFactor * safeSpeed));

  const outputDuration = Math.max(0.1, decoded.duration / combinedRate);
  const sampleRate = decoded.sampleRate || 44100;
  const frameCount = Math.ceil(outputDuration * sampleRate);

  const offline = new OfflineAudioContext(
    decoded.numberOfChannels,
    frameCount,
    sampleRate
  );

  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.playbackRate.value = combinedRate;

  const eqFilter = offline.createBiquadFilter();
  eqFilter.type = "peaking";
  eqFilter.frequency.value = options.eqFrequencyHz || 3000;
  eqFilter.Q.value = 1.1;
  eqFilter.gain.value = Number(options.eqGainDb) || 0;

  source.connect(eqFilter);
  eqFilter.connect(offline.destination);
  source.start(0);

  const rendered = await offline.startRendering();
  const wavBuffer = encodeAudioBufferToWav(rendered);
  const wavBlob = new Blob([wavBuffer], { type: "audio/wav" });
  const wavBase64 = arrayBufferToBase64(wavBuffer);
  const objectUrl = URL.createObjectURL(wavBlob);

  return {
    wavBlob,
    wavBase64,
    objectUrl,
    durationSec: Number(rendered.duration.toFixed(3)),
  };
}

export function base64ToArrayBuffer(base64: string, _mime?: string): ArrayBuffer {
  const clean = base64.includes(",") ? base64.split(",")[1] : base64;
  const binary = atob(clean);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function encodeAudioBufferToWav(audioBuffer: AudioBuffer): ArrayBuffer {
  const numChannels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;

  const length = audioBuffer.length * numChannels * (bitDepth / 8);
  const buffer = new ArrayBuffer(44 + length);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + length, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * (bitDepth / 8), true);
  view.setUint16(32, numChannels * (bitDepth / 8), true);
  view.setUint16(34, bitDepth, true);
  writeString(36, "data");
  view.setUint32(40, length, true);

  let offset = 44;
  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }

  for (let i = 0; i < audioBuffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(
        offset,
        sample < 0 ? sample * 0x8000 : sample * 0x7fff,
        true
      );
      offset += 2;
    }
  }

  return buffer;
}
