/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, useEffect, useRef } from "react";
import { Message } from "../types";
import { Image as ImageIcon, Video as VideoIcon, Film, Headphones } from "lucide-react";
import { buildVaultMediaUrl } from "../utils/crypto";

interface MediaGalleryProps {
  messages: Message[];
  onOpenMedia: (src: string, type: "image" | "video") => void;
  onOpenMediaSet: (msgIdx: number, mediaIdx: number) => void;
  onOpenGallerySet?: (mediaArray: { uri: string; type: "image" | "video"; sender?: string; timestamp?: number; text?: string }[], startIndex: number) => void;
  activeFolder?: string;
}

interface MediaItem {
  uri: string;
  type: "image" | "video" | "audio";
  timestamp: number;
  messageIndex: number;
  itemIndex: number;
  sender?: string;
  text?: string;
}

export default function MediaGallery({ messages, onOpenMedia, onOpenMediaSet, onOpenGallerySet, activeFolder = "data" }: MediaGalleryProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<"all" | "images" | "videos" | "audios">("all");
  const [visibleCount, setVisibleCount] = useState(30);

  const normalizeMediaUri = (uri: string): string => {
    return buildVaultMediaUrl(uri, activeFolder);
  };

  // Extract and index all media items
  const mediaItems = useMemo(() => {
    const items: MediaItem[] = [];
    messages.forEach((msg, mIdx) => {
      let offset = 0;
      if (msg.photos) {
        msg.photos.forEach((photo, pIdx) => {
          items.push({
            uri: normalizeMediaUri(photo.uri),
            type: "image",
            timestamp: msg.timestamp_ms,
            messageIndex: mIdx,
            itemIndex: pIdx,
            sender: msg.sender_name,
            text: msg.content,
          });
        });
        offset = msg.photos.length;
      }
      if (msg.videos) {
        msg.videos.forEach((video, vIdx) => {
          items.push({
            uri: normalizeMediaUri(video.uri),
            type: "video",
            timestamp: msg.timestamp_ms,
            messageIndex: mIdx,
            itemIndex: offset + vIdx,
            sender: msg.sender_name,
            text: msg.content,
          });
        });
      }
      if (msg.audio_files) {
        msg.audio_files.forEach((audio, aIdx) => {
          items.push({
            uri: normalizeMediaUri(audio.uri),
            type: "audio",
            timestamp: msg.timestamp_ms,
            messageIndex: mIdx,
            itemIndex: aIdx,
            sender: msg.sender_name,
            text: msg.content,
          });
        });
      }
    });
    return items.sort((a, b) => b.timestamp - a.timestamp); // Newest first
  }, [messages, activeFolder]);

  // Filter based on active tab
  const filteredItems = useMemo(() => {
    if (activeTab === "all") return mediaItems;
    if (activeTab === "images") return mediaItems.filter((i) => i.type === "image");
    if (activeTab === "videos") return mediaItems.filter((i) => i.type === "video");
    if (activeTab === "audios") return mediaItems.filter((i) => i.type === "audio");
    return mediaItems;
  }, [mediaItems, activeTab]);

  const displayedItems = useMemo(() => {
    return filteredItems.slice(0, visibleCount);
  }, [filteredItems, visibleCount]);

  // Infinite scroll
  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) return;
      const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
      if (scrollHeight - scrollTop - clientHeight < 200) {
        if (visibleCount < filteredItems.length) {
          setVisibleCount((prev) => Math.min(prev + 30, filteredItems.length));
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
  }, [filteredItems.length, visibleCount]);

  const handleItemClick = (item: MediaItem) => {
    if (item.type === "audio") return; // Audio is played inline
    if (onOpenGallerySet) {
      const galleryMedia = filteredItems
        .filter((i) => i.type === "image" || i.type === "video")
        .map((i) => ({
          uri: i.uri,
          type: i.type as "image" | "video",
          sender: i.sender,
          timestamp: i.timestamp,
          text: i.text,
          msgIdx: i.messageIndex,
        }));
      const clickedIdx = galleryMedia.findIndex((i) => i.uri === item.uri);
      onOpenGallerySet(galleryMedia, clickedIdx >= 0 ? clickedIdx : 0);
    } else {
      onOpenMediaSet(item.messageIndex, item.itemIndex);
    }
  };

  return (
    <div className="flex flex-col flex-1 h-full overflow-hidden">
      {/* Category Tabs */}
      <div className="flex gap-2 p-4 shrink-0 overflow-x-auto select-none border-b border-[var(--border-color)]">
        {(["all", "images", "videos", "audios"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => {
              setActiveTab(tab);
              setVisibleCount(30);
            }}
            className={`py-2 px-4 rounded-full text-xs font-semibold capitalize neumorph-btn transition-all ${
              activeTab === tab
                ? "text-white bg-[var(--accent-color)]"
                : "text-[var(--text-muted)] bg-[var(--panel-bg)]"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Grid Container */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto p-4"
      >
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-8 select-none">
            <ImageIcon className="w-12 h-12 text-[var(--accent-color)] opacity-20 mb-3" />
            <p className="font-serif text-lg text-[var(--text-main)] font-semibold">No media items found</p>
            <p className="text-xs text-[var(--text-muted)] max-w-xs mt-1">There are no files matching this category.</p>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3.5">
            {displayedItems.map((item, idx) => {
              const dateStr = new Date(item.timestamp).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              });

              return (
                <div
                  key={idx}
                  onClick={() => handleItemClick(item)}
                  className="aspect-square relative rounded-2xl overflow-hidden border border-[var(--border-color)] neumorph-card cursor-pointer group hover:scale-[1.03] transition-all"
                >
                  {item.type === "image" && (
                    <img
                      src={item.uri}
                      alt="Gallery"
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-500"
                      referrerPolicy="no-referrer"
                    />
                  )}

                  {item.type === "video" && (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-black/5 relative">
                      <Film className="w-6 h-6 text-[var(--accent-color)]" />
                      <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <VideoIcon className="w-8 h-8 text-white fill-white" />
                      </div>
                    </div>
                  )}

                  {item.type === "audio" && (
                    <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-black/5">
                      <Headphones className="w-6 h-6 text-[var(--accent-color)] mb-1" />
                      <audio
                        src={item.uri}
                        controls
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = "none";
                        }}
                        className="w-full scale-75 origin-center opacity-80"
                      />
                    </div>
                  )}

                  {/* Date Overlay badge */}
                  <span className="absolute bottom-1.5 right-1.5 bg-black/40 text-white text-[9px] px-1.5 py-0.5 rounded-md font-medium select-none pointer-events-none">
                    {dateStr}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
