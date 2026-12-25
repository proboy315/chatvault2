/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense, useState, useEffect, useRef, useMemo } from "react";
import { Message, AppSettings, Story } from "./types";
import {
  SecureStorage,
  vaultFetch,
  buildVaultMediaUrl,
} from "./utils/api";
import ChatView from "./components/ChatView";
import ChatRecorder from "./components/ChatRecorder";
import { Film } from "lucide-react";
const MediaGallery = lazy(() => import("./components/MediaGallery"));
const Statistics = lazy(() => import("./components/Statistics"));
const StoryViewer = lazy(() => import("./components/StoryViewer"));
const SettingsModal = lazy(() => import("./components/SettingsModal"));
const CustomVideoPlayer = lazy(() => import("./components/CustomVideoPlayer"));
const ProfileModal = lazy(() => import("./components/ProfileModal"));
const LoveMusicPlayer = lazy(() => import("./components/LoveMusicPlayer"));
const LoveMilestones = lazy(() => import("./components/LoveMilestones"));
const AILoveOracle = lazy(() => import("./components/AILoveOracle"));
import { motion, AnimatePresence } from "motion/react";
import {
  Heart,
  Image as ImageIcon,
  BarChart2,
  Settings,
  ChevronUp,
  ChevronDown,
  Upload,
  Calendar,
  LogOut,
  Sparkles,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  X,
  User,
  Clock,
  Play,
  Pause,
  MessageSquare,
  Filter,
  Search,
  Instagram,
  Music,
  BarChart,
  Bot,
  EyeOff,
  Eye,
} from "lucide-react";

const DEFAULT_SETTINGS: AppSettings = {
  theme: "pink",
  wallpaper: "hearts",
  fontSize: "normal",
  currentUser: "Shahan",
  enableBgVideo: false,
  hideButtons: false,
};

/** The studio look ships two surfaces: Studio Paper (default) and Studio Ink (dark). */
const normalizeTheme = (theme?: string): string => (theme === "midnight" ? "midnight" : "pink");

const normalizeMediaUri = (uri: string, activeFolder: string = "data"): string => {
  return buildVaultMediaUrl(uri, activeFolder);
};

export default function VaultApp({ onLock }: { onLock?: () => void }) {
  // This component is only mounted after the server has verified the HTTP-only session
  // cookie. Vault files are fetched through the authenticated /api/vault endpoint.
  const unlocked = true;
  const [messages, setMessages] = useState<Message[]>([]);
  const [participants, setParticipants] = useState<string[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadInfo, setLoadInfo] = useState<{ count: number; ms: number } | null>(null);
  const [loadingProgress, setLoadingProgress] = useState(0);

  // Nav View
  const [activeView, setActiveView] = useState<"chat" | "media" | "stats" | "milestones">("chat");

  // Search States
  const [searchQuery, setSearchQuery] = useState("");
  const [searchMatches, setSearchMatches] = useState<number[]>([]);
  const [activeMatchIndex, setActiveMatchIndex] = useState(-1);
  const [filterMatchesOnly, setFilterMatchesOnly] = useState(false);
  const [jumpToMsgIdx, setJumpToMsgIdx] = useState<number | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(false);

  // High performance search refs & precomputed index
  const searchIndexRef = useRef<{ idx: number; text: string }[] | null>(null);
  const searchDebounceRef = useRef<number | null>(null);

  // Building the search index is deferred until the first search, so opening a
  // large conversation never pays for lower-cased text nobody asked for.
  useEffect(() => {
    searchIndexRef.current = null;
  }, [messages]);

  const ensureSearchIndex = () => {
    const existing = searchIndexRef.current;
    if (existing && existing.length === messages.length) return existing;
    const index = messages.map((m, idx) => ({
      idx,
      text: `${m.sender_name || ""} ${m.content || ""} ${m.share?.share_text || ""} ${m.share?.link || ""}`.toLowerCase(),
    }));
    searchIndexRef.current = index;
    return index;
  };

  // Modals
  const [showSettings, setShowSettings] = useState(false);
  const [showAILoveOracle, setShowAILoveOracle] = useState(false);
  const [showRecorder, setShowRecorder] = useState(false);
  const [showStoryPlayer, setShowStoryPlayer] = useState(false);
  const [storyInitialIdx, setStoryInitialIdx] = useState(0);

  // Global Media Player
  const [currentMediaSet, setCurrentMediaSet] = useState<{
    msgIdx: number;
    mediaArray: { uri: string; type: "image" | "video"; sender?: string; timestamp?: number; text?: string; msgIdx?: number }[];
    currentIndex: number;
  } | null>(null);

  const [slideshowActive, setSlideshowActive] = useState(false);
  const [lovedMedia, setLovedMedia] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem("loved_media");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  interface HeartParticle {
    id: number;
    x: number;
    y: number;
    size: number;
    speedY: number;
    speedX: number;
    opacity: number;
    color: string;
    rotation: number;
  }
  const [heartParticles, setHeartParticles] = useState<HeartParticle[]>([]);

  interface ConfettiHeart {
    id: number;
    left: number;
    delay: number;
    scale: number;
    duration: number;
    rotate: number;
  }
  const [confettiHearts, setConfettiHearts] = useState<ConfettiHeart[]>([]);

  const triggerConfettiRain = () => {
    const hearts = Array.from({ length: 85 }).map((_, i) => ({
      id: Date.now() + i + Math.random(),
      left: Math.random() * 100,
      delay: Math.random() * 3.0,
      scale: 0.4 + Math.random() * 1.1,
      duration: 3.5 + Math.random() * 4.5,
      rotate: Math.random() * 360,
    }));
    setConfettiHearts(hearts);
    triggerHeartBurst();
    setTimeout(() => {
      setConfettiHearts([]);
    }, 9000);
  };

  const triggerHeartBurst = (e?: React.MouseEvent) => {
    let startX = window.innerWidth / 2;
    let startY = window.innerHeight * 0.8;
    if (e) {
      startX = e.clientX;
      startY = e.clientY;
    }
    const colors = ["#f43f5e", "#ec4899", "#d946ef", "#ff85a2", "#fb7185", "#f472b6"];
    const newParticles = Array.from({ length: 16 }).map((_, i) => {
      const angle = (Math.PI * 2 * i) / 16 + (Math.random() * 0.4 - 0.2);
      const speed = 2 + Math.random() * 4;
      return {
        id: Date.now() + i + Math.random(),
        x: startX,
        y: startY,
        size: 14 + Math.random() * 16,
        speedX: Math.cos(angle) * speed,
        speedY: Math.sin(angle) * speed - (2 + Math.random() * 2),
        opacity: 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * 360,
      };
    });
    setHeartParticles((prev) => [...prev, ...newParticles].slice(-60));
  };

  useEffect(() => {
    if (heartParticles.length === 0) return;
    const interval = setInterval(() => {
      setHeartParticles((prev) =>
        prev
          .map((p) => ({
            ...p,
            x: p.x + p.speedX,
            y: p.y + p.speedY,
            opacity: p.opacity - 0.02,
            rotation: p.rotation + p.speedX * 0.5,
          }))
          .filter((p) => p.opacity > 0)
      );
    }, 16);
    return () => clearInterval(interval);
  }, [heartParticles]);

  useEffect(() => {
    if (!slideshowActive || !currentMediaSet) return;
    const timer = setInterval(() => {
      navigateMediaSet(1);
    }, 4500);
    return () => clearInterval(timer);
  }, [slideshowActive, currentMediaSet, currentMediaSet?.currentIndex]);

  useEffect(() => {
    localStorage.setItem("loved_media", JSON.stringify(lovedMedia));
  }, [lovedMedia]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!currentMediaSet) return;
      if (e.key === "ArrowLeft") {
        navigateMediaSet(-1);
      } else if (e.key === "ArrowRight") {
        navigateMediaSet(1);
      } else if (e.key === "Escape") {
        setCurrentMediaSet(null);
        setSlideshowActive(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentMediaSet, currentMediaSet?.currentIndex]);

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [bgMusicPlaying, setBgMusicPlaying] = useState(false);
  const bgAudioRef = useRef<HTMLAudioElement | null>(null);

  const [activeAutoScroll, setActiveAutoScroll] = useState<{ direction: "up" | "down" | null; speed: number }>({
    direction: null,
    speed: 1,
  });
  const [showUpSpeeds, setShowUpSpeeds] = useState(false);
  const [showDownSpeeds, setShowDownSpeeds] = useState(false);
  const scrollTimerRef = useRef<number | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const floatingHearts = useMemo(() => {
    return Array.from({ length: 18 }).map((_, i) => ({
      id: i,
      left: `${(i * 5.5) + (Math.random() * 4)}%`,
      delay: `${Math.random() * 10}s`,
      duration: `${12 + Math.random() * 12}s`,
      size: `${14 + Math.random() * 20}px`,
      floatX: `${-30 + Math.random() * 60}px`,
      rotate: `${-45 + Math.random() * 90}deg`,
    }));
  }, []);

  const [activeFolder, setActiveFolder] = useState<"data" | "data1" | "data2" | "tiktok">("data");
  const [showChatSelector, setShowChatSelector] = useState(false);

  const didInitialize = useRef(false);

  useEffect(() => {
    if (didInitialize.current) return;
    didInitialize.current = true;
    const saved = sessionStorage.getItem("active_chat_folder");
    const savedFolder: "data" | "data1" | "data2" | "tiktok" =
      saved === "data1" || saved === "data2" || saved === "tiktok" ? saved : "data";
    setActiveFolder(savedFolder);
    setShowChatSelector(!saved);
    void loadSettings(savedFolder);
  }, []);

  const loadSettings = async (folder: "data" | "data1" | "data2" | "tiktok" = activeFolder) => {
    try {
      const stored = await SecureStorage.get("vault_settings");
      if (stored) {
        const parsed = JSON.parse(stored) as AppSettings;
        setSettings({ ...parsed, theme: normalizeTheme(parsed.theme) });
      }
    } catch {
      // Fall back to defaults
    }
    if (sessionStorage.getItem("active_chat_folder")) {
      loadInitialFolderMessages(folder);
      loadInitialStories(folder);
    }
  };

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", settings.theme);
  }, [settings.theme]);

  const loadInitialFolderMessages = async (folder: "data" | "data1" | "data2" | "tiktok" = activeFolder) => {
    setLoading(true);
    setLoadingProgress(0);
    const loadStartedAt = performance.now();
    
    let loadedMessages: Message[] = [];
    const uniqueParticipants = new Set<string>();
    
    try {
      if (folder === "tiktok") {
        try {
          const res = await vaultFetch("/api/vault?folder=data&file=tiktok_chats.json");
          if (res.ok) {
            const parsed = await res.json();
            parsed.forEach((item: any) => {
              const dateStr = item.Date ? item.Date.replace(/-/g, "/") : "";
              const dateVal = new Date(dateStr).getTime();
              const sender = item.From === "itx_proboy" ? "Shahan" : item.From === "shahan_ki_begum" ? "Amna" : item.From || "Shahan";
              uniqueParticipants.add(sender);
              
              const msg: Message = {
                sender_name: sender,
                timestamp_ms: isNaN(dateVal) ? Date.now() : dateVal,
                content: item.Content,
              };

              if (item.Content && (item.Content.startsWith("http://") || item.Content.startsWith("https://"))) {
                msg.share = {
                  link: item.Content,
                  share_text: item.Content.includes("tiktok") ? "TikTok Video" : "Shared Link",
                };
              }
              loadedMessages.push(msg);
            });
            setLoadingProgress(100);
          }
        } catch {
          // Ignore
        }
      } else {
        let fileIdx = 1;
        let consecutiveFailures = 0;
        const maxFilesToTry = 100;
        
        while (fileIdx <= maxFilesToTry && consecutiveFailures < 3) {
          const fileName = `message_${fileIdx}.json`;
          try {
            const res = await vaultFetch(
              `/api/vault?folder=${encodeURIComponent(folder)}&file=${encodeURIComponent(fileName)}`
            );
            if (res.ok) {
              const parsed = await res.json();
              // The server already repaired mojibake and sorted/deduped the export.
              const cleanParsed = parsed;
              consecutiveFailures = 0;

              if (cleanParsed.participants) {
                cleanParsed.participants.forEach((p: any) => uniqueParticipants.add(mapName(p.name, folder)));
              }
              if (cleanParsed.messages) {
                cleanParsed.messages.forEach((msg: any) => {
                  if (msg.sender_name) msg.sender_name = mapName(msg.sender_name, folder);
                  loadedMessages.push(msg);
                });
              }
            } else {
              consecutiveFailures++;
            }
          } catch (e) {
            consecutiveFailures++;
          }
          fileIdx++;
          setLoadingProgress(Math.min(100, Math.round((fileIdx / 10) * 100)));
        }
      }

      if (loadedMessages.length > 0) {
        loadedMessages.sort((a, b) => a.timestamp_ms - b.timestamp_ms);
        const seenKeys = new Set<string>();
        const filtered = loadedMessages.filter((m) => {
          const key = `${m.timestamp_ms}|${m.sender_name}|${m.content || ""}`;
          if (seenKeys.has(key)) return false;
          seenKeys.add(key);
          return true;
        });

        setMessages(filtered);
        setLoadInfo({ count: filtered.length, ms: Math.round(performance.now() - loadStartedAt) });
        const partsArray = Array.from(uniqueParticipants);
        setParticipants(partsArray);

        if (partsArray.length > 0 && !partsArray.includes(settings.currentUser)) {
          setSettings((prev) => ({ ...prev, currentUser: partsArray[0] }));
        }
      } else {
        // Default sample messages if folder is empty or json not found
        const sampleMsgs: Message[] = [
          {
            sender_name: "amna_ka_shahan",
            timestamp_ms: Date.now() - 86400000 * 2,
            content: "Welcome to Our Private Love Vault ❤️",
          },
          {
            sender_name: "shahan_ki_amna",
            timestamp_ms: Date.now() - 86400000 * 2 + 60000,
            content: "Aww Shahan! Every memory we share is saved here 💕",
          },
          {
            sender_name: "amna_ka_shahan",
            timestamp_ms: Date.now() - 86400000,
            content: "I love you so much! Forever & Always ✨",
          }
        ];
        setMessages(sampleMsgs);
        setLoadInfo(null);
        setParticipants(["shahan_ki_amna", "amna_ka_shahan"]);
      }
    } catch (err) {
      console.error("Error loading messages:", err);
    } finally {
      setLoading(false);
    }
  };

  const loadInitialStories = async (folder: "data" | "data1" | "data2" | "tiktok" = activeFolder) => {
    try {
      const targetFolder = folder === "tiktok" ? "data" : folder;
      const res = await vaultFetch(
        `/api/vault?folder=${encodeURIComponent(targetFolder)}&file=stories.json`
      );
      if (res.ok) {
        const parsed = await res.json();
        const list = parsed.ig_stories || [];
        setStories(list);
      } else {
        setStories([]);
      }
    } catch {
      setStories([]);
    }
  };

  const mapName = (name: string, folder: string = activeFolder): string => {
    const lookup = (name || "").toLowerCase().trim();
    if (folder === "data") {
      if (lookup === "instagram user" || lookup === "instagram_user") return "AmnaShahan";
    }
    return name;
  };

  const handleSelectChat = (folder: "data" | "data1" | "data2" | "tiktok") => {
    setActiveFolder(folder);
    sessionStorage.setItem("active_chat_folder", folder);
    setShowChatSelector(false);
    loadInitialFolderMessages(folder);
    loadInitialStories(folder);
  };

  const handleUpdateSettings = async (newSettings: AppSettings) => {
    const cleanSettings = { ...newSettings, theme: normalizeTheme(newSettings.theme) };
    setSettings(cleanSettings);
    await SecureStorage.set("vault_settings", JSON.stringify(cleanSettings));
  };

  const handleLogout = async () => {
    try {
      await vaultFetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
        keepalive: true,
      });
    } catch {
      // Always clear the local view, even if the network request fails.
    }
    sessionStorage.removeItem("active_chat_folder");
    SecureStorage.remove("vault_settings");
    setMessages([]);
    setParticipants([]);
    setStories([]);
    setCurrentMediaSet(null);
    if (bgAudioRef.current) {
      bgAudioRef.current.pause();
      setBgMusicPlaying(false);
    }
    if (onLock) {
      onLock();
    } else {
      window.location.reload();
    }
  };

  // Keep the latest logout handler available to the idle timer without re-arming it.
  const logoutRef = useRef(handleLogout);
  logoutRef.current = handleLogout;

  // Idle auto-lock: 30 minutes without interaction locks the vault, clears in-memory
  // messages, and asks the server to revoke the session cookie. Server-side expiry
  // (2 hours) still applies independently.
  useEffect(() => {
    const IDLE_LIMIT_MS = 30 * 60 * 1000;
    let lastActivityAt = Date.now();
    const markActivity = () => {
      lastActivityAt = Date.now();
    };
    const activityEvents: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "wheel",
      "touchstart",
      "focus",
    ];
    for (const name of activityEvents) {
      window.addEventListener(name, markActivity, { passive: true });
    }
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivityAt < IDLE_LIMIT_MS) return;
      window.clearInterval(timer);
      void logoutRef.current();
    }, 30_000);
    return () => {
      window.clearInterval(timer);
      for (const name of activityEvents) {
        window.removeEventListener(name, markActivity);
      }
    };
  }, []);

  // ===== SEARCH: Instant & Enter Key =====
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      performSearch(searchQuery);
    }
  };

  const performSearch = (q: string) => {
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }

    const trimmed = q.trim();
    if (!trimmed) {
      setSearchMatches([]);
      setActiveMatchIndex(-1);
      setFilterMatchesOnly(false);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    setShowSearchBar(true);

    // Blazing fast non-blocking search using pre-lowercased index
    setTimeout(() => {
      const lower = trimmed.toLowerCase();
      const indexList = ensureSearchIndex();
      const matches: number[] = [];

      for (let i = 0; i < indexList.length; i += 1) {
        if (indexList[i].text.includes(lower)) matches.push(indexList[i].idx);
      }

      setSearchMatches(matches);
      if (matches.length > 0) {
        setActiveMatchIndex(0);
        setJumpToMsgIdx(matches[0]);
      } else {
        setActiveMatchIndex(-1);
      }
      setIsSearching(false);
    }, 10);
  };

  const handleSearchChange = (q: string) => {
    setSearchQuery(q);
    if (!q.trim()) {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
      setSearchMatches([]);
      setActiveMatchIndex(-1);
      setFilterMatchesOnly(false);
      setIsSearching(false);
      return;
    }

    // Auto-search after 250ms debounce
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = window.setTimeout(() => {
      performSearch(q);
    }, 250);
  };

  const toggleSearchBar = () => {
    setShowSearchBar(!showSearchBar);
    if (!showSearchBar) {
      // Focus input when opening
      setTimeout(() => {
        const input = document.querySelector('input[type="text"]') as HTMLInputElement;
        if (input) input.focus();
      }, 100);
    }
  };

  const handleNavigateSearch = (direction: "prev" | "next") => {
    if (searchMatches.length === 0) return;
    let nextIdx = activeMatchIndex;
    if (direction === "next") {
      nextIdx = (activeMatchIndex + 1) % searchMatches.length;
    } else {
      nextIdx = (activeMatchIndex - 1 + searchMatches.length) % searchMatches.length;
    }
    setActiveMatchIndex(nextIdx);
    setJumpToMsgIdx(searchMatches[nextIdx]);
  };

  const handleGoToChatMessage = (msgIdx: number) => {
    setCurrentMediaSet(null);
    setSlideshowActive(false);
    setActiveView("chat");
    setFilterMatchesOnly(false);
    setJumpToMsgIdx(msgIdx);
  };

  const scrollToMessage = (msgIdx: number) => {
    setTimeout(() => {
      const element = document.querySelector(`[data-index="${msgIdx}"]`);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 150);
  };

  const handleToggleBgMusic = () => {
    if (!bgAudioRef.current) return;
    if (bgMusicPlaying) {
      bgAudioRef.current.pause();
      setBgMusicPlaying(false);
    } else {
      bgAudioRef.current.play().catch(() => {});
      setBgMusicPlaying(true);
    }
  };

  const handleUploadBgMusic = (file: File) => {
    if (bgAudioRef.current) {
      bgAudioRef.current.pause();
    }
    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = 0.2;
    bgAudioRef.current = audio;
    audio.play().catch(() => {});
    setBgMusicPlaying(true);
  };

  useEffect(() => {
    if (activeAutoScroll.direction) {
      const step = () => {
        const container = document.querySelector(".overflow-y-auto");
        if (container) {
          const baseStep = activeAutoScroll.direction === "down" ? 75 : -75;
          const finalStep = baseStep * activeAutoScroll.speed;
          container.scrollBy({
            top: finalStep,
            behavior: activeAutoScroll.speed <= 1 ? "smooth" : "auto",
          });
        }
        scrollTimerRef.current = window.setTimeout(step, 70);
      };
      step();
    } else {
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
    }
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, [activeAutoScroll]);

  useEffect(() => {
    if (!activeAutoScroll.direction) return;

    const handleGlobalClick = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest(".neumorph-btn") || target.closest(".bg-black") || target.closest(".bg-gradient-to-tr")) {
        return;
      }
      setActiveAutoScroll({ direction: null, speed: 1 });
      setShowUpSpeeds(false);
      setShowDownSpeeds(false);
    };

    const timer = setTimeout(() => {
      window.addEventListener("mousedown", handleGlobalClick, true);
      window.addEventListener("touchstart", handleGlobalClick, true);
    }, 120);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("mousedown", handleGlobalClick, true);
      window.removeEventListener("touchstart", handleGlobalClick, true);
    };
  }, [activeAutoScroll.direction]);

  const handleOpenMediaSet = (msgIdx: number, mediaIdx: number) => {
    const clickedMsg = messages[msgIdx];
    if (!clickedMsg) return;

    const allChatMedia: {
      uri: string;
      type: "image" | "video";
      sender?: string;
      timestamp?: number;
      text?: string;
      msgIdx: number;
      localIdx: number;
    }[] = [];

    messages.forEach((msg, mIdx) => {
      let localOffset = 0;
      if (msg.photos) {
        msg.photos.forEach((p, pIdx) => {
          allChatMedia.push({
            uri: normalizeMediaUri(p.uri, activeFolder),
            type: "image",
            sender: msg.sender_name,
            timestamp: msg.timestamp_ms,
            text: msg.content,
            msgIdx: mIdx,
            localIdx: pIdx,
          });
        });
        localOffset = msg.photos.length;
      }
      if (msg.videos) {
        msg.videos.forEach((v, vIdx) => {
          allChatMedia.push({
            uri: normalizeMediaUri(v.uri, activeFolder),
            type: "video",
            sender: msg.sender_name,
            timestamp: msg.timestamp_ms,
            text: msg.content,
            msgIdx: mIdx,
            localIdx: localOffset + vIdx,
          });
        });
      }
    });

    let targetIndex = allChatMedia.findIndex(
      (item) => item.msgIdx === msgIdx && item.localIdx === mediaIdx
    );

    if (targetIndex === -1) {
      const fallbackMedia: { uri: string; type: "image" | "video"; sender?: string; timestamp?: number; text?: string }[] = [];
      if (clickedMsg.photos) {
        clickedMsg.photos.forEach((p) => fallbackMedia.push({
          uri: normalizeMediaUri(p.uri, activeFolder),
          type: "image",
          sender: clickedMsg.sender_name,
          timestamp: clickedMsg.timestamp_ms,
          text: clickedMsg.content,
        }));
      }
      if (clickedMsg.videos) {
        clickedMsg.videos.forEach((v) => fallbackMedia.push({
          uri: normalizeMediaUri(v.uri, activeFolder),
          type: "video",
          sender: clickedMsg.sender_name,
          timestamp: clickedMsg.timestamp_ms,
          text: clickedMsg.content,
        }));
      }
      setCurrentMediaSet({
        msgIdx,
        mediaArray: fallbackMedia,
        currentIndex: mediaIdx,
      });
    } else {
      setCurrentMediaSet({
        msgIdx: -1,
        mediaArray: allChatMedia.map(item => ({
          uri: item.uri,
          type: item.type,
          sender: item.sender,
          timestamp: item.timestamp,
          text: item.text,
        })),
        currentIndex: targetIndex,
      });
    }
  };

  const navigateMediaSet = (direction: -1 | 1) => {
    if (!currentMediaSet) return;
    const len = currentMediaSet.mediaArray.length;
    if (len <= 1) return;
    
    let nextIdx = currentMediaSet.currentIndex + direction;
    if (nextIdx < 0) {
      nextIdx = len - 1;
    } else if (nextIdx >= len) {
      nextIdx = 0;
    }
    
    setCurrentMediaSet({
      ...currentMediaSet,
      currentIndex: nextIdx,
    });
  };

  const [calendarDate, setCalendarDate] = useState("");
  const [showCalendar, setShowCalendar] = useState(false);

  const handleCalendarJump = (dateStr: string) => {
    if (!dateStr || messages.length === 0) return;
    const targetTimestamp = new Date(dateStr).getTime();
    let closestIndex = 0;
    let minDifference = Infinity;

    messages.forEach((msg, idx) => {
      const diff = Math.abs(msg.timestamp_ms - targetTimestamp);
      if (diff < minDifference) {
        minDifference = diff;
        closestIndex = idx;
      }
    });

    scrollToMessage(closestIndex);
    setShowCalendar(false);
  };

  // Get chat display name
  const getChatDisplayName = () => {
    switch(activeFolder) {
      case "data": return "shahan_ki_amna & amna_ka_shahan";
      case "data1": return "amnashahan & amna_ka_shahan";
      case "data2": return "Itx___proboy & amna_ka_shahan";
      case "tiktok": return "shahan_ki_begum & itx_proboy";
      default: return "AmnaShahan";
    }
  };

  return (
    <div className={`vault-app relative flex flex-col w-full h-dvh overflow-hidden text-[var(--text-main)] ${
      settings.wallpaper === "hearts" ? "bg-hearts" : settings.wallpaper === "sparkles" ? "bg-sparkles" : ""
    }`}
    style={{ background: "var(--bg-gradient)" }}
    >
      <div className="pb-grain" aria-hidden="true" />
      <a
        href="#vault-main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[10000] focus:rounded-full focus:bg-[var(--accent-color)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to vault content
      </a>
      <h1 className="sr-only">Our Secret Vault</h1>

      {/* Confetti */}
      {confettiHearts.length > 0 && (
        <div className="pb-confetti fixed inset-0 pointer-events-none overflow-hidden z-[9999] select-none">
          {confettiHearts.map((heart) => (
            <div
              key={heart.id}
              style={{
                position: "absolute",
                left: `${heart.left}%`,
                top: "-10%",
                transform: `scale(${heart.scale})`,
                opacity: 0.95,
                animationName: "heartRain",
                animationDuration: `${heart.duration}s`,
                animationDelay: `${heart.delay}s`,
                animationTimingFunction: "cubic-bezier(0.25, 0.46, 0.45, 0.94)",
                animationFillMode: "forwards",
                color: ["#f43f5e", "#ec4899", "#d946ef", "#ff85a2", "#fb7185", "#f472b6"][Math.floor(heart.id % 6)],
              }}
              className="drop-shadow-md select-none pointer-events-none"
            >
              <Heart className="w-5 h-5 fill-current" />
            </div>
          ))}
        </div>
      )}

      {/* Floating Hearts */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 select-none">
        {floatingHearts.map((h) => (
          <div
            key={h.id}
            className="absolute bottom-0 animate-heart-float"
            style={{
              left: h.left,
              fontSize: h.size,
              animationDelay: h.delay,
              animationDuration: h.duration,
              "--float-x": h.floatX,
              "--float-rotate": h.rotate,
              color: "rgba(244, 114, 182, 0.28)",
            } as React.CSSProperties}
          >
            ❤️
          </div>
        ))}
      </div>

      <div className="absolute top-10 left-10 w-48 h-48 rounded-full bg-[var(--accent-color)]/5 blur-3xl pointer-events-none select-none z-0" />
      <div className="absolute bottom-10 right-10 w-64 h-64 rounded-full bg-[var(--accent-color)]/5 blur-3xl pointer-events-none select-none z-0" />

      {unlocked && (
        <div className="vault-shell w-full max-w-lg mx-auto h-full flex flex-col bg-[var(--panel-bg)] backdrop-blur-3xl shadow-2xl relative border-x border-[var(--border-color)] z-10 transition-all">
          {showChatSelector ? (
            <div className="flex-1 flex flex-col justify-center p-6 text-center select-none overflow-y-auto max-h-full">
              <div className="neumorph-card bg-[var(--panel-bg)] p-6 sm:p-8 rounded-3xl border border-[var(--border-color)] shadow-xl space-y-6 max-h-[85vh] overflow-y-auto w-full animate-fadeIn">
                <div className="flex justify-center animate-bounce">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-pink-400 to-rose-500 flex items-center justify-center shadow-lg shadow-pink-500/20">
                    <Heart className="w-8 h-8 text-white fill-current" />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <h2 className="font-serif text-xl font-extrabold text-[var(--text-main)]">
                    Our Memories Vault
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] max-w-xs mx-auto">
                    Please select which chat you would like to open:
                  </p>
                </div>

                <div className="flex flex-col gap-3.5 pt-2">
                  {/* Chat 1 - Instagram */}
                  <button
                    onClick={() => handleSelectChat("data")}
                    className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-pink-500/5 to-rose-500/5 hover:from-pink-500/10 hover:to-rose-500/10 text-[var(--text-main)] border border-[var(--border-color)] hover:border-[var(--accent-color)]/30 font-serif font-extrabold text-sm hover:scale-[1.02] active:scale-98 transition-all cursor-pointer shadow-xs text-left flex items-center justify-between"
                  >
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                        </svg>
                        <span className="text-sm font-extrabold text-[var(--text-main)]">shahan_ki_amna & amna_ka_shahan</span>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[var(--accent-color)]">Open ➔</span>
                  </button>

                  {/* Chat 2 - Instagram */}
                  <button
                    onClick={() => handleSelectChat("data1")}
                    className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-pink-500/5 to-rose-500/5 hover:from-pink-500/10 hover:to-rose-500/10 text-[var(--text-main)] border border-[var(--border-color)] hover:border-[var(--accent-color)]/30 font-serif font-extrabold text-sm hover:scale-[1.02] active:scale-98 transition-all cursor-pointer shadow-xs text-left flex items-center justify-between"
                  >
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                        </svg>
                        <span className="text-sm font-extrabold text-[var(--text-main)]">amnashahan & amna_ka_shahan</span>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[var(--accent-color)]">Open ➔</span>
                  </button>

                  {/* Chat 3 - Instagram */}
                  <button
                    onClick={() => handleSelectChat("data2")}
                    className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-pink-500/5 to-rose-500/5 hover:from-pink-500/10 hover:to-rose-500/10 text-[var(--text-main)] border border-[var(--border-color)] hover:border-[var(--accent-color)]/30 font-serif font-extrabold text-sm hover:scale-[1.02] active:scale-98 transition-all cursor-pointer shadow-xs text-left flex items-center justify-between"
                  >
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                        </svg>
                        <span className="text-sm font-extrabold text-[var(--text-main)]">Itx___proboy & amna_ka_shahan</span>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[var(--accent-color)]">Open ➔</span>
                  </button>

                  {/* TikTok Chats */}
                  <button
                    onClick={() => handleSelectChat("tiktok")}
                    className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-pink-500/5 to-rose-500/5 hover:from-pink-500/10 hover:to-rose-500/10 text-[var(--text-main)] border border-[var(--border-color)] hover:border-[var(--accent-color)]/30 font-serif font-extrabold text-sm hover:scale-[1.02] active:scale-98 transition-all cursor-pointer shadow-xs text-left flex items-center justify-between"
                  >
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M19.8 4.5c-.4.5-.9.8-1.5 1.1l-2.5 1.5-2.5 1.5" />
                          <path d="M16 8.5v5.5c0 1.5-.6 2.8-1.7 3.9-1.1 1-2.4 1.5-3.9 1.5-1.5 0-2.8-.5-3.9-1.5S5 15.5 5 14c0-1.5.6-2.8 1.7-3.9 1.1-1 2.4-1.5 3.9-1.5h2.5" />
                          <path d="M16 8.5V4" />
                        </svg>
                        <span className="text-sm font-extrabold text-[var(--text-main)]">shahan_ki_begum & itx_proboy</span>
                      </div>
                      <span className="text-[10px] text-[var(--text-muted)] font-normal mt-0.5">TikTok shared memories & content</span>
                    </div>
                    <span className="text-xs font-bold text-[var(--accent-color)]">Open ➔</span>
                  </button>
                </div>

                <div className="pt-4 border-t border-[var(--border-color)]">
                  <button
                    onClick={handleLogout}
                    className="text-[11px] font-bold text-[var(--text-muted)] hover:text-rose-500 transition-colors cursor-pointer flex items-center gap-1 mx-auto"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Lock Private Vault
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
          {/* ===== HEADER: Photo + Name (Shifted Up) ===== */}
          <header className="flex justify-between items-center p-3 px-4 shrink-0 bg-[var(--panel-bg)] border-b border-[var(--border-color)] shadow-xs select-none">
            <div className="flex items-center gap-3">
              <div
                onClick={() => {
                  if (stories.length > 0) {
                    setStoryInitialIdx(0);
                    setShowStoryPlayer(true);
                  } else {
                    setShowProfileModal(true);
                  }
                }}
                className={`w-11 h-11 rounded-full p-0.5 flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 ${
                  stories.length > 0
                    ? "bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 ring-2 ring-rose-300 shadow-pink-500/20 shadow-md animate-pulse"
                    : "neumorph-inset bg-rose-50"
                }`}
                title={stories.length > 0 ? "Click to watch our stories" : "View profile"}
              >
                <img
                  src="/brand/portrait.jpg"
                  alt="AmnaShahan profile portrait"
                  className="w-full h-full object-cover rounded-full"
                />
              </div>
              <div 
                onClick={() => setShowProfileModal(true)}
                className="cursor-pointer hover:opacity-85 transition-opacity"
                title="View our profile details"
              >
                <h2 className="text-sm font-serif font-extrabold text-[var(--text-main)] flex items-center gap-1">
                    {getChatDisplayName()}
                  <Sparkles className="w-3.5 h-3.5 text-[var(--accent-color)] animate-pulse" />
                </h2>
                <p className="vault-loadinfo">
                  {messages.length.toLocaleString()} messages
                  {loadInfo ? ` · loaded in ${loadInfo.ms} ms` : ""}
                </p>
              </div>
            </div>

            {/* Top Right: Search Icon + Settings */}
            <div className="flex items-center gap-1.5">
              {/* Studio recorder */}
              <button
                type="button"
                onClick={() => setShowRecorder(true)}
                disabled={messages.length === 0}
                aria-label="Open studio recorder"
                title="Studio — record a scrolling video of this chat"
                className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer neumorph-btn text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Film className="w-4 h-4" />
              </button>

              {/* Search Icon */}
              <button
                onClick={toggleSearchBar}
                aria-label={showSearchBar ? "Hide message search" : "Search messages"}
                aria-expanded={showSearchBar}
                className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer neumorph-btn text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
                title="Search Messages"
              >
                <Search className="w-4 h-4" />
              </button>

              {/* Settings Icon */}
              <button
                onClick={() => setShowSettings(true)}
                aria-label="Open vault settings"
                className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer neumorph-btn text-[var(--text-muted)] hover:text-[var(--text-main)]"
                title="Preferences & Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* ===== BUTTONS ROW (Under Name) ===== */}
          {!settings.hideButtons && (
            <div className="flex px-3 py-1.5 gap-1.5 shrink-0 border-b border-[var(--border-color)] bg-[var(--panel-bg)]/50 overflow-x-auto scrollbar-none">
              <button
                onClick={() => setShowChatSelector(true)}
                className="text-[9px] px-2.5 py-1.5 rounded-lg neumorph-btn text-[var(--accent-color)] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3 h-3" />
                <span>Switch Chat</span>
              </button>

              <button
                onClick={() => setActiveView(activeView === "media" ? "chat" : "media")}
                className={`text-[9px] px-2.5 py-1.5 rounded-lg neumorph-btn flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                  activeView === "media" ? "bg-[var(--accent-color)] text-white shadow-md" : "text-[var(--accent-color)]"
                }`}
              >
                <ImageIcon className="w-3 h-3" />
                <span>Media</span>
              </button>

              <button
                onClick={() => setActiveView(activeView === "milestones" ? "chat" : "milestones")}
                className={`text-[9px] px-2.5 py-1.5 rounded-lg neumorph-btn flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                  activeView === "milestones" ? "bg-rose-500 text-white shadow-md shadow-rose-500/20" : "text-rose-500"
                }`}
              >
                <Heart className="w-3 h-3 fill-current" />
                <span>Playground</span>
              </button>

              <button
                onClick={() => setActiveView(activeView === "stats" ? "chat" : "stats")}
                className={`text-[9px] px-2.5 py-1.5 rounded-lg neumorph-btn flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                  activeView === "stats" ? "bg-[var(--accent-color)] text-white shadow-md" : "text-[var(--accent-color)]"
                }`}
              >
                <BarChart2 className="w-3 h-3" />
                <span>Stats</span>
              </button>

              <button
                onClick={() => setShowAILoveOracle(true)}
                className="text-[9px] px-2.5 py-1.5 rounded-lg neumorph-btn text-rose-500 hover:text-rose-600 transition-all hover:scale-105 active:scale-95 animate-pulse bg-rose-500/5 border border-rose-500/15 flex items-center gap-1 whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3 fill-current text-rose-500" />
                <span>AI Report</span>
              </button>
            </div>
          )}

          {/* ===== SEARCH BAR (Hidden by default, shows on icon click) ===== */}
          {showSearchBar && (
            <div className="flex px-4 py-2 bg-[var(--panel-bg)] border-b border-[var(--border-color)] gap-2 shrink-0 items-center select-none relative z-20 animate-fadeIn">
              <div className="flex-1 relative flex items-center">
                <input
                  type="text"
                  aria-label="Search this conversation"
                  placeholder="Type and press Enter to search..."
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  className="w-full py-2 pl-8 pr-4 text-xs rounded-xl border-none neumorph-inset bg-[var(--panel-bg)] text-[var(--text-main)] focus:outline-none placeholder-[var(--text-muted)]/50"
                />
                <Search className="absolute left-2.5 w-3.5 h-3.5 text-[var(--accent-color)]/60" />
                
                {isSearching && (
                  <div className="absolute right-2 flex items-center gap-1">
                    <div className="w-4 h-4 border-2 border-[var(--accent-color)] border-t-transparent rounded-full animate-spin" />
                  </div>
                )}

                {searchMatches.length > 0 && !isSearching && (
                  <div className="absolute right-2 flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-muted)] bg-[var(--panel-bg)] py-0.5 px-2 rounded-lg shadow-sm border border-[var(--border-color)] select-none">
                    <span>{activeMatchIndex + 1}/{searchMatches.length}</span>
                    <button
                      onClick={() => handleNavigateSearch("prev")}
                      className="hover:text-[var(--accent-color)] cursor-pointer"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleNavigateSearch("next")}
                      className="hover:text-[var(--accent-color)] cursor-pointer"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Only Matches Button */}
              {searchQuery.trim().length > 0 && searchMatches.length > 0 && (
                <button
                  onClick={() => setFilterMatchesOnly(!filterMatchesOnly)}
                  className={`px-3 py-2 rounded-xl text-[10px] font-bold flex items-center gap-1.5 transition-all cursor-pointer select-none border shrink-0 ${
                    filterMatchesOnly
                      ? "bg-rose-500 text-white border-rose-600 shadow-md shadow-rose-500/25 scale-[1.02]"
                      : "bg-[var(--panel-bg)] text-[var(--text-muted)] border-[var(--border-color)] hover:text-[var(--text-main)] hover:bg-zinc-800/20"
                  }`}
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>Only Matches</span>
                </button>
              )}

              {/* Calendar Jump Button */}
              <div className="relative shrink-0">
                <button
                  onClick={() => setShowCalendar(!showCalendar)}
                  aria-label="Jump to a date"
                  aria-expanded={showCalendar}
                  className="w-8 h-8 rounded-xl neumorph-btn flex items-center justify-center text-[var(--accent-color)] cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                </button>

                {showCalendar && (
                  <div className="absolute right-0 top-10 p-3.5 bg-[var(--panel-bg)] border border-[var(--border-color)] rounded-2xl shadow-xl z-50 flex flex-col gap-2 animate-fadeIn">
                    <input
                      type="date"
                      value={calendarDate}
                      onChange={(e) => setCalendarDate(e.target.value)}
                      className="py-1.5 px-3 rounded-lg text-xs bg-[var(--panel-bg)] border border-[var(--border-color)] text-[var(--text-main)] focus:outline-none font-mono"
                    />
                    <button
                      onClick={() => handleCalendarJump(calendarDate)}
                      className="py-1.5 rounded-lg text-[10px] font-bold tracking-widest uppercase bg-[var(--accent-color)] text-white hover:opacity-90 active:scale-95 transition-all"
                    >
                      Jump to Date
                    </button>
                  </div>
                )}
              </div>

              {/* Close Search Bar */}
              <button
                onClick={() => {
                  setShowSearchBar(false);
                  setSearchQuery("");
                  setSearchMatches([]);
                  setActiveMatchIndex(-1);
                  setFilterMatchesOnly(false);
                }}
                aria-label="Close message search"
                className="w-8 h-8 rounded-xl neumorph-btn flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Content Body */}
          <main id="vault-main" tabIndex={-1} className="flex-1 overflow-hidden relative bg-[var(--panel-bg)]">
            {activeView === "chat" && (
              <ChatView
                messages={messages}
                currentUser={settings.currentUser}
                searchQuery={searchQuery}
                onSearchChange={handleSearchChange}
                activeMatchIndex={activeMatchIndex}
                searchMatches={searchMatches}
                onNavigateSearch={handleNavigateSearch}
                onOpenMedia={(src, type) => {
                  setCurrentMediaSet({
                    msgIdx: -1,
                    mediaArray: [{ uri: src, type }],
                    currentIndex: 0,
                  });
                }}
                onOpenMediaSet={handleOpenMediaSet}
                activeFolder={activeFolder}
                enableBgVideo={settings.enableBgVideo}
                filterMatchesOnly={filterMatchesOnly}
                jumpToMsgIdx={jumpToMsgIdx}
                onClearJumpTarget={() => setJumpToMsgIdx(null)}
              />
            )}

            {activeView === "media" && (
              <Suspense fallback={<div className="p-8 text-center text-xs text-[var(--text-muted)]">Opening…</div>}><MediaGallery
                messages={messages}
                onOpenMedia={(src, type) => {
                  setCurrentMediaSet({
                    msgIdx: -1,
                    mediaArray: [{ uri: src, type }],
                    currentIndex: 0,
                  });
                }}
                onOpenMediaSet={handleOpenMediaSet}
                onOpenGallerySet={(mediaArray, startIndex) => {
                  setCurrentMediaSet({
                    msgIdx: -1,
                    mediaArray,
                    currentIndex: startIndex,
                  });
                }}
                activeFolder={activeFolder}
              /></Suspense>
            )}

            {activeView === "stats" && (
              <Suspense fallback={<div className="p-8 text-center text-xs text-[var(--text-muted)]">Opening…</div>}><Statistics messages={messages} currentUser={settings.currentUser} /></Suspense>
            )}

            {activeView === "milestones" && (
              <div className="h-full overflow-y-auto pb-8 space-y-4 pt-3 bg-gradient-to-b from-[var(--panel-bg)] to-[var(--panel-bg)]/90">
                <div className="px-4 text-center select-none space-y-1">
                  <h3 className="font-serif font-black text-lg text-[var(--text-main)] flex items-center justify-center gap-1">
                    Our Romantic Dashboard
                  </h3>
                  <p className="text-[10px] text-[var(--text-muted)] font-medium max-w-xs mx-auto">
                    A highly interactive custom 3D playground built exclusively for Shahan & Amna to celebrate their endless love bond!
                  </p>
                </div>
                
                <Suspense fallback={<div className="p-8 text-center text-xs text-[var(--text-muted)]">Opening…</div>}><LoveMusicPlayer /></Suspense>
                <Suspense fallback={<div className="p-8 text-center text-xs text-[var(--text-muted)]">Opening…</div>}><LoveMilestones /></Suspense>
              </div>
            )}

            {/* Autoscroll Controls */}
            {activeView === "chat" && messages.length > 0 && (
              <div className="absolute bottom-5 right-5 flex flex-col items-end gap-3 z-40 select-none animate-fadeIn">
                <div className="flex items-center gap-2 relative">
                  {showUpSpeeds && (
                    <div className="flex items-center gap-1 bg-black/80 backdrop-blur-md p-1.5 rounded-2xl border border-white/10 shadow-xl animate-fadeIn">
                      {[0.5, 1, 2, 4, 8].map((sp) => (
                        <button
                          key={sp}
                          onClick={() => {
                            setActiveAutoScroll({ direction: "up", speed: sp });
                            setShowUpSpeeds(false);
                          }}
                          className={`text-[10px] font-bold px-2 py-1 rounded-lg transition-all cursor-pointer ${
                            activeAutoScroll.direction === "up" && activeAutoScroll.speed === sp
                              ? "bg-[var(--accent-color)] text-white scale-105"
                              : "text-white/80 hover:bg-white/10"
                          }`}
                        >
                          {sp}x
                        </button>
                      ))}
                      <button
                        onClick={() => {
                          setActiveAutoScroll({ direction: null, speed: 1 });
                          setShowUpSpeeds(false);
                        }}
                        className="text-[9px] font-bold px-2 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg cursor-pointer"
                      >
                        Stop
                      </button>
                    </div>
                  )}
                  <button
                    onClick={() => {
                      setShowUpSpeeds(!showUpSpeeds);
                      setShowDownSpeeds(false);
                    }}
                    className={`w-10 h-10 rounded-full neumorph-btn text-[var(--accent-color)] flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 ${
                      activeAutoScroll.direction === "up" ? "bg-[var(--accent-color)]! text-white!" : "bg-[var(--panel-bg)]"
                    }`}
                    title="Auto Scroll Up"
                    aria-label="Auto scroll up"
                  >
                    <ChevronUp className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex items-center gap-2 relative">
                  {showDownSpeeds && (
                    <div className="flex items-center gap-1 bg-black/80 backdrop-blur-md p-1.5 rounded-2xl border border-white/10 shadow-xl animate-fadeIn">
                      {[0.5, 1, 2, 4, 8].map((sp) => (
                        <button
                          key={sp}
                          onClick={() => {
                            setActiveAutoScroll({ direction: "down", speed: sp });
                            setShowDownSpeeds(false);
                          }}
                          className={`text-[10px] font-bold px-2 py-1 rounded-lg transition-all cursor-pointer ${
                            activeAutoScroll.direction === "down" && activeAutoScroll.speed === sp
                              ? "bg-[var(--accent-color)] text-white scale-105"
                              : "text-white/80 hover:bg-white/10"
                          }`}
                        >
                          {sp}x
                        </button>
                      ))}
                      <button
                        onClick={() => {
                          setActiveAutoScroll({ direction: null, speed: 1 });
                          setShowDownSpeeds(false);
                        }}
                        className="text-[9px] font-bold px-2 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg cursor-pointer"
                      >
                        Stop
                      </button>
                    </div>
                  )}
                  <button
                    onClick={() => {
                      setShowDownSpeeds(!showDownSpeeds);
                      setShowUpSpeeds(false);
                    }}
                    className={`w-10 h-10 rounded-full neumorph-btn text-[var(--accent-color)] flex items-center justify-center cursor-pointer hover:scale-105 active:scale-95 ${
                      activeAutoScroll.direction === "down" ? "bg-[var(--accent-color)]! text-white!" : "bg-[var(--panel-bg)]"
                    }`}
                    title="Auto Scroll Down"
                    aria-label="Auto scroll down"
                  >
                    <ChevronDown className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </main>
            </>
          )}
        </div>
      )}

      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 bg-black/35 backdrop-blur-md flex flex-col items-center justify-center z-50 select-none">
          <div className="w-16 h-16 rounded-full border-4 border-white/20 border-t-[var(--accent-color)] animate-spin mb-4" />
          <h4 className="text-sm font-serif font-bold text-white tracking-wider animate-pulse">
            Merging Memories ({loadingProgress}%)
          </h4>
        </div>
      )}

      {/* Settings Modal */}
      <Suspense fallback={null}><SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        participants={participants}
        bgMusicPlaying={bgMusicPlaying}
        onToggleBgMusic={handleToggleBgMusic}
        onUploadBgMusic={handleUploadBgMusic}
        onLogout={handleLogout}
        onTriggerConfetti={triggerConfettiRain}
      /></Suspense>

      <Suspense fallback={null}><StoryViewer
        stories={stories}
        isOpen={showStoryPlayer}
        onClose={() => setShowStoryPlayer(false)}
        initialIndex={storyInitialIdx}
        activeFolder={activeFolder}
      /></Suspense>

      <Suspense fallback={null}><ProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        onViewStories={() => {
          setStoryInitialIdx(0);
          setShowStoryPlayer(true);
        }}
        hasStories={stories.length > 0}
      /></Suspense>

      <Suspense fallback={null}><AILoveOracle
        isOpen={showAILoveOracle}
        onClose={() => setShowAILoveOracle(false)}
      /></Suspense>

      {showRecorder && (
        <ChatRecorder
          open={showRecorder}
          onClose={() => setShowRecorder(false)}
          messages={messages}
          currentUser={settings.currentUser}
          activeFolder={activeFolder}
          chatName={getChatDisplayName()}
        />
      )}

      {/* Global Media Viewer */}
      {currentMediaSet && currentMediaSet.mediaArray.length > 0 && (() => {
        const currentItem = currentMediaSet.mediaArray[currentMediaSet.currentIndex];
        const isLoved = lovedMedia.includes(currentItem.uri);
        const formatDate = (timestamp?: number) => {
          if (!timestamp) return "";
          return new Date(timestamp).toLocaleDateString(undefined, {
            year: "numeric",
            month: "long",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          });
        };

        const toggleLove = (e: React.MouseEvent) => {
          e.stopPropagation();
          triggerHeartBurst(e);
          if (isLoved) {
            setLovedMedia(lovedMedia.filter((u) => u !== currentItem.uri));
          } else {
            setLovedMedia([...lovedMedia, currentItem.uri]);
          }
        };

        return (
          <div
            onClick={() => {
              setCurrentMediaSet(null);
              setSlideshowActive(false);
            }}
            className="fixed inset-0 bg-slate-950/98 backdrop-blur-3xl flex flex-col justify-between items-center z-50 p-3 md:p-6 select-none transition-all duration-300 overflow-hidden"
          >
            {slideshowActive && (
              <div 
                key={currentMediaSet.currentIndex}
                className="absolute top-0 left-0 h-1 bg-gradient-to-r from-rose-500 via-pink-500 to-rose-400 z-50 origin-left animate-slideshow-progress" 
              />
            )}

            <div className="absolute top-1/4 left-1/4 w-[350px] h-[350px] md:w-[500px] md:h-[500px] rounded-full bg-rose-500/10 blur-[120px] pointer-events-none animate-pulse duration-[6000ms]" />
            <div className="absolute bottom-1/4 right-1/4 w-[350px] h-[350px] md:w-[500px] md:h-[500px] rounded-full bg-pink-500/10 blur-[120px] pointer-events-none animate-pulse duration-[6000ms]" />

            {heartParticles.map((p) => (
              <div
                key={p.id}
                style={{
                  position: "fixed",
                  left: p.x,
                  top: p.y,
                  width: p.size,
                  height: p.size,
                  opacity: p.opacity,
                  transform: `translate(-50%, -50%) rotate(${p.rotation}deg)`,
                  color: p.color,
                  pointerEvents: "none",
                  zIndex: 100,
                  transition: "opacity 0.05s linear",
                }}
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-full h-full drop-shadow-[0_2px_8px_rgba(244,63,94,0.4)]">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
              </div>
            ))}

            <div className="w-full max-w-6xl flex items-center justify-between z-10 gap-2 md:gap-4 px-2" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center gap-2">
                <span className="bg-rose-500/15 text-rose-300 font-mono text-[11px] md:text-xs px-3.5 py-1.5 rounded-full border border-rose-500/20 font-semibold select-none shadow-xs shadow-rose-500/5">
                  {currentMediaSet.currentIndex + 1} / {currentMediaSet.mediaArray.length}
                </span>

                <button
                  onClick={() => setSlideshowActive(!slideshowActive)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-all duration-300 ${
                    slideshowActive
                      ? "bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse"
                      : "bg-white/5 text-white/80 border-white/10 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {slideshowActive ? (
                    <>
                      <Pause className="w-3.5 h-3.5 text-rose-400 fill-rose-400" />
                      <span>Playing</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 text-white/70 fill-white/50" />
                      <span>Slideshow</span>
                    </>
                  )}
                </button>
              </div>

              <div className="hidden md:flex items-center gap-2 text-rose-400 font-serif font-medium tracking-wide text-xs bg-white/5 backdrop-blur-md py-1.5 px-5 rounded-full border border-white/10">
                <Sparkles className="w-3.5 h-3.5 text-rose-400 animate-spin" style={{ animationDuration: "6s" }} />
                <span>Our Romantic Love Vault</span>
                <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500 animate-pulse" />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={toggleLove}
                  className={`w-10 h-10 border rounded-full flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95 ${
                    isLoved
                      ? "bg-rose-500/20 text-rose-300 border-rose-500/40 shadow-[0_0_12px_rgba(244,63,94,0.3)] animate-bounce"
                      : "bg-white/5 text-white/70 border-white/10 hover:bg-rose-500/10 hover:border-rose-500/20 hover:text-rose-400"
                  }`}
                  title={isLoved ? "Remove from Favorites" : "Add to Favorites"}
                >
                  <Heart className={`w-4.5 h-4.5 ${isLoved ? "fill-rose-500 text-rose-400" : ""}`} />
                </button>

                <button
                  onClick={() => {
                    setCurrentMediaSet(null);
                    setSlideshowActive(false);
                  }}
                  className="text-white/80 hover:text-rose-300 w-10 h-10 bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/20 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="w-full max-w-6xl flex-1 flex items-center justify-between relative gap-2 md:gap-4 my-2 md:my-4" onClick={(e) => e.stopPropagation()}>
              {currentMediaSet.mediaArray.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateMediaSet(-1);
                  }}
                  className="hidden sm:flex shrink-0 w-12 h-12 bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/30 rounded-full items-center justify-center text-white hover:text-rose-300 transition-all cursor-pointer shadow-md active:scale-90"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
              )}

              <div className="flex-1 h-full flex items-center justify-center relative min-h-0" onClick={(e) => e.stopPropagation()}>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentMediaSet.currentIndex}
                    initial={{ opacity: 0, scale: 0.95, y: 15 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -15 }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                    className="max-h-[50vh] md:max-h-[58vh] max-w-full flex items-center justify-center relative rounded-3xl overflow-hidden ring-1 ring-white/10 shadow-[0_0_80px_rgba(244,63,94,0.18)] bg-black/40 p-1"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHeartBurst(e);
                    }}
                  >
                    {currentItem.type === "video" ? (
                      <Suspense fallback={null}><CustomVideoPlayer
                        src={currentItem.uri}
                        onEnded={() => navigateMediaSet(1)}
                      /></Suspense>
                    ) : (
                      <img
                        src={currentItem.uri}
                        alt="Love Memory"
                        className="max-h-[48vh] md:max-h-[56vh] max-w-full object-contain rounded-2xl select-none"
                        referrerPolicy="no-referrer"
                      />
                    )}

                    {isLoved && (
                      <div className="absolute top-4 right-4 bg-rose-500 text-white p-2 rounded-full shadow-lg animate-pulse z-10">
                        <Heart className="w-4 h-4 fill-current" />
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {currentMediaSet.mediaArray.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateMediaSet(1);
                  }}
                  className="hidden sm:flex shrink-0 w-12 h-12 bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/30 rounded-full items-center justify-center text-white hover:text-rose-300 transition-all cursor-pointer shadow-md active:scale-90"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              )}
            </div>

            <div className="w-full max-w-4xl flex flex-col items-center gap-3 z-10 pb-2 text-center" onClick={(e) => e.stopPropagation()}>
              {currentMediaSet.mediaArray.length > 1 && (
                <div className="w-full max-w-2xl px-4 py-1.5 bg-slate-950/40 backdrop-blur-md rounded-2xl border border-white/5 flex flex-col gap-1 items-center select-none">
                  <div className="flex items-center gap-2 overflow-x-auto py-1 max-w-full no-scrollbar justify-center">
                    {currentMediaSet.mediaArray.map((item, idx) => {
                      const isActive = idx === currentMediaSet.currentIndex;
                      return (
                        <button
                          key={idx}
                          onClick={() => {
                            setCurrentMediaSet({
                              ...currentMediaSet,
                              currentIndex: idx,
                            });
                          }}
                          className={`relative shrink-0 w-10 h-10 md:w-12 md:h-12 rounded-lg overflow-hidden transition-all duration-300 active:scale-90 ${
                            isActive
                              ? "ring-2 ring-rose-500 scale-105 shadow-[0_0_10px_rgba(244,63,94,0.5)]"
                              : "opacity-40 hover:opacity-90 scale-95"
                          }`}
                        >
                          {item.type === "video" ? (
                            <div className="w-full h-full bg-slate-900 flex items-center justify-center text-rose-300 relative">
                              <Play className="w-3 h-3 fill-rose-500 text-rose-400 absolute z-10" />
                              <div className="absolute inset-0 bg-rose-500/10" />
                            </div>
                          ) : (
                            <img
                              src={item.uri}
                              alt=""
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          )}
                          {lovedMedia.includes(item.uri) && (
                            <div className="absolute top-0.5 right-0.5 w-2 h-2 bg-rose-500 rounded-full" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {currentMediaSet.mediaArray.length > 1 && (
                <div className="flex sm:hidden items-center gap-6 my-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigateMediaSet(-1);
                    }}
                    className="w-10 h-10 bg-white/5 border border-white/10 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <span className="text-white/40 text-[11px] font-semibold font-serif">Tap images to scatter hearts</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigateMediaSet(1);
                    }}
                    className="w-10 h-10 bg-white/5 border border-white/10 rounded-full flex items-center justify-center text-white cursor-pointer active:scale-90"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              )}

              {currentItem.text && (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1, duration: 0.35 }}
                  className="px-6 py-3 rounded-2xl bg-slate-900/50 backdrop-blur-xl border border-white/5 max-w-xl shadow-xl font-serif text-sm text-rose-100/95 italic tracking-wide leading-relaxed relative"
                >
                  <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-rose-500 text-[9px] uppercase tracking-widest text-white px-2.5 py-0.5 rounded-full font-sans font-bold flex items-center gap-1">
                    <Heart className="w-2.5 h-2.5 fill-current animate-ping absolute" />
                    <Heart className="w-2.5 h-2.5 fill-current" /> Special Memory
                  </div>
                  "{currentItem.text}"
                </motion.div>
              )}

              {(currentItem.sender || currentItem.timestamp || (currentItem.msgIdx !== undefined && currentItem.msgIdx >= 0)) && (
                <div className="flex flex-wrap items-center justify-center gap-3 text-xs mt-1">
                  {currentItem.sender && (
                    <span className="flex items-center gap-1.5 text-rose-300 font-medium bg-rose-500/10 py-1 px-3 rounded-full border border-rose-500/15">
                      <User className="w-3.5 h-3.5 text-rose-400" />
                      Shared by <span className="font-bold">{currentItem.sender}</span>
                    </span>
                  )}
                  {currentItem.timestamp && (
                    <span className="flex items-center gap-1.5 text-white/60 bg-white/5 py-1 px-3 rounded-full border border-white/10">
                      <Clock className="w-3.5 h-3.5 text-white/40" />
                      {formatDate(currentItem.timestamp)}
                    </span>
                  )}
                  {currentItem.msgIdx !== undefined && currentItem.msgIdx >= 0 && (
                    <button
                      onClick={() => handleGoToChatMessage(currentItem.msgIdx!)}
                      className="flex items-center gap-1.5 text-white font-bold bg-rose-500 hover:bg-rose-600 active:scale-95 py-1.5 px-4 rounded-full shadow-lg shadow-rose-500/25 border border-rose-400/30 transition-all cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Go to Message</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
