import { UPLOAD_LIMITS, VIDEO_MAX_SECONDS, VOICE_MAX_SECONDS } from "@lcu/shared/core";
import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { compressImage } from "./image";

export type UploadKind = "image" | "audio" | "video";

const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`;

/** Uploads a file as-is after checking its size, so a phone never sends a file the server will refuse. */
export async function uploadMedia(blob: Blob, kind: UploadKind) {
  const limit = UPLOAD_LIMITS[kind];
  if (blob.size > limit) throw new Error(`${kind === "video" ? "Video" : kind === "audio" ? "Voice note" : "Photo"} is too large (up to ${mb(limit)})`);
  const type = normaliseType(blob.type, kind);
  const r = await api<{ key: string }>("/media", { raw: blob, contentType: type });
  return r.key;
}

export async function uploadImage(file: File | Blob) {
  const blob = file instanceof File ? await compressImage(file) : file;
  return uploadMedia(blob, "image");
}

/** Browsers report recordings as e.g. "audio/webm;codecs=opus" or leave the type empty for .mov files. */
function normaliseType(type: string, kind: UploadKind) {
  const base = type.split(";")[0]!.trim().toLowerCase();
  if (base) return base;
  return kind === "video" ? "video/mp4" : kind === "audio" ? "audio/mp4" : "image/jpeg";
}

/** Reads a video's length without uploading it. */
export function videoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(v.src);
      resolve(v.duration);
    };
    v.onerror = () => resolve(0);
    v.src = URL.createObjectURL(file);
  });
}

export async function checkVideo(file: File) {
  if (file.size > UPLOAD_LIMITS.video) return `That video is ${mb(file.size)}. Keep it under ${mb(UPLOAD_LIMITS.video)}, about ${VIDEO_MAX_SECONDS} seconds.`;
  const d = await videoDuration(file);
  if (d > VIDEO_MAX_SECONDS + 1) return `That video is ${Math.round(d)} seconds. Keep it to ${VIDEO_MAX_SECONDS} seconds.`;
  return null;
}

/** The first recording format this browser supports: iPhone records mp4, Android and desktop webm. */
function recorderType() {
  if (typeof MediaRecorder === "undefined") return null;
  for (const t of ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"]) if (MediaRecorder.isTypeSupported(t)) return t;
  return "";
}

export type RecorderState = "idle" | "recording" | "done" | "denied" | "unsupported";

/** Records a voice note up to the time limit. */
export function useVoiceRecorder() {
  const [state, setState] = useState<RecorderState>(() => (recorderType() === null ? "unsupported" : "idle"));
  const [seconds, setSeconds] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTracks = () => rec.current?.stream.getTracks().forEach((t) => t.stop());
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
      stopTracks();
    },
    [],
  );

  const start = async () => {
    const type = recorderType();
    if (type === null) return setState("unsupported");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setState("denied");
    }
    const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = () => {
      if (timer.current) clearInterval(timer.current);
      stream.getTracks().forEach((t) => t.stop());
      setBlob(new Blob(chunks, { type: r.mimeType || type || "audio/mp4" }));
      setState("done");
    };
    rec.current = r;
    r.start(1000);
    setSeconds(0);
    setBlob(null);
    setState("recording");
    const began = Date.now();
    timer.current = setInterval(() => {
      const s = Math.floor((Date.now() - began) / 1000);
      setSeconds(s);
      if (s >= VOICE_MAX_SECONDS && r.state === "recording") r.stop();
    }, 250);
  };
  const stop = () => rec.current?.state === "recording" && rec.current.stop();
  const reset = () => {
    setBlob(null);
    setSeconds(0);
    setState("idle");
  };
  return { state, seconds, blob, start, stop, reset, max: VOICE_MAX_SECONDS };
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
