/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { X, Heart, Sparkles, BookOpen, ShieldCheck, HeartHandshake } from "lucide-react";
import TiltCard from "./TiltCard";

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onViewStories: () => void;
  hasStories: boolean;
}

export default function ProfileModal({ isOpen, onClose, onViewStories, hasStories }: ProfileModalProps) {
  const [zoomDp, setZoomDp] = useState(false);
  const [timeState, setTimeState] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0, isFuture: false });

  useEffect(() => {
    if (!isOpen) return;

    const updateTimer = () => {
      const weddingDate = new Date("August 8, 2025 00:00:00").getTime();
      const now = new Date().getTime();
      const diff = now - weddingDate;
      const isFuture = diff < 0;
      const absDiff = Math.abs(diff);

      const days = Math.floor(absDiff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((absDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((absDiff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((absDiff % (1000 * 60)) / 1000);

      setTimeState({ days, hours, minutes, seconds, isFuture });
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4 select-none animate-fadeIn">
      <TiltCard
        maxTilt={10}
        scale={1.01}
        className="w-full max-w-sm p-6 rounded-[32px] neumorph-card flex flex-col items-center relative text-center bg-[var(--panel-bg)] border border-[var(--border-color)]/35 shadow-2xl"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer z-15"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Icon */}
        <div className="w-12 h-12 rounded-full bg-[var(--accent-color)]/10 text-[var(--accent-color)] flex items-center justify-center mb-4">
          <HeartHandshake className="w-6 h-6 animate-pulse" />
        </div>

        <h3 className="text-xl font-bold font-serif text-[var(--text-main)] mb-1 flex items-center gap-1.5 justify-center">
          ♥ AmnaShahan
          <Sparkles className="w-4 h-4 text-pink-400 animate-spin-slow" />
        </h3>
        <p className="text-xs text-[var(--text-muted)] mb-5">Our sweet memory archive</p>

        {/* Display Picture with Zoom Trigger */}
        <div className="relative group cursor-zoom-in mb-6">
          <div
            onClick={() => setZoomDp(true)}
            className="w-32 h-32 rounded-full p-1 bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 shadow-xl shadow-pink-500/15"
          >
            <div className="w-full h-full rounded-full border border-white overflow-hidden bg-[var(--panel-bg)]">
              <img
                src="https://proboy.vercel.app/images/dppp.jpg"
                alt="AmnaShahan Profile"
                className="w-full h-full object-cover rounded-full group-hover:scale-105 transition-transform duration-300"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
          <span className="absolute bottom-1 right-1 bg-[var(--accent-color)] text-white text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider shadow-md">
            Click to Zoom
          </span>
        </div>

        {/* Sweet Love Card stats */}
        <div className="w-full bg-slate-900/40 border border-white/5 rounded-2xl p-3.5 mb-5 space-y-3 text-left shadow-md">
          <div className="flex justify-between items-center text-xs">
            <span className="text-[var(--text-muted)] flex items-center gap-1">
              <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400/25" /> Relationship Status
            </span>
            <span className="font-extrabold text-rose-300">Together Forever ♥</span>
          </div>
          <div className="flex justify-between items-center text-xs">
            <span className="text-[var(--text-muted)] flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5 text-cyan-400" /> Wedding Date
            </span>
            <span className="font-semibold text-cyan-300">August 8, 2025</span>
          </div>

          {/* Dynamic Count-up / Countdown Clock */}
          <div className="pt-2 border-t border-white/5">
            <div className="text-[10px] font-bold text-rose-400/95 uppercase tracking-widest mb-1.5 flex items-center gap-1 justify-center">
              <Sparkles className="w-3 h-3 text-amber-400 animate-pulse" />
              {timeState.isFuture ? "Countdown to Wedding" : "Time Since Our Wedding"}
            </div>
            <div className="grid grid-cols-4 gap-1.5 text-center bg-black/35 py-2 px-1.5 rounded-xl border border-white/5 font-mono">
              <div>
                <div className="text-sm font-black text-rose-100 tracking-tight">{timeState.days}</div>
                <div className="text-[8px] text-[var(--text-muted)] uppercase tracking-wider">Days</div>
              </div>
              <div>
                <div className="text-sm font-black text-rose-100 tracking-tight">{timeState.hours}</div>
                <div className="text-[8px] text-[var(--text-muted)] uppercase tracking-wider">Hrs</div>
              </div>
              <div>
                <div className="text-sm font-black text-rose-100 tracking-tight">{timeState.minutes}</div>
                <div className="text-[8px] text-[var(--text-muted)] uppercase tracking-wider">Min</div>
              </div>
              <div>
                <div className="text-sm font-black text-rose-400 tracking-tight animate-pulse">{timeState.seconds}</div>
                <div className="text-[8px] text-[var(--text-muted)] uppercase tracking-wider text-rose-300/80">Sec</div>
              </div>
            </div>
          </div>

          <div className="flex justify-between items-center text-[10px] pt-1.5 border-t border-white/5">
            <span className="text-[var(--text-muted)] flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-400" /> Storage Mode
            </span>
            <span className="font-bold text-emerald-300">Zero-Config Serverless</span>
          </div>
        </div>

        {/* Actions */}
        <div className="w-full space-y-2.5">
          {hasStories ? (
            <button
              onClick={() => {
                onViewStories();
                onClose();
              }}
              className="w-full py-3 bg-[var(--accent-color)] hover:opacity-90 active:scale-98 text-white text-xs font-bold rounded-xl shadow-lg shadow-pink-500/10 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <BookOpen className="w-4 h-4 fill-white/10" />
              View Stories
            </button>
          ) : (
            <div className="text-xs text-[var(--text-muted)] py-2 bg-white/5 rounded-xl border border-white/5">
              No stories present in database
            </div>
          )}
          <button
            onClick={onClose}
            className="w-full py-2.5 bg-white/5 hover:bg-white/10 text-[var(--text-main)] text-xs font-semibold rounded-xl transition-all cursor-pointer"
          >
            Close
          </button>
        </div>
      </TiltCard>

      {/* Full-Zoom Display Picture overlay modal */}
      {zoomDp && (
        <div
          onClick={() => setZoomDp(false)}
          className="fixed inset-0 bg-black/95 flex flex-col items-center justify-center z-50 p-6 cursor-zoom-out animate-fadeIn"
        >
          <div className="max-w-md max-h-[80vh] w-full relative flex flex-col items-center">
            <img
              src="https://proboy.vercel.app/images/dppp.jpg"
              alt="Profile Full-screen view"
              className="max-h-[75vh] max-w-full rounded-2xl shadow-2xl object-contain border border-white/10"
              referrerPolicy="no-referrer"
            />
            <span className="mt-4 text-white/80 text-xs font-serif italic tracking-wide select-none">
              ♥ AmnaShahan (Click anywhere to close)
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
