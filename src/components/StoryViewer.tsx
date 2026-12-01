/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from "react";
import { Story } from "../types";
import { X, Play, Pause, ChevronLeft, ChevronRight } from "lucide-react";
import { buildVaultMediaUrl } from "../utils/crypto";

interface StoryViewerProps {
  stories: Story[];
  isOpen: boolean;
  onClose: () => void;
  initialIndex?: number;
  activeFolder?: string;
}

export default function StoryViewer({ stories, isOpen, onClose, initialIndex = 0, activeFolder = "data" }: StoryViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isVideoLoading, setIsVideoLoading] = useState(false);
  const progressTimerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const remainingTimeRef = useRef<number>(5000); // 5s per story
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const normalizeMediaUri = (uri: string): string => {
    return buildVaultMediaUrl(uri, activeFolder);
  };

  const currentStory = stories[currentIndex];
  const fileUrl = currentStory ? normalizeMediaUri(currentStory.uri) : "";
  const isVideo = fileUrl.endsWith(".mp4") || fileUrl.includes("video");

  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(initialIndex);
      resetStory(initialIndex);
    } else {
      clearTimer();
    }
    return () => clearTimer();
  }, [isOpen, initialIndex]);

  const clearTimer = () => {
    if (progressTimerRef.current) {
      window.cancelAnimationFrame(progressTimerRef.current);
      progressTimerRef.current = null;
    }
  };

  const resetStory = (idx: number) => {
    clearTimer();
    setProgress(0);
    remainingTimeRef.current = 5000;
    startTimeRef.current = Date.now();
    setIsPaused(false);

    // Dynamic checks for story videos
    const nextStory = stories[idx];
    const nextUrl = nextStory ? normalizeMediaUri(nextStory.uri) : "";
    const nextIsVideo = nextUrl.endsWith(".mp4") || nextUrl.includes("video");

    if (nextIsVideo) {
      setIsVideoLoading(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.currentTime = 0;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } else {
      setIsVideoLoading(false);
      startProgressLoop();
    }
  };

  const startProgressLoop = () => {
    clearTimer();
    if (isVideo) return; // Video controls its own progress loop

    startTimeRef.current = Date.now() - (5000 - remainingTimeRef.current);

    const updateProgress = () => {
      if (isPaused) return;

      const elapsed = Date.now() - startTimeRef.current;
      const pct = Math.min((elapsed / 5000) * 100, 100);
      setProgress(pct);

      if (pct >= 100) {
        handleNext();
      } else {
        progressTimerRef.current = window.requestAnimationFrame(updateProgress);
      }
    };

    progressTimerRef.current = window.requestAnimationFrame(updateProgress);
  };

  const handleNext = () => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      resetStory(currentIndex + 1);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
      resetStory(currentIndex - 1);
    } else {
      resetStory(0); // Restart first slide
    }
  };

  const togglePause = () => {
    if (isPaused) {
      // Resume
      setIsPaused(false);
      if (videoRef.current) {
        videoRef.current.play().catch(() => {});
      } else {
        startTimeRef.current = Date.now() - (progress / 100) * 5000;
        startProgressLoop();
      }
    } else {
      // Pause
      setIsPaused(true);
      if (videoRef.current) {
        videoRef.current.pause();
      } else {
        clearTimer();
        const elapsed = Date.now() - startTimeRef.current;
        remainingTimeRef.current = Math.max(0, 5000 - elapsed);
      }
    }
  };

  const handleVideoTimeUpdate = () => {
    if (!videoRef.current) return;
    const curr = videoRef.current.currentTime;
    const dur = videoRef.current.duration || 1;
    setProgress((curr / dur) * 100);
  };

  if (!isOpen || stories.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-between bg-black/95 select-none md:p-6">
      {/* Top Indicators */}
      <div className="w-full max-w-lg mx-auto p-4 space-y-3.5 z-10 relative">
        {/* Progress bars */}
        <div className="flex gap-1.5 w-full">
          {stories.map((_, idx) => {
            let widthVal = 0;
            if (idx < currentIndex) widthVal = 100;
            if (idx === currentIndex) widthVal = progress;

            return (
              <div key={idx} className="h-1 flex-1 bg-white/20 rounded-full overflow-hidden">
                <div
                  style={{ width: `${widthVal}%` }}
                  className="h-full bg-white rounded-full transition-all duration-75"
                />
              </div>
            );
          })}
        </div>

        {/* Profile header and controls */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[var(--accent-color)] border border-white/20 overflow-hidden flex items-center justify-center">
              <img
                src="https://proboy.vercel.app/images/dppp.jpg"
                alt="Amna"
                className="w-full h-full object-cover animate-pulse"
              />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white font-serif tracking-wide">
                ♥ AmnaShahan
              </h4>
              {currentStory.timestamp_ms && (
                <span className="text-[10px] text-white/60">
                  {new Date(currentStory.timestamp_ms).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={togglePause}
              className="p-1.5 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              {isPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4 fill-current" />}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div
        onClick={togglePause}
        className="flex-1 max-w-lg w-full mx-auto relative flex items-center justify-center cursor-pointer px-4"
      >
        {/* Media */}
        {isVideo ? (
          <div className="relative w-full h-full flex items-center justify-center">
            <video
              ref={videoRef}
              src={fileUrl}
              controls={false}
              autoPlay
              loop={false}
              playsInline
              onTimeUpdate={handleVideoTimeUpdate}
              onEnded={handleNext}
              onLoadStart={() => setIsVideoLoading(true)}
              onCanPlay={() => setIsVideoLoading(false)}
              onPlaying={() => setIsVideoLoading(false)}
              onWaiting={() => setIsVideoLoading(true)}
              onError={(e) => {
                console.error("Story video load failed:", e);
                setIsVideoLoading(false);
                // Gracefully move to next story after a small pause to avoid freezing
                setTimeout(handleNext, 1200);
              }}
              className="max-h-[75vh] md:max-h-[80vh] w-full object-contain rounded-2xl shadow-2xl"
            />
            {isVideoLoading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 backdrop-blur-xs rounded-2xl z-10">
                <div className="w-10 h-10 rounded-full border-2 border-white/20 border-t-[var(--accent-color)] animate-spin mb-2" />
                <span className="text-xs text-white/80 font-medium font-serif select-none">Loading sweet story...</span>
              </div>
            )}
          </div>
        ) : (
          <img
            src={fileUrl}
            alt="Story content"
            onError={(e) => {
              console.error("Story image load failed:", e);
              // Gracefully move to next story
              setTimeout(handleNext, 1200);
            }}
            className="max-h-[75vh] md:max-h-[80vh] w-full object-contain rounded-2xl shadow-2xl"
            referrerPolicy="no-referrer"
          />
        )}

        {/* Story Overlay Caption Text */}
        {currentStory.title && (
          <div className="absolute bottom-6 left-6 right-6 p-4 rounded-xl bg-black/60 text-white text-center text-sm font-medium backdrop-blur-md select-text">
            {currentStory.title}
          </div>
        )}

        {/* Arrow Navigation (hidden on small mobile tabs) */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            handlePrev();
          }}
          className="absolute -left-12 top-1/2 -translate-y-1/2 hidden md:flex w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 items-center justify-center text-white cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleNext();
          }}
          className="absolute -right-12 top-1/2 -translate-y-1/2 hidden md:flex w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 items-center justify-center text-white cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Touch Tap Navigation Areas (Left 30% goes back, Right 70% goes forward) */}
      <div className="absolute inset-x-0 top-24 bottom-16 max-w-lg mx-auto flex z-0 pointer-events-none">
        <div
          onClick={(e) => {
            e.stopPropagation();
            handlePrev();
          }}
          className="w-1/3 h-full pointer-events-auto"
        />
        <div
          onClick={(e) => {
            e.stopPropagation();
            handleNext();
          }}
          className="w-2/3 h-full pointer-events-auto"
        />
      </div>

      {/* Bottom spacer on mobile */}
      <div className="h-6 shrink-0" />
    </div>
  );
}
