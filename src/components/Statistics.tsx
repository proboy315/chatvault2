/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from "react";
import { Message } from "../types";
import {
  BarChart2,
  Heart,
  Calendar,
  Clock,
  Smile,
  MessageSquare,
  Tag,
  MessageCircle,
  Sparkles,
  Phone,
  Video,
  Image,
  Award,
  Coffee
} from "lucide-react";

interface StatisticsProps {
  messages: Message[];
  currentUser: string;
}

type TabType = "overview" | "calls" | "patterns" | "chemistry";

interface StatsType {
  totalMessages: number;
  senderCounts: Record<string, number>;
  mediaCounts: { photos: number; videos: number; audios: number; stickers: number; links: number };
  hourly24: number[];
  weekdayDistribution: number[];
  avgLength: number;
  loveKeywordCount: number;
  topicCounts: Record<string, number>;
  topWords: { word: string; count: number }[];
  topEmojis: { emoji: string; count: number }[];
  totalCallsCount: number;
  videoCallsCount: number;
  audioCallsCount: number;
  missedCallsCount: number;
  totalCallDurationSec: number;
  senderCallDurations: Record<string, number>;
  sorryCounts: Record<string, number>;
  gussaCounts: Record<string, number>;
  lateNightPercentage: number;
  chemistryScore: number;
}

export default function Statistics({ messages, currentUser }: StatisticsProps) {
  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);

  // Compute all statistics in a highly comprehensive single useMemo loop
  const stats = useMemo<StatsType>(() => {
    const totalMessages = messages.length;
    const senderCounts: Record<string, number> = {};
    const mediaCounts = { photos: 0, videos: 0, audios: 0, stickers: 0, links: 0 };
    
    // Detailed distributions
    const hourly24 = Array(24).fill(0);
    const weekdayDistribution = Array(7).fill(0); // 0: Sun, 1: Mon, etc.
    let totalWordLength = 0;
    let loveKeywordCount = 0;

    // Call stats
    let totalCallsCount = 0;
    let videoCallsCount = 0;
    let audioCallsCount = 0;
    let missedCallsCount = 0;
    let totalCallDurationSec = 0;
    const senderCallDurations: Record<string, number> = {};

    // Emojis parsing
    const emojiFrequencies: Record<string, number> = {};
    const emojiRegex = /(\u00a9|\u00ae|[\u2000-\u3300]|\ud83c[\ud000-\udfff]|\ud83d[\ud000-\udfff]|\ud83e[\ud000-\udfff])/g;

    // Sorry & Gussa tracker
    const sorryCounts: Record<string, number> = {};
    const gussaCounts: Record<string, number> = {};

    // Word frequencies (stop words in both English and Roman Urdu/Hindi)
    const stopWords = new Set([
      "the", "a", "an", "and", "is", "of", "to", "in", "it", "on", "for", "with", "this", "that", "at", "by", "be", "or", "as", "are", "from", "your", "my", "me", "i", "you", "he", "she", "they", "we",
      "ko", "ki", "ka", "ke", "kya", "se", "ek", "hai", "aur", "bhi", "me", "ne", "par", "toh", "hi", "he", "to", "or", "ye", "yeh", "ho", "jo", "kar", "kuch", "is", "raha", "rahi", "tha", "thi", "gaya", "gayi", "batao", "kya", "kuch", "na", "hi", "h", "b", "kr", "re", "r", "n", "m", "k", "s", "p", "o", "u", "i", "a", "kuch", "apne", "apna", "mujhe", "tum", "tujhe", "hum", "hume", "mera", "meri", "mere", "tumhara", "tumhari", "voh", "woh", "wo", "hain", "ke liye", "diya", "di", "pe", "ab", "sab", "par", "thoda", "bohot", "bohut", "bahut", "ji", "haan", "acha", "achha", "hoga", "hogi"
    ]);

    const wordFrequencies: Record<string, number> = {};
    const topicCounts: Record<string, number> = {
      "Love & Sweet Talk ♥": 0,
      "Daily Life & Food ☕": 0,
      "Marriage & Future 💍": 0,
      "Memories & Stories 📸": 0,
      "Cute Fights & Sorry 🥺": 0
    };

    messages.forEach((msg) => {
      const sender = msg.sender_name || "Unknown";
      
      // 1. Message counts
      senderCounts[sender] = (senderCounts[sender] || 0) + 1;

      // 2. Media counts
      if (msg.photos?.length) mediaCounts.photos += msg.photos.length;
      if (msg.videos?.length) mediaCounts.videos += msg.videos.length;
      if (msg.audio_files?.length) mediaCounts.audios += msg.audio_files.length;
      if (msg.sticker) mediaCounts.stickers += 1;
      if (msg.share?.link) mediaCounts.links += 1;

      // 3. Time Distributions
      const date = new Date(msg.timestamp_ms);
      const hour = date.getHours();
      const day = date.getDay();
      
      hourly24[hour]++;
      weekdayDistribution[day]++;

      // 4. Content Analytics
      if (msg.content) {
        totalWordLength += msg.content.length;
        const textLower = msg.content.toLowerCase();

        // Sorry & Gussa counting per person
        if (textLower.includes("sorry") || textLower.includes("maaf") || textLower.includes("galti") || textLower.includes("plz")) {
          sorryCounts[sender] = (sorryCounts[sender] || 0) + 1;
        }
        if (textLower.includes("gussa") || textLower.includes("naraz") || textLower.includes("declined") || textLower.includes("decline")) {
          gussaCounts[sender] = (gussaCounts[sender] || 0) + 1;
        }

        // Count love keywords
        if (
          textLower.match(/(love|pyar|mohabbat|jaan|baby|shona|sweet|miss|ishq|heart|dil|love you|i love you|care|khayal)/gi)
        ) {
          loveKeywordCount++;
        }

        // Topics Classification
        if (textLower.match(/(love|pyar|mohabbat|jaan|baby|shona|sweet|miss|ishq|heart|dil|love you|i love you|care|khayal)/i)) {
          topicCounts["Love & Sweet Talk ♥"]++;
        }
        if (textLower.match(/(khana|kya|aur|haha|😂|lol|karo|gaye|dinner|lunch|breakfast|batao|kya kar|kuch nahi|suno)/i)) {
          topicCounts["Daily Life & Food ☕"]++;
        }
        if (textLower.match(/(future|shadi|marry|zindagi|hamesha|forever|together|sath|marriage|life|wifey|husband|august|agust)/i)) {
          topicCounts["Marriage & Future 💍"]++;
        }
        if (textLower.match(/(purani|yaad|day|story|photos|video|purane|purana|click|last year|date|milna|mile)/i)) {
          topicCounts["Memories & Stories 📸"]++;
        }
        if (textLower.match(/(sorry|please|galti|gussa|maaf|trust|yakeen|gussa na|naraz|plz|maafi)/i)) {
          topicCounts["Cute Fights & Sorry 🥺"]++;
        }

        // Extract emojis
        const emojis = msg.content.match(emojiRegex);
        if (emojis) {
          emojis.forEach((emoji) => {
            emojiFrequencies[emoji] = (emojiFrequencies[emoji] || 0) + 1;
          });
        }

        // Word extraction for frequency cloud
        const cleanedText = textLower.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?"'’]/g, " ");
        const words = cleanedText.split(/\s+/);
        words.forEach(w => {
          const word = w.trim();
          if (word.length > 2 && !stopWords.has(word)) {
            wordFrequencies[word] = (wordFrequencies[word] || 0) + 1;
          }
        });
      }

      // 5. Calls Analytics
      if (msg.call_duration !== undefined) {
        totalCallsCount++;
        totalCallDurationSec += msg.call_duration;
        senderCallDurations[sender] = (senderCallDurations[sender] || 0) + msg.call_duration;
        const isVideo = msg.content ? /video/i.test(msg.content) : true;
        if (isVideo) videoCallsCount++;
        else audioCallsCount++;
      } else if (msg.content) {
        const textLower = msg.content.toLowerCase();
        const isCallEnded = textLower.includes("call ended") || textLower.includes("video call") || textLower.includes("audio call");

        if (isCallEnded) {
          if (textLower.includes("missed") || textLower.includes("no answer") || textLower.includes("declined")) {
            missedCallsCount++;
            totalCallsCount++;
            if (textLower.includes("video")) videoCallsCount++;
            else audioCallsCount++;
          } else {
            let durationSec = 0;
            const durationMatch = msg.content.match(/Call duration:\s*(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:(\d+)s)?/i);
            if (durationMatch) {
              const h = durationMatch[1] ? parseInt(durationMatch[1], 10) : 0;
              const m = durationMatch[2] ? parseInt(durationMatch[2], 10) : 0;
              const s = durationMatch[3] ? parseInt(durationMatch[3], 10) : 0;
              durationSec = h * 3600 + m * 60 + s;
            }
            totalCallsCount++;
            totalCallDurationSec += durationSec;
            senderCallDurations[sender] = (senderCallDurations[sender] || 0) + durationSec;
            if (textLower.includes("video")) videoCallsCount++;
            else audioCallsCount++;
          }
        }
      }
    });

    const avgLength = totalMessages > 0 ? Math.round(totalWordLength / totalMessages) : 0;

    // Sort Top Words
    const topWords = Object.entries(wordFrequencies)
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);

    // Sort Top Emojis
    const topEmojis = Object.entries(emojiFrequencies)
      .map(([emoji, count]) => ({ emoji, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Calculate Late Night index (% of chats between 11 PM and 4 AM)
    let lateNightMsgs = 0;
    for (let h = 23; h < 24; h++) lateNightMsgs += hourly24[h];
    for (let h = 0; h < 5; h++) lateNightMsgs += hourly24[h];
    const lateNightPercentage = totalMessages > 0 ? Math.round((lateNightMsgs / totalMessages) * 100) : 0;

    // Love bonding score formula (Dynamic chemistry analyzer out of 100)
    // Combines text volume, call durations, sweet words spoken, and media shared
    const rawScore = (loveKeywordCount * 4 + (totalCallDurationSec / 120) + (mediaCounts.photos * 1.5) + (mediaCounts.stickers * 0.8)) / (totalMessages / 30 || 1);
    const chemistryScore = Math.min(100, Math.max(75, Math.round(75 + Math.min(25, rawScore))));

    return {
      totalMessages,
      senderCounts,
      mediaCounts,
      hourly24,
      weekdayDistribution,
      avgLength,
      loveKeywordCount,
      topicCounts,
      topWords,
      topEmojis,
      totalCallsCount,
      videoCallsCount,
      audioCallsCount,
      missedCallsCount,
      totalCallDurationSec,
      senderCallDurations,
      sorryCounts,
      gussaCounts,
      lateNightPercentage,
      chemistryScore
    };
  }, [messages]);

  // Derive busiest day and peak hours
  const busiestDay = useMemo(() => {
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    let maxVal = -1;
    let maxIdx = 0;
    stats.weekdayDistribution.forEach((val, idx) => {
      if (val > maxVal) {
        maxVal = val;
        maxIdx = idx;
      }
    });
    return days[maxIdx];
  }, [stats.weekdayDistribution]);

  const busiestHour = useMemo(() => {
    let maxVal = -1;
    let maxHour = 0;
    stats.hourly24.forEach((val, idx) => {
      if (val > maxVal) {
        maxVal = val;
        maxHour = idx;
      }
    });
    const ampm = maxHour >= 12 ? "PM" : "AM";
    const displayHour = maxHour % 12 === 0 ? 12 : maxHour % 12;
    return `${displayHour} ${ampm}`;
  }, [stats.hourly24]);

  // Nice time duration formatting
  const formatDuration = (totalSec: number) => {
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    let res = "";
    if (h > 0) res += `${h}h `;
    if (m > 0 || h > 0) res += `${m}m `;
    res += `${s}s`;
    return res;
  };

  return (
    <div className="absolute inset-0 flex flex-col bg-[var(--panel-bg)] select-none">
      
      {/* Dynamic Header */}
      <header className="p-4 px-5 shrink-0 border-b border-[var(--border-color)] flex items-center justify-between bg-gradient-to-r from-rose-500/5 to-pink-500/5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-500 to-rose-500 flex items-center justify-center text-white shadow-md shadow-rose-500/20">
            <BarChart2 className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-serif font-extrabold text-[var(--text-main)]">
              Love Vault Insights
            </h2>
            <p className="text-[9px] font-semibold text-[var(--text-muted)] uppercase tracking-widest">
              Every Little Detail Analyzer
            </p>
          </div>
        </div>

        {/* Real-time Bonding Badge */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-pink-500/10 border border-pink-500/20 animate-pulse">
          <Heart className="w-3.5 h-3.5 text-pink-500 fill-current" />
          <span className="text-[10px] font-black font-mono text-pink-600">
            {stats.chemistryScore}% Chemistry
          </span>
        </div>
      </header>

      {/* Tab Selectors */}
      <div className="flex items-center gap-1.5 px-4 py-3 bg-[var(--panel-bg)] border-b border-[var(--border-color)] overflow-x-auto scrollbar-none shrink-0">
        {[
          { id: "overview", label: "Overview", icon: Heart, color: "text-rose-500" },
          { id: "calls", label: "Calls & Talk", icon: Phone, color: "text-indigo-500" },
          { id: "patterns", label: "Time Patterns", icon: Clock, color: "text-amber-500" },
          { id: "chemistry", label: "Our Chemistry", icon: Sparkles, color: "text-purple-500" }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={`flex items-center gap-1.5 py-2 px-3 rounded-xl text-[11px] font-bold transition-all shrink-0 cursor-pointer ${
                isActive
                  ? "bg-gradient-to-r from-pink-500 to-rose-500 text-white shadow-md shadow-pink-500/15 scale-[1.02]"
                  : "bg-black/5 hover:bg-black/10 text-[var(--text-main)] border border-[var(--border-color)] neumorph-btn"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? "text-white" : tab.color}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Stats Scrollable Container */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6 pb-24 scrollbar-thin">
        
        {/* ==================== TAB 1: OVERVIEW ==================== */}
        {activeTab === "overview" && (
          <div className="space-y-6 animate-scale">
            
            {/* VIP High level overview cards */}
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-pink-500/5 to-rose-500/5 border border-pink-500/10 neumorph-card flex flex-col items-center justify-center text-center relative overflow-hidden group">
                <div className="absolute -top-6 -right-6 w-14 h-14 bg-pink-500/10 rounded-full blur-md group-hover:scale-150 transition-all duration-700" />
                <MessageSquare className="w-5 h-5 text-pink-500 mb-2" />
                <span className="text-2xl font-serif font-extrabold text-[var(--text-main)] font-mono">
                  {stats.totalMessages.toLocaleString()}
                </span>
                <span className="text-[10px] uppercase tracking-wider font-extrabold text-[var(--text-muted)] mt-1">
                  Total Messages
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-gradient-to-br from-red-500/5 to-pink-500/5 border border-red-500/10 neumorph-card flex flex-col items-center justify-center text-center relative overflow-hidden group">
                <div className="absolute -top-6 -right-6 w-14 h-14 bg-red-500/10 rounded-full blur-md group-hover:scale-150 transition-all duration-700" />
                <Heart className="w-5 h-5 text-rose-500 mb-2 animate-bounce" />
                <span className="text-2xl font-serif font-extrabold text-[var(--text-main)] font-mono">
                  {stats.loveKeywordCount.toLocaleString()}
                </span>
                <span className="text-[10px] uppercase tracking-wider font-extrabold text-[var(--text-muted)] mt-1">
                  Love Words
                </span>
              </div>
            </div>

            {/* Custom Circular SVG Message Share Ring (Beautiful visual element!) */}
            <div className="p-5 rounded-2xl neumorph-card space-y-4">
              <h3 className="text-xs uppercase tracking-wider font-extrabold text-[var(--text-muted)] flex items-center gap-1.5 border-b border-[var(--border-color)] pb-2">
                <Smile className="w-4 h-4 text-pink-500" />
                Who Talks More? (Message Share)
              </h3>

              <div className="flex flex-col sm:flex-row items-center gap-6 justify-center py-2">
                {/* SVG Semi-Donut / Full Donut Chart */}
                <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      className="stroke-black/5"
                      strokeWidth="10"
                      fill="transparent"
                    />
                    {/* Map participants */}
                    {Object.entries(stats.senderCounts).map(([sender, count], index) => {
                      const percentage = stats.totalMessages > 0 ? ((count as number) / stats.totalMessages) * 100 : 0;
                      // Calculate stroke dashes
                      const radius = 40;
                      const circumference = 2 * Math.PI * radius;
                      const strokeDasharray = `${(percentage / 100) * circumference} ${circumference}`;
                      
                      // Calculate stroke offsets
                      let offset = 0;
                      const prevSenders = Object.entries(stats.senderCounts).slice(0, index);
                      prevSenders.forEach(([_, prevCount]) => {
                        offset += ((prevCount as number) / stats.totalMessages) * circumference;
                      });

                      const strokeColor = index === 0 ? "rgb(236, 72, 153)" : "rgb(99, 102, 241)"; // Pink vs Indigo

                      return (
                        <circle
                          key={sender}
                          cx="50"
                          cy="50"
                          r="40"
                          stroke={strokeColor}
                          strokeWidth="10"
                          strokeDasharray={strokeDasharray}
                          strokeDashoffset={-offset}
                          strokeLinecap="round"
                          fill="transparent"
                        />
                      );
                    })}
                  </svg>
                  <div className="absolute text-center">
                    <span className="text-[10px] font-extrabold text-[var(--text-muted)] uppercase tracking-wide">Bonding</span>
                    <p className="text-sm font-black text-[var(--text-main)]">Ratio</p>
                  </div>
                </div>

                {/* Senders Legend and statistics progress rows */}
                <div className="flex-1 w-full space-y-4">
                  {Object.entries(stats.senderCounts).map(([sender, count], idx) => {
                    const percentage = stats.totalMessages > 0 ? Math.round(((count as number) / stats.totalMessages) * 100) : 0;
                    const isPink = idx === 0;
                    return (
                      <div key={sender} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold text-[var(--text-main)]">
                          <span className="flex items-center gap-2">
                            <span className={`w-2.5 h-2.5 rounded-full ${isPink ? "bg-pink-500" : "bg-indigo-500"}`} />
                            {sender === currentUser ? `${sender} (You)` : sender}
                          </span>
                          <span className="font-mono text-[var(--text-muted)]">
                            {(count as number).toLocaleString()} chats ({percentage}%)
                          </span>
                        </div>
                        <div className="h-2 w-full bg-black/5 rounded-full overflow-hidden neumorph-inset">
                          <div
                            style={{ width: `${percentage}%` }}
                            className={`h-full rounded-full transition-all duration-1000 ${isPink ? "bg-gradient-to-r from-pink-400 to-rose-500" : "bg-gradient-to-r from-indigo-400 to-purple-500"}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Top Topics Discussed Category Tracker */}
            <div className="p-5 rounded-2xl neumorph-card space-y-4">
              <h3 className="text-xs uppercase tracking-wider font-extrabold text-[var(--text-muted)] flex items-center gap-1.5 border-b border-[var(--border-color)] pb-2 select-none">
                <Tag className="w-4 h-4 text-pink-500 animate-pulse" />
                Our Conversation Focus Areas
              </h3>
              <div className="space-y-4">
                {Object.entries(stats.topicCounts)
                  .sort((a, b) => (b[1] as number) - (a[1] as number)) // Sort descending
                  .map(([topic, count], idx) => {
                    const totalTopicSum = (Object.values(stats.topicCounts).reduce((a: number, b: any) => a + (b as number), 0) || 1) as number;
                    const percentage = Math.round(((count as number) / totalTopicSum) * 100);
                    
                    // Beautiful custom gradients for each bar to look extremely premium!
                    const barGradients = [
                      "from-rose-400 to-pink-500",
                      "from-amber-400 to-orange-500",
                      "from-purple-400 to-pink-500",
                      "from-teal-400 to-cyan-500",
                      "from-indigo-400 to-purple-600"
                    ];
                    const selectedGradient = barGradients[idx % barGradients.length];

                    return (
                      <div key={topic} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold text-[var(--text-main)]">
                          <span className="flex items-center gap-1.5 font-medium">{topic}</span>
                          <span className="font-mono text-[var(--text-muted)]">{(count as number)} hits ({percentage}%)</span>
                        </div>
                        <div className="h-3 w-full bg-black/5 rounded-full overflow-hidden neumorph-inset flex">
                          <div
                            style={{ width: `${percentage}%` }}
                            className={`h-full bg-gradient-to-r ${selectedGradient} rounded-full transition-all duration-1000`}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Interactive Love Dictionary Sparkles Card */}
            <div className="p-5 rounded-2xl neumorph-card bg-gradient-to-br from-pink-500/5 via-transparent to-purple-500/5 border border-pink-500/5 space-y-4">
              <h3 className="text-xs uppercase tracking-wider font-extrabold text-[var(--text-muted)] flex items-center gap-1.5 border-b border-[var(--border-color)] pb-2">
                <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
                Sweetest Word Frequency Analyzer
              </h3>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                We scanned our memory catalog and identified the most recurrent words that describe our sweet relationship vocabulary:
              </p>

              <div className="flex flex-wrap gap-2 pt-2">
                {stats.topWords.slice(0, 12).map(({ word, count }, index) => {
                  const sizes = ["text-xs", "text-[11px]", "text-[10px]"];
                  const selectedSize = index < 3 ? sizes[0] : index < 7 ? sizes[1] : sizes[2];
                  
                  // Romantic badge designs
                  const gradients = [
                    "from-rose-500/10 to-pink-500/10 border-rose-500/20 text-rose-600",
                    "from-purple-500/10 to-pink-500/10 border-pink-500/20 text-pink-600",
                    "from-amber-500/10 to-orange-500/10 border-amber-500/20 text-amber-600",
                    "from-indigo-500/10 to-purple-500/10 border-indigo-500/20 text-indigo-600"
                  ];
                  const selectedGradient = gradients[index % gradients.length];

                  return (
                    <div
                      key={word}
                      className={`flex items-center gap-1.5 py-1 px-2.5 rounded-full border bg-gradient-to-r ${selectedGradient} font-bold transition-all hover:scale-105 active:scale-95`}
                    >
                      <span className={selectedSize}>{word}</span>
                      <span className="text-[9px] font-extrabold bg-white/50 px-1.5 py-0.5 rounded-full font-mono shadow-xs">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: CALLS & TALKTIME ==================== */}
        {activeTab === "calls" && (
          <div className="space-y-6 animate-scale">
            
            {/* Call analytics summary banner */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/10 neumorph-card space-y-4">
              <div className="flex items-center gap-2">
                <Video className="w-5 h-5 text-indigo-500 animate-pulse" />
                <h3 className="font-serif font-extrabold text-sm text-[var(--text-main)]">
                  Our Audio & Video Talktime Stats
                </h3>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                A granular extraction of our calling history showing how many times we picked up our devices, how long we heard each other's voices, and missed calls count:
              </p>

              <div className="grid grid-cols-3 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-black/5 flex flex-col items-center justify-center text-center">
                  <span className="text-[9px] uppercase tracking-wider font-extrabold text-[var(--text-muted)]">All Calls</span>
                  <span className="text-lg font-serif font-black text-[var(--text-main)] mt-1 font-mono">
                    {stats.totalCallsCount}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-black/5 flex flex-col items-center justify-center text-center">
                  <span className="text-[9px] uppercase tracking-wider font-extrabold text-[var(--text-muted)]">Talktime</span>
                  <span className="text-[11px] font-black text-indigo-500 mt-2.5 font-mono">
                    {stats.totalCallDurationSec > 0 ? formatDuration(stats.totalCallDurationSec) : "0s"}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-black/5 flex flex-col items-center justify-center text-center">
                  <span className="text-[9px] uppercase tracking-wider font-extrabold text-[var(--text-muted)]">Missed</span>
                  <span className="text-lg font-serif font-black text-red-500 mt-1 font-mono">
                    {stats.missedCallsCount}
                  </span>
                </div>
              </div>
            </div>

            {/* Video vs Audio Calls comparison row with dual progress bars */}
            {stats.totalCallsCount > 0 && (
              <div className="p-5 rounded-2xl neumorph-card space-y-4">
                <h3 className="text-xs uppercase tracking-wider font-extrabold text-[var(--text-muted)] flex items-center gap-1.5 border-b border-[var(--border-color)] pb-2 select-none">
                  <Phone className="w-4 h-4 text-indigo-500" />
                  Call Format Preference
                </h3>

                <div className="space-y-4 pt-1">
                  {/* Progress comparisons */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold text-[var(--text-main)]">
                      <span className="flex items-center gap-2">
                        <Video className="w-3.5 h-3.5 text-pink-500" />
                        Video Chat Sessions
                      </span>
                      <span className="font-mono text-[var(--text-muted)]">
                        {stats.videoCallsCount} calls ({Math.round((stats.videoCallsCount / stats.totalCallsCount) * 100)}%)
                      </span>
                    </div>
                    <div className="h-3 w-full bg-black/5 rounded-full overflow-hidden neumorph-inset">
                      <div
                        style={{ width: `${Math.round((stats.videoCallsCount / stats.totalCallsCount) * 100)}%` }}
                        className="h-full bg-gradient-to-r from-pink-400 to-rose-500 rounded-full transition-all duration-1000"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-semibold text-[var(--text-main)]">
                      <span className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-indigo-500" />
                        Voice Audio Calls
                      </span>
                      <span className="font-mono text-[var(--text-muted)]">
                        {stats.audioCallsCount} calls ({Math.round((stats.audioCallsCount / stats.totalCallsCount) * 100)}%)
                      </span>
                    </div>
                    <div className="h-3 w-full bg-black/5 rounded-full overflow-hidden neumorph-inset">
                      <div
                        style={{ width: `${Math.round((stats.audioCallsCount / stats.totalCallsCount) * 100)}%` }}
                        className="h-full bg-gradient-to-r from-indigo-400 to-purple-500 rounded-full transition-all duration-1000"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Who listens/initiates more? Call duration leaderboards */}
            <div className="p-5 rounded-2xl neumorph-card space-y-4">
              <h3 className="text-xs uppercase tracking-wider font-extrabold text-[var(--text-muted)] flex items-center gap-1.5 border-b border-[var(--border-color)] pb-2 select-none">
                <Award className="w-4 h-4 text-purple-500" />
                Call Share Breakdown
              </h3>
              
              {Object.keys(stats.senderCallDurations).length === 0 ? (
                <p className="text-center text-xs text-[var(--text-muted)] py-4">No calling session names identified in chat logs yet.</p>
              ) : (
                <div className="space-y-4 pt-1">
                  {Object.entries(stats.senderCallDurations).map(([sender, durationSec]) => {
                    const totalDuration = stats.totalCallDurationSec || 1;
                    const percentage = Math.round(((durationSec as number) / totalDuration) * 100);
                    return (
                      <div key={sender} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold text-[var(--text-main)]">
                          <span>{sender === currentUser ? `${sender} (You)` : sender}</span>
                          <span className="font-mono text-[var(--text-muted)]">
                            {formatDuration(durationSec as number)} ({percentage}%)
                          </span>
                        </div>
                        <div className="h-3.5 w-full bg-black/5 rounded-full overflow-hidden neumorph-inset flex">
                          <div
                            style={{ width: `${percentage}%` }}
                            className="h-full bg-gradient-to-r from-purple-500 to-indigo-600 rounded-full transition-all duration-1000"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: TIME PATTERNS ==================== */}
        {activeTab === "patterns" && (
          <div className="space-y-6 animate-scale">
            
            {/* Time pattern insights banner */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-amber-500/10 neumorph-card space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-500 animate-spin animate-duration-3000" />
                <h3 className="font-serif font-extrabold text-sm text-[var(--text-main)]">
                  Our Chatting Rhythms & Peaks
                </h3>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                Analyzing our chats across exact 24-hour schedules and day-of-week intervals.
              </p>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-2.5 bg-black/5 rounded-xl text-center">
                  <p className="text-[8px] uppercase tracking-wider font-extrabold text-[var(--text-muted)]">Peak Hour</p>
                  <p className="text-xs font-bold text-[var(--text-main)] mt-1 font-mono">{busiestHour}</p>
                </div>
                <div className="p-2.5 bg-black/5 rounded-xl text-center">
                  <p className="text-[8px] uppercase tracking-wider font-extrabold text-[var(--text-muted)]">Busiest Day</p>
                  <p className="text-xs font-bold text-[var(--text-main)] mt-1">{busiestDay}</p>
                </div>
              </div>
            </div>

            {/* Premium 24 Hour Interactive Mini Bar Graph */}
            <div className="p-5 rounded-2xl neumorph-card space-y-4">
              <h3 className="text-xs uppercase tracking-wider font-extrabold text-[var(--text-muted)] flex items-center gap-1.5 border-b border-[var(--border-color)] pb-2 select-none">
                <Clock className="w-4 h-4 text-amber-500" />
                24-Hour Active Distribution
              </h3>
              <p className="text-[10px] text-[var(--text-muted)] leading-relaxed">
                Hover over the bars to see message volumes. Late nights are often filled with deep, sweet talks:
              </p>

              {/* 24-column graph */}
              <div className="flex items-end justify-between h-28 pt-4 gap-[2px] sm:gap-1">
                {stats.hourly24.map((val, hour) => {
                  const maxVal = Math.max(...stats.hourly24) || 1;
                  const heightPct = Math.round((val / maxVal) * 100);
                  const isLateNight = hour >= 22 || hour <= 4;
                  const isHovered = hoveredHour === hour;

                  return (
                    <div
                      key={hour}
                      onMouseEnter={() => setHoveredHour(hour)}
                      onMouseLeave={() => setHoveredHour(null)}
                      className="flex-1 flex flex-col items-center cursor-pointer relative group h-full justify-end"
                    >
                      {/* Tooltip on hover */}
                      {(isHovered || (hour % 6 === 0 && !hoveredHour)) && (
                        <span className="absolute -top-6 text-[8px] font-black text-white bg-black/80 px-1 py-0.5 rounded font-mono pointer-events-none z-10 shrink-0 select-none scale-90 sm:scale-100">
                          {val}
                        </span>
                      )}

                      <div className="w-full bg-black/5 rounded-t-sm h-full flex items-end neumorph-inset">
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full rounded-t-sm transition-all duration-500 ${
                            isLateNight
                              ? "bg-gradient-to-t from-pink-500 to-rose-400 group-hover:from-rose-400 group-hover:to-pink-500"
                              : "bg-gradient-to-t from-amber-400 to-yellow-300 group-hover:from-yellow-300 group-hover:to-amber-400"
                          }`}
                        />
                      </div>
                      <span className="text-[7px] text-[var(--text-muted)] font-mono font-bold mt-1.5 scale-75 select-none shrink-0">
                        {hour}h
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between items-center text-[9px] font-bold text-[var(--text-muted)] pt-1">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-amber-400" /> Day Chatting</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-pink-500" /> Late Night Talks</span>
              </div>
            </div>

            {/* Weekday Distribution Bar Graph */}
            <div className="p-5 rounded-2xl neumorph-card space-y-4">
              <h3 className="text-xs uppercase tracking-wider font-extrabold text-[var(--text-muted)] flex items-center gap-1.5 border-b border-[var(--border-color)] pb-2 select-none">
                <Calendar className="w-4 h-4 text-amber-500" />
                Weekly Chat Trends
              </h3>
              <div className="flex items-end justify-between h-28 pt-4">
                {stats.weekdayDistribution.map((val, idx) => {
                  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
                  const maxVal = Math.max(...stats.weekdayDistribution) || 1;
                  const heightPct = Math.round((val / maxVal) * 100);

                  return (
                    <div key={idx} className="flex flex-col items-center gap-2 flex-1 group cursor-pointer">
                      <span className="text-[9px] text-[var(--text-muted)] font-mono font-bold group-hover:text-[var(--accent-color)] transition-colors">
                        {val}
                      </span>
                      <div className="w-4 sm:w-5 bg-black/5 rounded-full h-16 flex items-end neumorph-inset">
                        <div
                          style={{ height: `${heightPct}%` }}
                          className="w-full bg-gradient-to-t from-amber-400 to-orange-400 rounded-full transition-all duration-1000 group-hover:from-pink-500 group-hover:to-rose-400"
                        />
                      </div>
                      <span className="text-xs font-bold text-[var(--text-main)] select-none">{days[idx]}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: CHEMISTRY & SECRET DETAILS ==================== */}
        {activeTab === "chemistry" && (
          <div className="space-y-6 animate-scale">
            
            {/* Bonding card analysis */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-pink-500/10 via-purple-500/5 to-rose-500/10 border border-pink-500/15 neumorph-card space-y-4 text-center">
              <div className="flex justify-center">
                <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-pink-500 to-rose-500 flex items-center justify-center shadow-lg shadow-pink-500/20 animate-pulse">
                  <Heart className="w-8 h-8 text-white fill-current" />
                </div>
              </div>
              <div className="space-y-1">
                <h3 className="font-serif text-lg font-black text-[var(--text-main)] flex items-center justify-center gap-1">
                  Amna & Shahan Chemistry Analyzer
                </h3>
                <p className="text-[10px] uppercase tracking-widest font-black text-rose-500">
                  Relationship Core Bonding: {stats.chemistryScore}%
                </p>
              </div>
              
              <div className="h-3 w-full bg-black/10 rounded-full overflow-hidden neumorph-inset p-[2px]">
                <div
                  style={{ width: `${stats.chemistryScore}%` }}
                  className="h-full bg-gradient-to-r from-yellow-400 via-pink-500 to-purple-600 rounded-full animate-pulse transition-all duration-1000"
                />
              </div>

              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed italic">
                &ldquo;A VIP relationship index generated based on love keywords spoken ({stats.loveKeywordCount}), call history ({stats.totalCallsCount}), photo count ({stats.mediaCounts.photos}), and sweet emojis shared.&rdquo;
              </p>
            </div>

            {/* Cute fights: Sorry vs Gussa war tracker */}
            <div className="p-5 rounded-2xl neumorph-card space-y-4">
              <h3 className="text-xs uppercase tracking-wider font-extrabold text-[var(--text-muted)] flex items-center gap-1.5 border-b border-[var(--border-color)] pb-2 select-none">
                <Coffee className="w-4 h-4 text-rose-500" />
                Our Cute Sorry vs Gussa War
              </h3>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                Who apologizes more with a sweet &ldquo;Sorry&rdquo; or gets &ldquo;Naraz&rdquo; (Gussa) more often? Let's trace word patterns:
              </p>

              <div className="space-y-4 pt-1">
                {/* Sorry progress bar comparisons */}
                <div className="space-y-2">
                  <span className="text-[10px] font-black uppercase text-[var(--text-muted)] tracking-wider">Who says &ldquo;Sorry&rdquo; / &ldquo;Maaf&rdquo; more?</span>
                  <div className="flex flex-col gap-2">
                    {Object.entries(stats.senderCounts).map(([sender]) => {
                      const sorryCount = (stats.sorryCounts[sender] as number) || 0;
                      const maxSorry = Math.max(...(Object.values(stats.sorryCounts) as number[])) || 1;
                      const widthPct = Math.round((sorryCount / maxSorry) * 100);

                      return (
                        <div key={sender} className="flex items-center justify-between gap-3 text-xs">
                          <span className="w-24 truncate font-semibold text-[var(--text-main)]">{sender === currentUser ? "You" : sender}</span>
                          <div className="flex-1 h-2.5 bg-black/5 rounded-full overflow-hidden neumorph-inset">
                            <div
                              style={{ width: `${widthPct}%` }}
                              className="h-full bg-gradient-to-r from-teal-400 to-emerald-500 rounded-full transition-all"
                            />
                          </div>
                          <span className="font-bold text-[var(--text-muted)] shrink-0 font-mono w-10 text-right">{sorryCount}x</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Gussa progress bar comparisons */}
                <div className="space-y-2 pt-2">
                  <span className="text-[10px] font-black uppercase text-[var(--text-muted)] tracking-wider">Who gets &ldquo;Naraz&rdquo; / &ldquo;Gussa&rdquo; more?</span>
                  <div className="flex flex-col gap-2">
                    {Object.entries(stats.senderCounts).map(([sender]) => {
                      const gussaCount = (stats.gussaCounts[sender] as number) || 0;
                      const maxGussa = Math.max(...(Object.values(stats.gussaCounts) as number[])) || 1;
                      const widthPct = Math.round((gussaCount / maxGussa) * 100);

                      return (
                        <div key={sender} className="flex items-center justify-between gap-3 text-xs">
                          <span className="w-24 truncate font-semibold text-[var(--text-main)]">{sender === currentUser ? "You" : sender}</span>
                          <div className="flex-1 h-2.5 bg-black/5 rounded-full overflow-hidden neumorph-inset">
                            <div
                              style={{ width: `${widthPct}%` }}
                              className="h-full bg-gradient-to-r from-orange-400 to-rose-500 rounded-full transition-all"
                            />
                          </div>
                          <span className="font-bold text-[var(--text-muted)] shrink-0 font-mono w-10 text-right">{gussaCount}x</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Emojis frequency list */}
            <div className="p-5 rounded-2xl neumorph-card space-y-4">
              <h3 className="text-xs uppercase tracking-wider font-extrabold text-[var(--text-muted)] flex items-center gap-1.5 border-b border-[var(--border-color)] pb-2 select-none">
                <Smile className="w-4 h-4 text-pink-500" />
                Our Favorite Emojis Share
              </h3>
              
              {stats.topEmojis.length === 0 ? (
                <p className="text-center text-xs text-[var(--text-muted)] py-2">No emojis found in your chat histories.</p>
              ) : (
                <div className="grid grid-cols-2 gap-x-6 gap-y-3 pt-1">
                  {stats.topEmojis.map(({ emoji, count }) => {
                    const maxVal = stats.topEmojis[0]?.count || 1;
                    const percentage = Math.round((count / maxVal) * 100);

                    return (
                      <div key={emoji} className="flex items-center gap-2">
                        <span className="text-xl shrink-0 select-none">{emoji}</span>
                        <div className="flex-1 space-y-1">
                          <div className="h-2 w-full bg-black/5 rounded-full overflow-hidden neumorph-inset">
                            <div
                              style={{ width: `${percentage}%` }}
                              className="h-full bg-gradient-to-r from-pink-400 to-purple-500 rounded-full transition-all duration-1000"
                            />
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-[var(--text-main)] font-mono">{count}x</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Shared attachments checklist summary */}
            <div className="p-5 rounded-2xl neumorph-card space-y-4">
              <h3 className="text-xs uppercase tracking-wider font-extrabold text-[var(--text-muted)] flex items-center gap-1.5 border-b border-[var(--border-color)] pb-2 select-none">
                <Image className="w-4 h-4 text-purple-500 animate-pulse" />
                Shared Memories Assets Inventory
              </h3>
              <div className="grid grid-cols-2 gap-3 pt-1">
                {[
                  { label: "Photos", count: stats.mediaCounts.photos, icon: Image, color: "text-blue-500" },
                  { label: "Videos", count: stats.mediaCounts.videos, icon: Video, color: "text-rose-500" },
                  { label: "Voice Messages", count: stats.mediaCounts.audios, icon: MessageCircle, color: "text-teal-500" },
                  { label: "Stickers Shared", count: stats.mediaCounts.stickers, icon: Smile, color: "text-amber-500" }
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="p-3 rounded-xl bg-black/5 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <Icon className={`w-4 h-4 ${item.color}`} />
                        <span className="text-[var(--text-muted)] font-semibold">{item.label}</span>
                      </div>
                      <span className="font-bold text-[var(--text-main)] font-mono">{item.count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
