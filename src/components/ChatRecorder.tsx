/**
 * Studio recorder — turns a conversation into a scrolling video.
 *
 * How it works: the browser's own screen-capture API records the tab while this
 * component drives the chat from the first message to the last at a chosen pace.
 * Everything happens locally; no frame or file leaves the device.
 *
 * Browser support: desktop Chrome / Edge / Firefox (getDisplayMedia + MediaRecorder).
 * If the app is embedded inside an iframe that lacks display-capture permission, the
 * browser refuses and the panel explains how to open the app in its own tab.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw, Square, X } from "lucide-react";
import ChatView from "./ChatView";
import type { Message } from "../types";

interface ChatRecorderProps {
  open: boolean;
  onClose: () => void;
  messages: Message[];
  currentUser: string;
  activeFolder: string;
  chatName: string;
}

interface RecordingResult {
  url: string;
  size: number;
  ext: "mp4" | "webm";
  durationMs: number;
}

type Phase = "idle" | "starting" | "recording" | "paused" | "finishing" | "result";

const NO_MATCHES: number[] = [];
const SPEEDS = [
  { label: "Cinematic", px: 110 },
  { label: "Brisk", px: 280 },
  { label: "Hyper", px: 640 },
];

function pickMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "video/mp4;codecs=avc1.42E01E",
    "video/mp4",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      /* keep looking */
    }
  }
  return "";
}

function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "chat"
  );
}

function friendlyError(error: unknown): string {
  const name = (error as { name?: string } | null)?.name || "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Screen capture was cancelled or blocked. Open the app in its own browser tab (embedded previews can block screen capture) and pick “This tab”.";
  }
  if (name === "NotFoundError") return "No screen or tab was selected. Try again and choose “This tab”.";
  if (name === "NotReadableError") return "The browser could not start capturing this screen. Close other capture tools and try again.";
  return "Recording could not start in this browser. Desktop Chrome or Edge works best.";
}

export default function ChatRecorder({
  open,
  onClose,
  messages,
  currentUser,
  activeFolder,
  chatName,
}: ChatRecorderProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [speedPx, setSpeedPx] = useState(280);
  const [withMic, setWithMic] = useState(false);
  const [visibleCount, setVisibleCount] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const [runId, setRunId] = useState(0);
  const [estimateMs, setEstimateMs] = useState<number | null>(null);
  const [result, setResult] = useState<RecordingResult | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const pausedRef = useRef(false);
  const speedRef = useRef(speedPx);
  const visibleRef = useRef(0);
  const totalRef = useRef(messages.length);
  const finishingRef = useRef(false);
  const resultUrlRef = useRef<string | null>(null);

  useEffect(() => {
    speedRef.current = speedPx;
  }, [speedPx]);

  useEffect(() => {
    totalRef.current = messages.length;
  }, [messages.length]);

  const stopTracks = useCallback(() => {
    try {
      videoStreamRef.current?.getTracks().forEach((track) => track.stop());
    } catch {
      /* ignore */
    }
    try {
      micStreamRef.current?.getTracks().forEach((track) => track.stop());
    } catch {
      /* ignore */
    }
    videoStreamRef.current = null;
    micStreamRef.current = null;
  }, []);

  const revokeResultUrl = useCallback(() => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
  }, []);

  const resetToIdle = useCallback(() => {
    revokeResultUrl();
    setResult(null);
    setError("");
    setElapsed(0);
    setVisibleCount(0);
    visibleRef.current = 0;
    pausedRef.current = false;
    finishingRef.current = false;
    setPhase("idle");
    setRunId((value) => value + 1);
  }, [revokeResultUrl]);

  /** Stop the recorder; its onstop handler builds the file. */
  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    setPhase("finishing");
    try {
      recorder.stop();
    } catch {
      setPhase("idle");
    }
  }, []);

  const closeAll = useCallback(() => {
    finishingRef.current = true;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.onstop = null;
      try {
        recorderRef.current.stop();
      } catch {
        /* ignore */
      }
    }
    stopTracks();
    resetToIdle();
    onClose();
  }, [onClose, resetToIdle, stopTracks]);

  // Cleanup when the overlay unmounts for any reason.
  useEffect(
    () => () => {
      finishingRef.current = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.onstop = null;
        try {
          recorderRef.current.stop();
        } catch {
          /* ignore */
        }
      }
      try {
        videoStreamRef.current?.getTracks().forEach((track) => track.stop());
      } catch {
        /* ignore */
      }
      try {
        micStreamRef.current?.getTracks().forEach((track) => track.stop());
      } catch {
        /* ignore */
      }
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    },
    []
  );

  // Estimate how long the full scroll would take at the selected speed.
  useEffect(() => {
    if (!open || phase !== "idle") return;
    const timer = window.setTimeout(() => {
      const el = scrollRef.current;
      if (!el || visibleCount <= 0 || messages.length === 0) {
        setEstimateMs(null);
        return;
      }
      const avgPx = el.scrollHeight / visibleCount;
      const totalPx = avgPx * messages.length;
      setEstimateMs(Math.max(0, Math.round(((totalPx - el.clientHeight) / speedPx) * 1000)));
    }, 320);
    return () => window.clearTimeout(timer);
  }, [open, phase, speedPx, visibleCount, messages.length]);

  // Live timer while recording or paused.
  useEffect(() => {
    if (phase !== "recording" && phase !== "paused") return;
    const timer = window.setInterval(() => {
      setElapsed(performance.now() - startedAtRef.current);
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase]);

  // Escape closes the studio when nothing is being recorded.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (phase !== "idle" && phase !== "result") return;
      closeAll();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, phase, closeAll]);

  const handleVisibleCount = useCallback((count: number) => {
    visibleRef.current = count;
    setVisibleCount(count);
  }, []);

  const togglePause = useCallback(() => {
    if (phase !== "recording" && phase !== "paused") return;
    pausedRef.current = !pausedRef.current;
    setPhase(pausedRef.current ? "paused" : "recording");
  }, [phase]);

  const startRecording = async () => {
    if (phase !== "idle") return;
    setError("");

    if (messages.length === 0) {
      setError("Open a conversation first, then come back to the studio.");
      return;
    }
    const media = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    if (!media?.getDisplayMedia || typeof MediaRecorder === "undefined") {
      setError(
        "Screen recording needs a desktop browser with screen capture and MediaRecorder (Chrome or Edge on desktop)."
      );
      return;
    }

    finishingRef.current = false;
    setPhase("starting");

    let stream: MediaStream | null = null;
    let mic: MediaStream | null = null;
    try {
      // preferCurrentTab / selfBrowserSurface are Chromium hints (ignored elsewhere),
      // so the current tab is offered first for a clean, chrome-free capture.
      const constraints = {
        video: {
          frameRate: 30,
          displaySurface: "browser",
          preferCurrentTab: true,
          selfBrowserSurface: "include",
          surfaceSwitching: "exclude",
        },
        audio: false,
      } as unknown as DisplayMediaStreamOptions;
      stream = await media.getDisplayMedia(constraints);

      if (withMic && media.getUserMedia) {
        try {
          mic = await media.getUserMedia({ audio: true });
          const micTrack = mic.getAudioTracks()[0];
          if (micTrack) stream.addTrack(micTrack);
        } catch {
          mic = null; // narration is optional; keep recording without it
        }
      }
      videoStreamRef.current = stream;
      micStreamRef.current = mic;

      const mime = pickMime();
      const recorder = new MediaRecorder(stream, {
        ...(mime ? { mimeType: mime } : {}),
        videoBitsPerSecond: 8_000_000,
        audioBitsPerSecond: 128_000,
      });
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        finishingRef.current = true;
        if (rafRef.current) cancelAnimationFrame(rafRef.current);
        stopTracks();
        setError("Recording stopped unexpectedly. Your browser may have ended the capture.");
        setPhase("idle");
      };
      recorder.onstop = () => {
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        const durationMs = Math.max(0, Math.round(performance.now() - startedAtRef.current));
        stopTracks();
        if (finishingRef.current) return;

        const type = recorder.mimeType || mime || "video/webm";
        const blob = new Blob(chunksRef.current, { type: type.split(";")[0] || "video/webm" });
        chunksRef.current = [];
        if (blob.size === 0) {
          setError("The recorder returned an empty file. Try again with a shorter capture.");
          setPhase("idle");
          return;
        }
        const url = URL.createObjectURL(blob);
        resultUrlRef.current = url;
        setResult({ url, size: blob.size, ext: /mp4/i.test(type) ? "mp4" : "webm", durationMs });
        setElapsed(durationMs);
        setPhase("result");
      };

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          if (!finishingRef.current) stopRecording();
        };
      }

      if (scrollRef.current) scrollRef.current.scrollTop = 0;
      pausedRef.current = false;
      recorder.start(1000);
      startedAtRef.current = performance.now();
      setElapsed(0);
      setPhase("recording");

      // Auto-scroll: glide from the first message to the last. When ChatView is
      // still rendering the next batch, the loop waits at the bottom instead of
      // finishing early.
      let last = performance.now();
      const leadInUntil = last + 500;
      let endReachedAt = 0;
      const tick = (now: number) => {
        rafRef.current = requestAnimationFrame(tick);
        const el = scrollRef.current;
        if (!el) return;
        const dt = Math.min(Math.max(now - last, 0), 100);
        last = now;
        if (pausedRef.current || now < leadInUntil) return;

        const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
        if (atBottom && visibleRef.current >= totalRef.current) {
          if (!endReachedAt) endReachedAt = now;
          if (now - endReachedAt > 900) stopRecording();
          return;
        }
        el.scrollTop += (speedRef.current * dt) / 1000;
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (caught) {
      stopTracks();
      if (recorderRef.current) {
        recorderRef.current.onstop = null;
        recorderRef.current = null;
      }
      setPhase("idle");
      setError(friendlyError(caught));
    }
  };

  const download = () => {
    if (!result) return;
    const anchor = document.createElement("a");
    const date = new Date().toISOString().slice(0, 10);
    anchor.href = result.url;
    anchor.download = `our-vault-${slugify(chatName)}-${date}.${result.ext}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  if (!open) return null;

  const recording = phase === "recording" || phase === "paused" || phase === "starting";

  return (
    <div
      className="pb-rec"
      role="dialog"
      aria-modal="true"
      aria-label="Studio — record a scrolling video of this conversation"
    >
      <header className="pb-rec-bar">
        <div className="pb-rec-brand">
          <span className="pb-rec-word">
            Studio<i aria-hidden="true">.</i>
          </span>
          <span className="pb-rec-chat">{chatName}</span>
        </div>
        <div className="pb-rec-actions">
          {recording && (
            <span className="pb-rec-live" aria-live="off">
              <i aria-hidden="true" />
              {phase === "paused" ? "PAUSED" : "REC"} {clock(elapsed)}
            </span>
          )}
          {(phase === "recording" || phase === "paused") && (
            <>
              <button
                type="button"
                className="pb-rec-ghost"
                onClick={togglePause}
                aria-label={phase === "paused" ? "Resume scrolling" : "Pause scrolling"}
              >
                {phase === "paused" ? (
                  <Play size={14} aria-hidden="true" />
                ) : (
                  <Pause size={14} aria-hidden="true" />
                )}
                <span>{phase === "paused" ? "Resume" : "Pause"}</span>
              </button>
              <button
                type="button"
                className="pb-rec-stop"
                onClick={stopRecording}
                aria-label="Stop recording"
              >
                <Square size={12} aria-hidden="true" />
                <span>Stop</span>
              </button>
            </>
          )}
          {!recording && phase !== "finishing" && (
            <button type="button" className="pb-rec-ghost" onClick={closeAll} aria-label="Close studio">
              <X size={15} aria-hidden="true" />
              <span>Close</span>
            </button>
          )}
        </div>
      </header>

      <div className="pb-rec-stage" key={runId}>
        <ChatView
          messages={messages}
          currentUser={currentUser}
          searchQuery=""
          onSearchChange={() => {}}
          activeMatchIndex={-1}
          searchMatches={NO_MATCHES}
          onNavigateSearch={() => {}}
          onOpenMedia={() => {}}
          onOpenMediaSet={() => {}}
          activeFolder={activeFolder}
          enableBgVideo={false}
          recordingMode
          externalScrollRef={scrollRef}
          onVisibleCount={handleVisibleCount}
        />
      </div>

      {phase === "idle" && (
        <div className="pb-rec-dock" role="group" aria-label="Recording options">
          <div className="pb-rec-dock-row">
            <span className="pb-rec-label">Scroll speed</span>
            <div className="pb-rec-pills" role="group" aria-label="Scroll speed">
              {SPEEDS.map((speed) => (
                <button
                  key={speed.label}
                  type="button"
                  className="pb-rec-pill"
                  aria-pressed={speedPx === speed.px}
                  onClick={() => setSpeedPx(speed.px)}
                >
                  {speed.label}
                  <em>{speed.px} px/s</em>
                </button>
              ))}
            </div>
          </div>

          <div className="pb-rec-dock-row pb-rec-dock-meta">
            <button
              type="button"
              className="pb-rec-pill"
              aria-pressed={withMic}
              onClick={() => setWithMic((value) => !value)}
            >
              Microphone narration
              <em>{withMic ? "on" : "off"}</em>
            </button>
            <span className="pb-rec-estimate">
              {messages.length.toLocaleString()} messages
              {estimateMs !== null ? ` · ≈ ${clock(estimateMs)} at this speed` : ""}
            </span>
            <span className="pb-rec-tip">
              Choose “This tab” in the share dialog for the cleanest capture. Press Stop anytime.
            </span>
          </div>

          {error && (
            <p className="pb-rec-error" role="alert">
              {error}
            </p>
          )}

          <div className="pb-rec-dock-actions">
            <button
              type="button"
              className="pb-rec-start"
              onClick={() => void startRecording()}
              disabled={messages.length === 0 || phase !== "idle"}
            >
              {messages.length === 0 ? "Open a conversation first" : "Start recording"}
              <span aria-hidden="true">●</span>
            </button>
          </div>
        </div>
      )}

      {phase === "starting" && (
        <div className="pb-rec-dock">
          <p className="pb-rec-note" role="status">
            Waiting for you to pick a screen or tab to share…
          </p>
        </div>
      )}

      {phase === "finishing" && (
        <div className="pb-rec-dock">
          <p className="pb-rec-note" role="status">
            Finishing the recording…
          </p>
        </div>
      )}

      {phase === "result" && result && (
        <div className="pb-rec-result" role="group" aria-label="Recording finished">
          <div className="pb-rec-result-card">
            <p className="pb-rec-kicker">Recording ready</p>
            <h2 className="pb-rec-title">
              Your chat film<span aria-hidden="true">.</span>
            </h2>
            <video className="pb-rec-preview" src={result.url} controls playsInline />
            <p className="pb-rec-note">
              {clock(result.durationMs)} long · {(result.size / (1024 * 1024)).toFixed(1)} MB ·{" "}
              {result.ext.toUpperCase()} · saved only to this device
            </p>
            <div className="pb-rec-result-actions">
              <button type="button" className="pb-rec-start" onClick={download}>
                <Download size={15} aria-hidden="true" />
                Download {result.ext.toUpperCase()}
              </button>
              <button type="button" className="pb-rec-ghost" onClick={resetToIdle}>
                <RotateCcw size={15} aria-hidden="true" />
                Record again
              </button>
              <button type="button" className="pb-rec-ghost" onClick={closeAll}>
                <X size={15} aria-hidden="true" />
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
