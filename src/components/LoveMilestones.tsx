import React, { useState } from "react";
import { Award, Heart, Sparkles, RefreshCw, Star, Calendar, CalendarRange, Info, Smile } from "lucide-react";
import TiltCard from "./TiltCard";

interface Milestone {
  title: string;
  date: string;
  description: string;
  emoji: string;
  badge: string;
}

const SWEET_PROMPTS = [
  "Do you remember the very first conversation we had? What was your first impression of me? ♥",
  "If we could teleport to any place in the world right now together, where would we go? ✈",
  "What is your absolute favorite memory of us from these beautiful chat logs? 📸",
  "What is one sweet little thing I do that always makes you smile, no matter what? 😊",
  "How much do you love me today? (Rate from 1 to infinity!) Infinity is the correct answer! 😉",
  "Let's make a promise today: no matter what, we will always solve our sweet little arguments before sleeping. Deal? 🤝",
  "What is the sweetest song that always reminds you of me? 🎵",
];

const MILESTONES: Milestone[] = [
  {
    title: "Our First Hello",
    date: "A Magical Day",
    description: "The historic beginning of our beautiful story where our paths crossed and lives changed forever.",
    emoji: "👋",
    badge: "Genesis Milestone",
  },
  {
    title: "First Late Night Chat",
    date: "Endless Hours",
    description: "When we stayed up until sunrise talking about everything, realizing our deep heart connection.",
    emoji: "🌙",
    badge: "Midnight Owls",
  },
  {
    title: "Our First Sorry",
    date: "Sweet Reconciliation",
    description: "Our cute little argument solved with immense love, proving that our bond is unbreakable.",
    emoji: "🥺",
    badge: "Pure Maturity",
  },
  {
    title: "The Golden Era",
    date: "Endless Memories",
    description: "Hundreds of beautiful photos, video calls, and voice messages stored securely in our love vault.",
    emoji: "✨",
    badge: "Vault Unlocked",
  },
];

export default function LoveMilestones() {
  const [promptIndex, setPromptIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [clickedTotal, setClickedTotal] = useState(0);

  const handleNextPrompt = (e: React.MouseEvent) => {
    e.stopPropagation(); // prevent flipping card
    setIsFlipped(false);
    setTimeout(() => {
      setPromptIndex((prev) => (prev + 1) % SWEET_PROMPTS.length);
      setClickedTotal((c) => c + 1);
    }, 250);
  };

  const handleFlip = () => {
    setIsFlipped(!isFlipped);
  };

  // Relationship bond score dynamically calculated
  const loveLevel = Math.min(100, 95 + (clickedTotal % 6));

  return (
    <div className="w-full px-4 py-2 space-y-4 relative z-30 select-none">
      {/* SECTION 1: Interactive 3D FLIP CARD (Sweet Prompts & Fortunes) */}
      <div className="space-y-1.5 text-left">
        <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1">
          🔮 3D Love Fortune & Topic Generator
        </label>
        <p className="text-[10px] text-[var(--text-muted)] opacity-75">
          Tap the card to flip in 3D & read today's sweet question for each other!
        </p>
      </div>

      <div
        className="w-full h-44 cursor-pointer relative"
        onClick={handleFlip}
        style={{ perspective: "1000px" }}
      >
        <div
          className="w-full h-full relative transition-transform duration-700 transform-gpu"
          style={{
            transformStyle: "preserve-3d",
            transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
          }}
        >
          {/* FRONT SIDE (3D Neumorph Cover) */}
          <div
            className="absolute inset-0 w-full h-full rounded-[24px] border border-rose-300/40 p-5 bg-gradient-to-tr from-rose-500 via-pink-500 to-rose-600 text-white flex flex-col justify-between shadow-lg"
            style={{ backfaceVisibility: "hidden" }}
          >
            {/* Soft decorative ring inside */}
            <div className="absolute -right-4 -bottom-4 w-28 h-28 rounded-full border border-white/10" />

            <div className="flex justify-between items-start">
              <div className="bg-white/15 px-3 py-1 rounded-full text-[9px] font-bold tracking-widest uppercase flex items-center gap-1 backdrop-blur-xs">
                <Sparkles className="w-3 h-3 text-yellow-300 animate-spin" style={{ animationDuration: "3s" }} />
                Daily Sweet Sparkle
              </div>
              <Heart className="w-5 h-5 fill-white animate-pulse" />
            </div>

            <div className="space-y-1 text-center py-2">
              <h3 className="font-serif font-black text-base text-white/95">
                ♥ Tap to Flip & Read ♥
              </h3>
              <p className="text-[10px] text-pink-100 font-medium">
                Reveals a sweet discussion topic or custom reminder
              </p>
            </div>

            <div className="flex justify-between items-center text-[9px] text-white/80 font-bold">
              <span>Touch Screen Interactive</span>
              <span className="flex items-center gap-1">
                Tap Card <RefreshCw className="w-3 h-3 animate-spin" style={{ animationDuration: "6s" }} />
              </span>
            </div>
          </div>

          {/* BACK SIDE (Revealed Content) */}
          <div
            className="absolute inset-0 w-full h-full rounded-[24px] border border-[var(--border-color)] p-5 bg-[var(--panel-bg)]/95 backdrop-blur-2xl text-[var(--text-main)] flex flex-col justify-between shadow-xl"
            style={{
              backfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
            }}
          >
            <div className="flex justify-between items-center">
              <span className="text-[9px] font-bold text-rose-500 uppercase tracking-widest">
                Our Sweet Prompt
              </span>
              <button
                onClick={handleNextPrompt}
                className="py-1 px-2 rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white transition-all text-[9px] font-bold flex items-center gap-1 cursor-pointer"
                title="Get Another Prompt"
              >
                <RefreshCw className="w-2.5 h-2.5" /> Next Spark
              </button>
            </div>

            <div className="py-2 text-center flex items-center justify-center min-h-[50px]">
              <p className="text-xs font-serif font-extrabold text-[var(--text-main)] leading-relaxed italic px-2">
                "{SWEET_PROMPTS[promptIndex]}"
              </p>
            </div>

            <div className="flex justify-between items-center text-[9px] text-[var(--text-muted)] font-bold border-t border-[var(--border-color)]/50 pt-2">
              <span>Bond Level: {loveLevel}% ♥</span>
              <span>Ask each other now!</span>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: Interactive 3D MILSETONE PROGRESS BLOCKS */}
      <div className="space-y-1 text-left mt-3">
        <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider flex items-center gap-1">
          🏆 Our Precious Milestones & Timeline
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {MILESTONES.slice(0, 2).map((ms, idx) => (
          <TiltCard
            key={idx}
            maxTilt={10}
            className="p-3 rounded-2xl border border-[var(--border-color)] bg-[var(--panel-bg)] shadow-sm hover:shadow-md transition-all flex flex-col justify-between text-left h-28"
          >
            <div className="flex justify-between items-start">
              <div className="w-7 h-7 rounded-lg bg-pink-500/10 flex items-center justify-center text-sm">
                {ms.emoji}
              </div>
              <span className="text-[8px] font-extrabold text-pink-500 bg-pink-500/10 px-1.5 py-0.5 rounded-full">
                {ms.badge}
              </span>
            </div>
            <div className="mt-2">
              <h4 className="text-[11px] font-black text-[var(--text-main)] truncate">
                {ms.title}
              </h4>
              <p className="text-[9px] text-[var(--text-muted)] line-clamp-2 leading-tight mt-0.5">
                {ms.description}
              </p>
            </div>
          </TiltCard>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {MILESTONES.slice(2, 4).map((ms, idx) => (
          <TiltCard
            key={idx}
            maxTilt={10}
            className="p-3 rounded-2xl border border-[var(--border-color)] bg-[var(--panel-bg)] shadow-sm hover:shadow-md transition-all flex flex-col justify-between text-left h-28"
          >
            <div className="flex justify-between items-start">
              <div className="w-7 h-7 rounded-lg bg-pink-500/10 flex items-center justify-center text-sm">
                {ms.emoji}
              </div>
              <span className="text-[8px] font-extrabold text-pink-500 bg-pink-500/10 px-1.5 py-0.5 rounded-full">
                {ms.badge}
              </span>
            </div>
            <div className="mt-2">
              <h4 className="text-[11px] font-black text-[var(--text-main)] truncate">
                {ms.title}
              </h4>
              <p className="text-[9px] text-[var(--text-muted)] line-clamp-2 leading-tight mt-0.5">
                {ms.description}
              </p>
            </div>
          </TiltCard>
        ))}
      </div>
    </div>
  );
}
