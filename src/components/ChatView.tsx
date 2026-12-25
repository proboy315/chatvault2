/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useMemo, ChangeEvent } from "react";
import { Message, Photo, Video } from "../types";
import { Heart, Search, Calendar, ChevronUp, ChevronDown, Play, Pause, FileAudio, ExternalLink, Volume2 } from "lucide-react";
import TiltCard from "./TiltCard";
import { buildVaultMediaUrl } from "../utils/api";

interface ChatViewProps {
  messages: Message[];
  currentUser: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeMatchIndex: number;
  searchMatches: number[];
  onNavigateSearch: (direction: "prev" | "next") => void;
  onOpenMedia: (src: string, type: "image" | "video") => void;
  onOpenMediaSet: (msgIdx: number, mediaIdx: number) => void;
  activeFolder?: string;
  enableBgVideo?: boolean;
  filterMatchesOnly?: boolean;
  jumpToMsgIdx?: number | null;
  onClearJumpTarget?: () => void;
  /** Studio recorder mode: start at the oldest message and load batches eagerly. */
  recordingMode?: boolean;
  /** Lets an owner (the recorder) observe and drive the scroll container. */
  externalScrollRef?: React.RefObject<HTMLDivElement | null>;
  /** Reports how many messages are currently rendered in the scroll window. */
  onVisibleCount?: (count: number) => void;
}

export default function ChatView({
  messages,
  currentUser,
  searchQuery,
  onSearchChange,
  activeMatchIndex,
  searchMatches,
  onNavigateSearch,
  onOpenMedia,
  onOpenMediaSet,
  activeFolder = "data",
  enableBgVideo = false,
  filterMatchesOnly = false,
  jumpToMsgIdx = null,
  onClearJumpTarget = () => {},
  recordingMode = false,
  externalScrollRef,
  onVisibleCount,
}: ChatViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visibleLimit, setVisibleLimit] = useState(150);
  const [initialMode, setInitialMode] = useState<"oldest" | "newest" | null>(null);
  const [doubleClickedId, setDoubleClickedId] = useState<string | null>(null);
  
  // AUDIO SINGLE PLAYBACK: Ref to track currently playing audio
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);

  // Reset when messages change (recording always starts from the first message).
  useEffect(() => {
    setInitialMode(recordingMode ? "oldest" : null);
    setVisibleLimit(recordingMode ? 200 : 150);
  }, [messages, recordingMode]);

  // Adjust scroll when mode is selected
  useEffect(() => {
    if (initialMode === "newest" && containerRef.current) {
      setTimeout(() => {
        if (containerRef.current) {
          containerRef.current.scrollTop = containerRef.current.scrollHeight;
        }
      }, 50);
    } else if (initialMode === "oldest" && containerRef.current) {
      setTimeout(() => {
        if (containerRef.current) {
          containerRef.current.scrollTop = 0;
        }
      }, 50);
    }
  }, [initialMode]);

  // Local state for windowed view when jumping to a search result or specific message
  const [viewRangeCenter, setViewRangeCenter] = useState<number | null>(null);
  const [jumpRadius, setJumpRadius] = useState<number>(60);

  // Auto set initial mode if searching
  useEffect(() => {
    if (searchQuery.trim() && initialMode === null) {
      setInitialMode("oldest");
    }
  }, [searchQuery, initialMode]);

  // Reset jump window when search query is completely cleared
  useEffect(() => {
    if (!searchQuery.trim() && jumpToMsgIdx === null) {
      setViewRangeCenter(null);
    }
  }, [searchQuery, jumpToMsgIdx]);

  // ========== FAST & ACCURATE JUMP LOGIC (ZERO LAG) ==========
  useEffect(() => {
    if (jumpToMsgIdx === null || jumpToMsgIdx < 0 || jumpToMsgIdx >= messages.length) return;

    if (initialMode === null) {
      setInitialMode("oldest");
    }

    // Set view center around target index
    setViewRangeCenter(jumpToMsgIdx);
    setJumpRadius(60);

    // Scroll to exact target element in next frame once rendered
    let raf1: number;
    let raf2: number;

    const tryScroll = () => {
      const element = document.querySelector(`[data-index="${jumpToMsgIdx}"]`);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "center" });

        // Highlight animation
        element.classList.remove("search-bounce-active");
        void (element as HTMLElement).offsetWidth;
        element.classList.add("search-bounce-active");
        setTimeout(() => element.classList.remove("search-bounce-active"), 2000);
      }
    };

    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(tryScroll);
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [jumpToMsgIdx, messages.length]);

  // O(1) Set lookup for search match indices
  const searchMatchesSet = useMemo(() => new Set(searchMatches), [searchMatches]);

  // Helper to highlight search query inside text
  const renderHighlightedText = (text: string, query: string) => {
    if (!query || !query.trim() || !text) return text;
    const q = query.trim().toLowerCase();
    const lowerText = text.toLowerCase();
    const parts: React.ReactNode[] = [];
    let lastIdx = 0;
    let matchIdx = lowerText.indexOf(q);

    if (matchIdx === -1) return text;

    while (matchIdx !== -1) {
      if (matchIdx > lastIdx) {
        parts.push(text.substring(lastIdx, matchIdx));
      }
      parts.push(
        <mark
          key={matchIdx}
          className="bg-amber-300 dark:bg-amber-400 text-amber-950 font-bold px-1.5 py-0.5 rounded shadow-2xs"
        >
          {text.substring(matchIdx, matchIdx + q.length)}
        </mark>
      );
      lastIdx = matchIdx + q.length;
      matchIdx = lowerText.indexOf(q, lastIdx);
    }

    if (lastIdx < text.length) {
      parts.push(text.substring(lastIdx));
    }

    return parts;
  };

  // Group messages by date
  const groupedMessages = useMemo(() => {
    let msgsToGroup: { msg: Message; originalIndex: number }[] = [];

    if (filterMatchesOnly && searchMatches.length > 0) {
      messages.forEach((msg, idx) => {
        if (searchMatchesSet.has(idx)) {
          msgsToGroup.push({ msg, originalIndex: idx });
        }
      });
    } else if (viewRangeCenter !== null) {
      // JUMP MODE: Render lightweight focused window around target
      const startIndex = Math.max(0, viewRangeCenter - jumpRadius);
      const endIndex = Math.min(messages.length, viewRangeCenter + jumpRadius);

      for (let i = startIndex; i < endIndex; i++) {
        msgsToGroup.push({ msg: messages[i], originalIndex: i });
      }
    } else {
      // NORMAL MODE: Render slice based on visibleLimit
      const mode = initialMode || (recordingMode ? "oldest" : "newest");
      const startIndex = mode === "newest"
        ? Math.max(0, messages.length - visibleLimit)
        : 0;
      const endIndex = mode === "newest"
        ? messages.length
        : Math.min(messages.length, visibleLimit);

      for (let i = startIndex; i < endIndex; i++) {
        msgsToGroup.push({ msg: messages[i], originalIndex: i });
      }
    }

    const groups: { date: string; msgs: { msg: Message; originalIndex: number }[] }[] = [];
    let currentGroup: { date: string; msgs: { msg: Message; originalIndex: number }[] } | null = null;

    msgsToGroup.forEach(({ msg, originalIndex }) => {
      const dateStr = new Date(msg.timestamp_ms).toLocaleDateString(undefined, {
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "numeric",
      });

      if (!currentGroup || currentGroup.date !== dateStr) {
        currentGroup = { date: dateStr, msgs: [] };
        groups.push(currentGroup);
      }
      currentGroup.msgs.push({ msg, originalIndex });
    });

    return groups;
  }, [
    messages,
    visibleLimit,
    initialMode,
    filterMatchesOnly,
    searchMatchesSet,
    searchMatches,
    viewRangeCenter,
    jumpRadius,
    recordingMode,
  ]);

  // Infinite scroll listener
  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) return;
      const { scrollTop, scrollHeight, clientHeight } = containerRef.current;

      if (viewRangeCenter !== null) {
        // Expand window when scrolling near edges during jump mode
        if (scrollTop < 300 || scrollHeight - scrollTop - clientHeight < 300) {
          setJumpRadius((prev) => Math.min(prev + 50, 1000));
        }
        return;
      }

      if (!initialMode) return;
      
      if (initialMode === "oldest") {
        if (scrollHeight - scrollTop - clientHeight < (recordingMode ? 1400 : 800)) {
          if (visibleLimit < messages.length) {
            setVisibleLimit((prev) => Math.min(prev + (recordingMode ? 250 : 150), messages.length));
          }
        }
      } else if (initialMode === "newest") {
        if (scrollTop < 400) {
          if (visibleLimit < messages.length) {
            const oldScrollHeight = scrollHeight;
            setVisibleLimit((prev) => Math.min(prev + 150, messages.length));
            setTimeout(() => {
              if (containerRef.current) {
                const newScrollHeight = containerRef.current.scrollHeight;
                containerRef.current.scrollTop += (newScrollHeight - oldScrollHeight);
              }
            }, 15);
          }
        }
      }
    };

    const container = containerRef.current;
    if (container) {
      container.addEventListener("scroll", handleScroll);
    }
    return () => {
      if (container) {
        container.removeEventListener("scroll", handleScroll);
      }
    };
  }, [messages.length, visibleLimit, initialMode, recordingMode]);

  // Tell an observer (the studio recorder) how many messages are rendered.
  useEffect(() => {
    if (!onVisibleCount) return;
    onVisibleCount(Math.min(visibleLimit, messages.length));
  }, [visibleLimit, messages.length, onVisibleCount]);

  // Robust media URI normalizer
  const normalizeMediaUri = (uri: string): string => {
    return buildVaultMediaUrl(uri, activeFolder);
  };

  const handleDoubleTap = (id: string, originalIndex: number) => {
    setDoubleClickedId(id);
    setTimeout(() => setDoubleClickedId(null), 800);

    const msg = messages[originalIndex];
    if (msg) {
      if (!msg.reactions) msg.reactions = [];
      const alreadyReacted = msg.reactions.some((r) => r.actor === currentUser);
      if (!alreadyReacted) {
        msg.reactions.push({ reaction: "❤️", actor: currentUser });
      }
    }
  };

  const isReelUrl = (url?: string): boolean => {
    return !!url && /instagram\.com\/reel\//i.test(url);
  };

  const isTikTokUrl = (url?: string): boolean => {
    return !!url && (/tiktok\.com/i.test(url) || /tiktokv\.com/i.test(url));
  };

  // Internal Audio Player Component (WhatsApp Style) with SINGLE PLAYBACK
  const AudioPlayer = ({ src }: { src: string }) => {
    const audioRef = useRef<HTMLAudioElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [duration, setDuration] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);

    const togglePlay = () => {
      if (!audioRef.current) return;
      
      // --- SINGLE PLAYBACK LOGIC ---
      if (currentAudioRef.current && currentAudioRef.current !== audioRef.current) {
        currentAudioRef.current.pause();
        const pauseEvent = new Event('pause');
        currentAudioRef.current.dispatchEvent(pauseEvent);
      }

      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play().catch((err) => {
          console.warn("Audio play prevented or failed", err);
          setIsPlaying(false);
        });
        currentAudioRef.current = audioRef.current;
      }
      setIsPlaying(!isPlaying);
    };

    // Event listeners to sync UI when audio is paused externally
    useEffect(() => {
      const audio = audioRef.current;
      if (!audio) return;

      const handlePlay = () => {
        setIsPlaying(true);
        currentAudioRef.current = audio;
      };
      const handlePause = () => {
        setIsPlaying(false);
        if (currentAudioRef.current === audio) {
          currentAudioRef.current = null;
        }
      };
      const handleEnded = () => {
        setIsPlaying(false);
        if (currentAudioRef.current === audio) {
          currentAudioRef.current = null;
        }
      };

      audio.addEventListener('play', handlePlay);
      audio.addEventListener('pause', handlePause);
      audio.addEventListener('ended', handleEnded);

      return () => {
        audio.removeEventListener('play', handlePlay);
        audio.removeEventListener('pause', handlePause);
        audio.removeEventListener('ended', handleEnded);
      };
    }, []);

    const handleTimeUpdate = () => {
      if (!audioRef.current) return;
      setCurrentTime(audioRef.current.currentTime);
    };

    const handleLoadedMetadata = () => {
      if (!audioRef.current) return;
      setDuration(audioRef.current.duration);
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!audioRef.current) return;
      const val = parseFloat(e.target.value);
      audioRef.current.currentTime = val;
      setCurrentTime(val);
    };

    const formatTime = (t: number) => {
      if (isNaN(t) || !isFinite(t)) return "0:00";
      const mins = Math.floor(t / 60);
      const secs = Math.floor(t % 60);
      return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    return (
      <div className="flex items-center gap-2 w-full max-w-xs py-0.5">
        <audio
          ref={audioRef}
          src={src}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onError={() => {
            setIsPlaying(false);
            if (currentAudioRef.current === audioRef.current) {
              currentAudioRef.current = null;
            }
          }}
          onEnded={() => {
            setIsPlaying(false);
            if (currentAudioRef.current === audioRef.current) {
              currentAudioRef.current = null;
            }
          }}
          className="hidden"
        />
        <button
          onClick={togglePlay}
          className="w-7 h-7 rounded-full bg-[var(--accent-color)] text-white flex items-center justify-center hover:scale-105 active:scale-95 transition-all shrink-0 shadow-md"
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
        </button>
        <div className="flex-1 flex items-center gap-2 min-w-0">
          <input
            type="range"
            min="0"
            max={duration || 1}
            step="0.1"
            value={currentTime}
            onChange={handleSeek}
            className="flex-1 accent-[var(--accent-color)] h-1 cursor-pointer rounded-lg appearance-none bg-[var(--border-color)]"
          />
          <span className="text-[9px] font-mono text-[var(--text-muted)] shrink-0 font-medium">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col flex-1 h-full overflow-hidden relative">
      {/* Romantic Animated Video Background */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 select-none">
        {enableBgVideo ? (
          <div className="chat-ambient" aria-hidden="true" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-b from-[var(--panel-bg)]/20 via-[var(--panel-bg)]/10 to-[var(--panel-bg)]/30 backdrop-blur-[1px]" />
        )}
      </div>

      {/* Scrollable Chat Area */}
      <div
        ref={(node) => {
          containerRef.current = node;
          if (externalScrollRef) externalScrollRef.current = node;
        }}
        className="chat-scroll flex-1 overflow-y-auto px-4 py-6 space-y-6 relative z-10"
      >
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-8 select-none">
            <Heart className="w-12 h-12 text-[var(--accent-color)] opacity-20 animate-pulse mb-3" />
            <p className="font-serif text-lg text-[var(--text-main)] font-semibold">
              Loading our memories...
            </p>
            <p className="text-xs text-[var(--text-muted)] max-w-xs mt-2 leading-relaxed">
              Please make sure your Instagram export JSON files (like <code>message_1.json</code>) are placed inside the <strong><code>data/</code></strong> folder.
            </p>
          </div>
        ) : (initialMode === null && jumpToMsgIdx === null && !recordingMode) ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-6 select-none animate-scale">
            <TiltCard
              maxTilt={12}
              scale={1.03}
              className="neumorph-card bg-[var(--panel-bg)]/90 p-8 rounded-[32px] border border-[var(--border-color)] shadow-xl max-w-xs w-full space-y-6"
            >
              <div className="flex justify-center">
                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-rose-400 to-pink-500 flex items-center justify-center shadow-lg shadow-pink-500/20 animate-pulse duration-1000">
                  <Heart className="w-8 h-8 text-white fill-current" />
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="font-serif text-lg font-extrabold text-[var(--text-main)]">
                  Start our journey
                </h3>
                <p className="text-[11px] text-[var(--text-muted)] leading-normal">
                  Would you like to start reading from the very beginning or see our latest memories?
                </p>
              </div>
              <div className="flex flex-col gap-3 pt-2">
                <button
                  onClick={() => setInitialMode("newest")}
                  className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 text-white font-bold text-xs hover:opacity-95 hover:scale-[1.02] active:scale-98 transition-all cursor-pointer shadow-md shadow-pink-500/10"
                >
                  New (Newest Messages)
                </button>
                <button
                  onClick={() => setInitialMode("oldest")}
                  className="w-full py-3 px-4 rounded-2xl bg-[var(--panel-bg)] text-[var(--accent-color)] border border-[var(--border-color)] neumorph-btn font-bold text-xs hover:opacity-95 hover:scale-[1.02] active:scale-98 transition-all cursor-pointer shadow-xs"
                >
                  Old (Oldest Messages)
                </button>
              </div>
            </TiltCard>
          </div>
        ) : (
          groupedMessages.map((group) => (
            <div key={group.date} className="space-y-4">
              {/* Date Header */}
              <div className="flex justify-center my-6 select-none">
                <span className="chat-date px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] neumorph-inset bg-[var(--panel-bg)] border border-[var(--border-color)]">
                  {group.date}
                </span>
              </div>

              {/* Message Rows */}
              {group.msgs.map(({ msg, originalIndex }) => {
                const isSent = msg.sender_name === currentUser;
                const msgId = `${msg.timestamp_ms}-${msg.sender_name}-${originalIndex}`;
                const isMatch = searchMatchesSet.has(originalIndex);
                const isActiveMatch = searchMatches[activeMatchIndex] === originalIndex;

                const hasPhotos = (msg.photos?.length ?? 0) > 0;
                const hasVideos = (msg.videos?.length ?? 0) > 0;
                const hasAudio = (msg.audio_files?.length ?? 0) > 0;
                const hasSticker = !!msg.sticker?.uri;

                return (
                  <div
                    key={msgId}
                    data-index={originalIndex}
                    className={`chat-row flex flex-col max-w-[85%] sm:max-w-[75%] ${
                      isSent ? "ml-auto items-end" : "mr-auto items-start"
                    }`}
                  >
                    {/* Sender Tag */}
                    <span className="chat-sender text-[10px] font-semibold text-[var(--text-muted)] mb-1 px-1.5">
                      {isSent ? "You" : msg.sender_name}
                    </span>

                    {/* Bubble */}
                    <div
                      onDoubleClick={() => handleDoubleTap(msgId, originalIndex)}
                      className={`chat-bubble relative p-3.5 rounded-2xl text-sm transition-all duration-300 shadow-sm ${
                        isSent
                          ? "chat-bubble-sent bg-[var(--bubble-sent)] text-[var(--bubble-sent-text)] rounded-tr-none"
                          : "chat-bubble-recv bg-[var(--bubble-recv)] text-[var(--text-main)] rounded-tl-none border border-[var(--border-color)]"
                      } ${
                        isMatch
                          ? isActiveMatch
                            ? "ring-4 ring-amber-400 ring-offset-2 scale-[1.02] shadow-lg shadow-amber-300/30"
                            : "ring-2 ring-amber-300 ring-offset-1"
                          : ""
                      }`}
                    >
                      {/* Double Click Heart Burst */}
                      {doubleClickedId === msgId && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-10">
                          <Heart className="w-12 h-12 text-rose-500 fill-rose-500 animate-ping absolute" />
                          <Heart className="w-10 h-10 text-rose-500 fill-rose-500 animate-bounce" />
                        </div>
                      )}

                      {/* Content */}
                      {msg.content && (
                        <div className="whitespace-pre-wrap break-words leading-relaxed select-text">
                          {renderHighlightedText(msg.content, searchQuery)}
                        </div>
                      )}

                      {msg.is_unsent && (
                        <span className={`italic text-xs ${isSent ? "text-[var(--bubble-sent-text)]" : "text-[var(--text-muted)]"}`}>
                          This message was unsent
                        </span>
                      )}

                      {/* Photos */}
                      {hasPhotos && (
                        <div className="grid grid-cols-1 gap-2 mt-2.5">
                          {msg.photos!.map((photo, pIdx) => {
                            const src = normalizeMediaUri(photo.uri);
                            return (
                              <div
                                key={pIdx}
                                onClick={() => onOpenMediaSet(originalIndex, pIdx)}
                                className="overflow-hidden rounded-xl border border-[var(--border-color)] max-h-64 cursor-pointer hover:opacity-95 transition-all"
                              >
                                <img
                                  src={src}
                                  alt="Attachment"
                                  loading={recordingMode ? "eager" : "lazy"}
                                  decoding="async"
                                  onError={(event) => {
                                    // Hide an attachment the vault no longer holds instead of
                                    // leaving a broken-image glyph in the conversation.
                                    event.currentTarget.style.display = "none";
                                  }}
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Videos */}
                      {hasVideos && (
                        <div className="grid grid-cols-1 gap-2 mt-2.5">
                          {msg.videos!.map((video, vIdx) => {
                            const src = normalizeMediaUri(video.uri);
                            return (
                              <div
                                key={vIdx}
                                onClick={() => onOpenMediaSet(originalIndex, (msg.photos?.length ?? 0) + vIdx)}
                                className="relative overflow-hidden rounded-xl border border-[var(--border-color)] cursor-pointer hover:opacity-95 transition-all max-h-64 flex items-center justify-center bg-black/5"
                              >
                                <div className="absolute w-12 h-12 rounded-full bg-black/40 text-white flex items-center justify-center z-10 backdrop-blur-xs">
                                  <Play className="w-5 h-5 fill-white" />
                                </div>
                                <img
                                  src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='160' fill='%23fce4ec'%3E%3Crect width='240' height='160'/%3E%3C/svg%3E"
                                  className="w-full object-cover opacity-20"
                                  style={{ minHeight: "120px" }}
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Audio (WhatsApp style with single playback) */}
                      {hasAudio && (
                        <div className="mt-2.5 space-y-1.5">
                          {msg.audio_files!.map((audio, aIdx) => {
                            const src = normalizeMediaUri(audio.uri);
                            return (
                              <div
                                key={aIdx}
                                className="p-2 rounded-xl bg-black/10 dark:bg-white/5 flex items-center border border-[var(--border-color)] w-full"
                              >
                                <AudioPlayer src={src} />
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Sticker */}
                      {hasSticker && (
                        <div className="mt-2 w-24 h-24 select-none">
                          <img
                            src={normalizeMediaUri(msg.sticker!.uri)}
                            alt="Sticker"
                            className="w-full h-full object-contain"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      )}

                      {/* Share */}
                      {msg.share && (
                        <div className="mt-2 p-3 rounded-xl bg-black/5 border border-[var(--border-color)] text-xs flex flex-col gap-1.5">
                          {isReelUrl(msg.share.link) ? (
                            <div className="flex items-center gap-2 font-semibold text-[var(--accent-color)]">
                              <Play className="w-4 h-4 fill-current" />
                              Instagram Reel
                            </div>
                          ) : isTikTokUrl(msg.share.link) ? (
                            <div className="flex items-center gap-2 font-semibold text-teal-400">
                              <Play className="w-4 h-4 fill-current" />
                              TikTok Video
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-main)]">
                              <ExternalLink className="w-3.5 h-3.5" />
                              Shared Post
                            </div>
                          )}
                          {msg.share.share_text && (
                            <p className="text-[var(--text-muted)] line-clamp-3 leading-relaxed">
                              {msg.share.share_text}
                            </p>
                          )}
                          {msg.share.link && (
                            <a
                              href={msg.share.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[var(--accent-color)] font-bold underline truncate block mt-1 hover:opacity-80"
                            >
                              Open Link
                            </a>
                          )}
                        </div>
                      )}

                      {/* Timestamp */}
                      <div className={`text-[10px] ${isSent ? "text-[var(--bubble-sent-text)]" : "text-[var(--text-main)] opacity-75"} text-right mt-1.5 select-none font-mono`}>
                        {new Date(msg.timestamp_ms).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: true,
                        })}
                      </div>
                    </div>

                    {/* Reactions */}
                    {msg.reactions && msg.reactions.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5 select-none">
                        {msg.reactions.map((react, rIdx) => (
                          <span
                            key={rIdx}
                            title={`Reaction by ${react.actor}`}
                            className="text-[10px] px-2 py-0.5 rounded-full neumorph-card flex items-center bg-[var(--panel-bg)] border border-[var(--border-color)] shadow-xs animate-scale"
                          >
                            {react.reaction}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
