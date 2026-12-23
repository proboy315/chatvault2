/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect } from "react";
import { AppSettings } from "../types";
import {
  X,
  Palette,
  Eye,
  Type,
  Music,
  User,
  Power,
  Music4,
  Music2,
  Trash2,
  Sparkles,
  EyeOff,
} from "lucide-react";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (newSettings: AppSettings) => void;
  participants: string[];
  bgMusicPlaying: boolean;
  onToggleBgMusic: () => void;
  onUploadBgMusic: (file: File) => void;
  onLogout: () => void;
  onTriggerConfetti: () => void;
}

const THEME_OPTIONS = [
  { id: "pink", name: "Pink Aura", color: "#f06292" },
  { id: "rosegold", name: "Rose Gold", color: "#b76e79" },
  { id: "lavender", name: "Lavender Glow", color: "#9c7cf4" },
  { id: "midnight", name: "Midnight Void", color: "#4b4b6b" },
  { id: "sunset", name: "Sunset Kiss", color: "#f97316" },
  { id: "forest", name: "Forest Canopy", color: "#10b981" },
  { id: "ocean", name: "Ocean Deep", color: "#0ea5e9" },
  { id: "blush", name: "Cheek Blush", color: "#f472b6" },
] as const;

export default function SettingsModal({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  participants,
  bgMusicPlaying,
  onToggleBgMusic,
  onUploadBgMusic,
  onLogout,
  onTriggerConfetti,
}: SettingsModalProps) {
  const musicInputRef = useRef<HTMLInputElement>(null);
  const [activeTheme, setActiveTheme] = useState(settings.theme);
  const [activeWallpaper, setActiveWallpaper] = useState(settings.wallpaper);
  const [activeFontSize, setActiveFontSize] = useState(settings.fontSize);
  const [activeUser, setActiveUser] = useState(settings.currentUser);
  const [activeBgVideo, setActiveBgVideo] = useState(settings.enableBgVideo || false);
  const [activeHideButtons, setActiveHideButtons] = useState(settings.hideButtons || false);

  useEffect(() => {
    if (isOpen) {
      setActiveTheme(settings.theme);
      setActiveWallpaper(settings.wallpaper);
      setActiveFontSize(settings.fontSize);
      setActiveUser(settings.currentUser);
      setActiveBgVideo(settings.enableBgVideo || false);
      setActiveHideButtons(settings.hideButtons || false);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleSave = () => {
    onUpdateSettings({
      ...settings,
      theme: activeTheme,
      wallpaper: activeWallpaper,
      fontSize: activeFontSize,
      currentUser: activeUser,
      enableBgVideo: activeBgVideo,
      hideButtons: activeHideButtons,
    });
    onClose();
  };

  const handleMusicUploadClick = () => {
    musicInputRef.current?.click();
  };

  const handleMusicFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadBgMusic(file);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 select-none animate-fadeIn">
      {/* Modal Box */}
      <div className="w-full max-w-md p-6 rounded-[28px] neumorph-card relative z-10 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex justify-between items-center border-b border-[var(--border-color)] pb-3 mb-5">
          <div className="flex items-center gap-2 text-[var(--text-main)]">
            <Palette className="w-5 h-5 text-[var(--accent-color)]" />
            <h3 className="text-lg font-serif font-bold">Preferences</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full hover:bg-black/5 text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-5">
          {/* Section: Themes */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1">
              🎨 Aura Color Theme
            </label>
            <div className="grid grid-cols-4 gap-2">
              {THEME_OPTIONS.map((opt) => (
                <div
                  key={opt.id}
                  onClick={() => setActiveTheme(opt.id)}
                  style={{ backgroundColor: opt.color }}
                  className={`py-3.5 px-1 rounded-xl cursor-pointer text-center text-[10px] font-bold text-white shadow-sm border-2 transition-all hover:scale-[1.03] ${
                    activeTheme === opt.id
                      ? "border-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/20 scale-105"
                      : "border-transparent"
                  }`}
                >
                  {opt.id === "midnight" ? "Dark" : opt.name.split(" ")[0]}
                </div>
              ))}
            </div>
          </div>

          {/* Section: Wallpaper */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1">
              <Eye className="w-4 h-4 text-[var(--accent-color)]" /> Visual Canvas Overlay
            </label>
            <select
              value={activeWallpaper}
              onChange={(e) => setActiveWallpaper(e.target.value as any)}
              className="w-full py-2.5 px-4 rounded-xl border-none neumorph-inset bg-[var(--panel-bg)] text-xs font-semibold text-[var(--text-main)] focus:outline-none"
            >
              <option value="hearts">♥ Floating Hearts Pattern</option>
              <option value="sparkles">✦ Magic Sparkles</option>
              <option value="clean">⬜ Pure Minimalist Slate</option>
            </select>
          </div>

          {/* Section: Font Size */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1">
              <Type className="w-4 h-4 text-[var(--accent-color)]" /> Message Font Size
            </label>
            <select
              value={activeFontSize}
              onChange={(e) => setActiveFontSize(e.target.value as any)}
              className="w-full py-2.5 px-4 rounded-xl border-none neumorph-inset bg-[var(--panel-bg)] text-xs font-semibold text-[var(--text-main)] focus:outline-none"
            >
              <option value="small">Small Typography</option>
              <option value="normal">Normal Legibility</option>
              <option value="large">Large Comfortable</option>
            </select>
          </div>

          {/* Section: Perspective (I am Sender) */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1">
              <User className="w-4 h-4 text-[var(--accent-color)]" /> Chat Perspective
            </label>
            <select
              value={activeUser}
              onChange={(e) => setActiveUser(e.target.value)}
              className="w-full py-2.5 px-4 rounded-xl border-none neumorph-inset bg-[var(--panel-bg)] text-xs font-semibold text-[var(--text-main)] focus:outline-none"
            >
              <option value="">Default Perspective</option>
              {participants.map((person) => (
                <option key={person} value={person}>
                  {person}
                </option>
              ))}
            </select>
            <span className="text-[10px] text-[var(--text-muted)] leading-normal mt-1 block">
              Toggle sender perspective to flip which bubbles appear on the right side.
            </span>
          </div>

          {/* Section: Background Music */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1">
              <Music className="w-4 h-4 text-[var(--accent-color)]" /> Ambient Soundtrack
            </label>
            <div className="flex gap-2.5 items-center">
              <input
                ref={musicInputRef}
                type="file"
                accept="audio/*,video/*"
                onChange={handleMusicFileChange}
                className="hidden"
              />
              <button
                onClick={handleMusicUploadClick}
                className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold text-[var(--text-muted)] neumorph-btn flex items-center justify-center gap-1 bg-[var(--panel-bg)] hover:text-[var(--text-main)] transition-colors"
              >
                <Music4 className="w-4.5 h-4.5 text-[var(--accent-color)]" />
                Choose Soundtrack
              </button>
              <button
                onClick={onToggleBgMusic}
                className={`py-2 px-4 rounded-xl text-xs font-bold neumorph-btn flex items-center justify-center gap-1 transition-all ${
                  bgMusicPlaying
                    ? "text-white bg-[var(--accent-color)]"
                    : "text-[var(--accent-color)] bg-[var(--panel-bg)]"
                }`}
              >
                {bgMusicPlaying ? (
                  <>
                    <Music2 className="w-4 h-4 animate-bounce" />
                    Pause
                  </>
                ) : (
                  <>Play</>
                )}
              </button>
            </div>
          </div>

          {/* Section: Ambient Chat Backdrop (default off) */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1">
              ✨ Ambient Chat Backdrop
            </label>
            <div
              role="button"
              tabIndex={0}
              aria-pressed={activeBgVideo}
              aria-label="Toggle ambient chat backdrop"
              onClick={() => setActiveBgVideo(!activeBgVideo)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setActiveBgVideo(!activeBgVideo);
                }
              }}
              className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                activeBgVideo
                  ? "bg-rose-500/10 border-rose-400/40 shadow-inner"
                  : "bg-[var(--panel-bg)] border-[var(--border-color)] neumorph-btn"
              }`}
            >
              <div className="flex flex-col text-left">
                <span className="text-xs font-extrabold text-[var(--text-main)]">
                  {activeBgVideo ? "Ambient Backdrop On" : "Ambient Backdrop Off"}
                </span>
                <span className="text-[10px] text-[var(--text-muted)] mt-0.5">
                  {activeBgVideo ? "Soft animated glow behind your conversation" : "Matching classical theme background gradient"}
                </span>
              </div>
              <div
                className={`w-10 h-6 rounded-full p-0.5 transition-all duration-300 ${
                  activeBgVideo ? "bg-rose-500" : "bg-zinc-400/30"
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-all duration-300 ${
                    activeBgVideo ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </div>
            </div>
          </div>

          {/* ===== NEW: Hide Buttons Toggle (Screen Recording) ===== */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1">
              <EyeOff className="w-4 h-4 text-[var(--accent-color)]" /> UI Elements
            </label>
            <div
              onClick={() => setActiveHideButtons(!activeHideButtons)}
              className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                activeHideButtons
                  ? "bg-rose-500/10 border-rose-400/40 shadow-inner"
                  : "bg-[var(--panel-bg)] border-[var(--border-color)] neumorph-btn"
              }`}
            >
              <div className="flex flex-col text-left">
                <span className="text-xs font-extrabold text-[var(--text-main)]">
                  {activeHideButtons ? "Buttons Hidden" : "Buttons Visible"}
                </span>
                <span className="text-[10px] text-[var(--text-muted)] mt-0.5">
                  {activeHideButtons 
                    ? "All action buttons are hidden (great for screen recording)" 
                    : "Show all action buttons normally"}
                </span>
              </div>
              <div
                className={`w-10 h-6 rounded-full p-0.5 transition-all duration-300 ${
                  activeHideButtons ? "bg-rose-500" : "bg-zinc-400/30"
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-all duration-300 ${
                    activeHideButtons ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[var(--border-color)] pt-4 mt-5 space-y-3">
            {/* Confetti Rain festive trigger */}
            <button
              type="button"
              onClick={() => {
                onTriggerConfetti();
              }}
              className="w-full py-3 rounded-2xl font-black text-xs tracking-wider text-white bg-gradient-to-r from-pink-500 via-rose-500 to-purple-600 hover:opacity-95 active:scale-95 transition-all shadow-md shadow-rose-500/10 flex items-center justify-center gap-2 cursor-pointer border border-rose-400/20 animate-pulse"
            >
              <Sparkles className="w-4 h-4 text-amber-300 animate-spin" style={{ animationDuration: "3s" }} />
              🎉 Trigger Confetti Rain! ❤️
            </button>

            {/* Session Management */}
            <button
              onClick={onLogout}
              className="w-full py-2.5 rounded-xl font-bold text-rose-500 bg-rose-50/20 border border-rose-100/50 hover:bg-rose-50 hover:text-rose-600 neumorph-btn text-xs tracking-wider flex items-center justify-center gap-2"
            >
              <Power className="w-4 h-4" />
              Lock Session & Clear Private Keys
            </button>

            {/* Save Buttons */}
            <button
              onClick={handleSave}
              className="w-full py-3 rounded-2xl font-bold text-[var(--accent-color)] neumorph-btn text-xs tracking-widest uppercase"
            >
              Apply and Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
