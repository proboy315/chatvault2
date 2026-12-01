/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { Play, RefreshCw } from "lucide-react";

interface CustomVideoPlayerProps {
  src: string;
  onEnded?: () => void;
}

export default function CustomVideoPlayer({ src, onEnded }: CustomVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const loadTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    setIsPlaying(true);
    setProgress(0);
    setCurrentTime(0);
    setIsLoading(true);
    setHasError(false);
    
    if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
    loadTimeoutRef.current = window.setTimeout(() => {
      if (isLoading) {
        setHasError(true);
        setIsLoading(false);
      }
    }, 15000);

    return () => {
      if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
    };
  }, [src]);

  const handlePlayPause = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const curr = videoRef.current.currentTime;
    const dur = videoRef.current.duration || 0;
    setCurrentTime(curr);
    setDuration(dur);
    if (dur > 0) {
      setProgress((curr / dur) * 100);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!videoRef.current) return;
    const newProgress = parseFloat(e.target.value);
    const dur = videoRef.current.duration || 0;
    const targetTime = (newProgress / 100) * dur;
    videoRef.current.currentTime = targetTime;
    setProgress(newProgress);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!videoRef.current) return;
    const val = parseFloat(e.target.value);
    setVolume(val);
    videoRef.current.volume = val;
    setIsMuted(val === 0);
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    const muted = !isMuted;
    setIsMuted(muted);
    videoRef.current.muted = muted;
  };

  const changeSpeed = (rate: number) => {
    if (!videoRef.current) return;
    setPlaybackRate(rate);
    videoRef.current.playbackRate = rate;
  };

  const formatTime = (timeInSecs: number) => {
    const mins = Math.floor(timeInSecs / 60);
    const secs = Math.floor(timeInSecs % 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const handleRetry = () => {
    setHasError(false);
    setIsLoading(true);
    if (videoRef.current) {
      videoRef.current.load();
      videoRef.current.play().catch(() => {});
    }
    if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
    loadTimeoutRef.current = window.setTimeout(() => {
      if (isLoading) {
        setHasError(true);
        setIsLoading(false);
      }
    }, 15000);
  };

  return (
    <div className="relative max-h-[70vh] w-full flex items-center justify-center bg-black rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
      <video
        ref={videoRef}
        src={src}
        autoPlay
        playsInline
        preload="metadata"
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={(e) => {
          handleTimeUpdate();
          setIsLoading(false);
          if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
        }}
        onLoadStart={() => setIsLoading(true)}
        onCanPlay={() => {
          setIsLoading(false);
          if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
        }}
        onPlaying={() => {
          setIsLoading(false);
          if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
        }}
        onWaiting={() => setIsLoading(true)}
        onEnded={onEnded}
        onError={(e) => {
          console.error("CustomVideoPlayer error:", e);
          setHasError(true);
          setIsLoading(false);
          if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
        }}
        className="max-h-[70vh] max-w-full"
      />

      {/* Loading Overlay */}
      {isLoading && !hasError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40 backdrop-blur-xs z-10 pointer-events-none">
          <div className="w-10 h-10 rounded-full border-2 border-white/20 border-t-[var(--accent-color)] animate-spin mb-2" />
          <span className="text-xs text-white/80 font-medium font-serif select-none">Loading video...</span>
        </div>
      )}

      {/* Error Overlay with Retry */}
      {hasError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-6 text-center z-20 pointer-events-auto">
          <svg className="w-12 h-12 text-rose-500 mb-3 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h4 className="text-sm font-bold text-white mb-1 font-serif">Could not play video</h4>
          <p className="text-xs text-white/60 max-w-xs">The media file might be loading slowly or format isn't supported.</p>
          <button
            onClick={handleRetry}
            className="mt-4 px-6 py-2 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-rose-500/25"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Center Play Button Overlay (only when paused) */}
      {!isPlaying && !hasError && (
        <div
          onClick={handlePlayPause}
          className="absolute inset-0 flex items-center justify-center bg-black/40 cursor-pointer"
        >
          <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center hover:scale-105 transition-transform">
            <Play className="w-8 h-8 text-white fill-white ml-1" />
          </div>
        </div>
      )}

      {/* ===== CONTROLS - ALWAYS VISIBLE, LARGER, RESPONSIVE ===== */}
      <div
        className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/90 via-black/60 to-transparent backdrop-blur-xs flex flex-col gap-2 z-10"
      >
        {/* Progress Timeline */}
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-mono text-white/90 select-none">
            {formatTime(currentTime)}
          </span>
          <input
            type="range"
            min="0"
            max="100"
            step="0.1"
            value={progress}
            onChange={handleSeek}
            className="flex-1 accent-[var(--accent-color)] h-2 cursor-pointer rounded-lg appearance-none bg-white/30 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-rose-500 [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:shadow-rose-500/40 hover:[&::-webkit-slider-thumb]:scale-110 transition-all"
          />
          <span className="text-[10px] font-mono text-white/90 select-none">
            {formatTime(duration)}
          </span>
        </div>

        {/* Lower row - larger buttons */}
        <div className="flex items-center justify-between mt-1">
          <div className="flex items-center gap-4">
            <button
              onClick={handlePlayPause}
              className="text-white hover:text-[var(--accent-color)] transition-colors cursor-pointer p-1"
            >
              {isPlaying ? (
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                  <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                </svg>
              ) : (
                <Play className="w-5 h-5 fill-white" />
              )}
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={toggleMute}
                className="text-white hover:text-[var(--accent-color)] transition-colors cursor-pointer p-1"
              >
                {isMuted || volume === 0 ? (
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77zM4.3 8.3H1.5v7.4h2.8l4.7 4.7v-16.8L4.3 8.3z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                  </svg>
                )}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="w-16 h-1.5 accent-white cursor-pointer bg-white/30 rounded-lg appearance-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[9px] text-white/50 font-bold uppercase tracking-wider select-none">
              Speed:
            </span>
            <div className="flex bg-white/10 rounded-lg p-0.5 border border-white/10">
              {[0.5, 1, 1.5, 2].map((r) => (
                <button
                  key={r}
                  onClick={() => changeSpeed(r)}
                  className={`text-[9px] font-bold px-2 py-1 rounded-md transition-all cursor-pointer ${
                    playbackRate === r
                      ? "bg-[var(--accent-color)] text-white"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  {r}x
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
