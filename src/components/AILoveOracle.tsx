import React, { useState } from "react";
import { 
  X, Sparkles, Heart, Trophy, BookOpen, Star, Zap, Info, ShieldAlert, CheckCircle2, Flame, MapPin, Scale, MessageSquare, Compass, Eye, Users
} from "lucide-react";
import TiltCard from "./TiltCard";

interface AILoveOracleProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AILoveOracle({ isOpen, onClose }: AILoveOracleProps) {
  const [activeTab, setActiveTab] = useState<"legacy" | "plan" | "shariah" | "whispers">("legacy");

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-xl flex items-center justify-center z-50 p-3 sm:p-4 select-none animate-fadeIn">
      <div className="w-full max-w-2xl h-[90vh] md:h-[82vh] rounded-[32px] border border-pink-500/30 bg-zinc-950 text-zinc-100 flex flex-col overflow-hidden shadow-[0_0_50px_rgba(244,63,94,0.15)] relative animate-scaleUp">
        
        {/* Glowing Ambient Backgrounds representing meeting of souls */}
        <div className="absolute top-0 left-1/4 w-72 h-72 rounded-full bg-rose-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-72 h-72 rounded-full bg-violet-500/10 blur-3xl pointer-events-none" />

        {/* Modal Header */}
        <header className="px-5 py-4 border-b border-zinc-900 flex items-center justify-between relative z-10 bg-zinc-950/80 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-pink-500 to-rose-600 flex items-center justify-center shadow-lg shadow-pink-500/20">
              <Sparkles className="w-4 h-4 text-white animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm font-serif font-black tracking-tight flex items-center gap-1">
                Humari Sweet Kahani <span className="text-xs text-rose-500 font-sans font-bold">AI Report</span>
              </h2>
              <p className="text-[10px] text-zinc-500">Shahan & Amna Ki Sacchi Mohabbat</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-zinc-900 text-zinc-400 hover:text-white transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Tab Navigation Menu */}
        <div className="px-4 py-2 border-b border-zinc-900/50 bg-zinc-950/50 flex gap-1 overflow-x-auto scrollbar-none relative z-10">
          <button
            onClick={() => setActiveTab("legacy")}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-black tracking-wider uppercase transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === "legacy" 
                ? "bg-rose-500 text-white shadow-md shadow-rose-500/20" 
                : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
            }`}
          >
            <Trophy className="w-3.5 h-3.5" /> Kahani & Stats
          </button>
          <button
            onClick={() => setActiveTab("plan")}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-black tracking-wider uppercase transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === "plan" 
                ? "bg-rose-500 text-white shadow-md shadow-rose-500/20" 
                : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
            }`}
          >
            <Compass className="w-3.5 h-3.5" /> Humara 6-Step Plan
          </button>
          <button
            onClick={() => setActiveTab("shariah")}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-black tracking-wider uppercase transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === "shariah" 
                ? "bg-rose-500 text-white shadow-md shadow-rose-500/20" 
                : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
            }`}
          >
            <Scale className="w-3.5 h-3.5" /> Sawal Jawab
          </button>
          <button
            onClick={() => setActiveTab("whispers")}
            className={`px-3 py-1.5 rounded-lg text-[10px] font-black tracking-wider uppercase transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
              activeTab === "whispers" 
                ? "bg-rose-500 text-white shadow-md shadow-rose-500/20" 
                : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" /> Dil Ki Baatein
          </button>
        </div>

        {/* Content Body (Scrollable) */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 relative z-10 scrollbar-thin scrollbar-thumb-zinc-900">
          
          {/* TAB 1: LEGACY & CHAT ANALYSIS REPORT */}
          {activeTab === "legacy" && (
            <div className="space-y-4 animate-fadeIn">
              
              {/* Couple Characteristics (Who is Shahan & Amna?) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TiltCard maxTilt={6} scale={1.01} className="p-4 rounded-2xl border border-zinc-900 bg-zinc-950/60 backdrop-blur-md flex flex-col justify-between text-left relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-3 text-pink-500/20">
                    <Flame className="w-12 h-12" />
                  </div>
                  <div>
                    <span className="text-[9px] font-extrabold text-rose-400 tracking-widest uppercase block mb-1">🔥 SHAHAN Kaun Hai?</span>
                    <p className="text-[11px] text-zinc-300 leading-relaxed font-medium">
                      Aisa larka jo bheed se alag hai — sirf ek dil ke liye bana hai. Uska bharosa kabhi nahi dgamgata. Uska attitude? Killer. Lekin is <strong>"Lucifer-level aura"</strong> ke peeche, ek aisa dil hai jo Amna ke liye mom ho jata hai. Uska sab kuch Amna ke gird ghoomta hai.
                    </p>
                  </div>
                </TiltCard>

                <TiltCard maxTilt={6} scale={1.01} className="p-4 rounded-2xl border border-zinc-900 bg-zinc-950/60 backdrop-blur-md flex flex-col justify-between text-left relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-3 text-violet-500/20">
                    <Sparkles className="w-12 h-12" />
                  </div>
                  <div>
                    <span className="text-[9px] font-extrabold text-violet-400 tracking-widest uppercase block mb-1">🌸 AMNA Kaun Hai?</span>
                    <p className="text-[11px] text-zinc-300 leading-relaxed font-medium">
                      Ek pyari si muskurahat wali ladki. Ek aisi ladki jo apni baaton se kabhi gussa kare, par ek pyari si aawaz se manaye bhi. Usme thodi <strong>Zid</strong> hai, lekin yehi zid use apne Shahan ke liye puri duniya se ladne ka hosla deti hai. Woh sirf <strong>SHAHAN</strong> ke liye bani hai.
                    </p>
                  </div>
                </TiltCard>
              </div>

              {/* The Core Story Verdict Banner */}
              <div className="p-4 rounded-2xl border border-rose-950/40 bg-gradient-to-r from-rose-950/20 via-pink-950/15 to-zinc-950 text-left">
                <h4 className="text-xs font-black text-rose-400 mb-1 flex items-center gap-1.5 uppercase">
                  🪐 Humara Saccha Rishta
                </h4>
                <p className="text-[11px] text-zinc-300 leading-relaxed font-serif italic">
                  "Hansi se shuruwat hui, phir thode jhagde hue, kabhi door jaane ki baatein... Magar jo cheez hamesha sath rahi? Woh hai <strong>MOHABBAT.</strong> Ek aisa sacha pyar jo ladta hai par kabhi sath nahi chhodta. Gussa hota hai lekin wapas laut aata hai. Humara bond dosti se barh kar hai, yeh humara khubsoorat future hai."
                </p>
              </div>

              {/* Stats Grid */}
              <div>
                <label className="text-[10px] font-extrabold text-zinc-500 uppercase tracking-wider block mb-2">📊 Chats Ki Kuch Stats</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/40 text-center">
                    <span className="text-[9px] text-zinc-500 block">Total Messages</span>
                    <span className="text-base font-black text-rose-500">27,000+</span>
                  </div>
                  <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/40 text-center">
                    <span className="text-[9px] text-zinc-500 block">Voice/Call Logs</span>
                    <span className="text-base font-black text-rose-500">30+ Hours</span>
                  </div>
                  <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/40 text-center">
                    <span className="text-[9px] text-zinc-500 block">Active Days</span>
                    <span className="text-base font-black text-rose-500">54 Days</span>
                  </div>
                  <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/40 text-center">
                    <span className="text-[9px] text-zinc-500 block">Avg Daily Chat</span>
                    <span className="text-base font-black text-rose-500">~3.2 Hours</span>
                  </div>
                </div>
              </div>

              {/* Relationship Score Matrix */}
              <div className="p-4 rounded-2xl border border-zinc-900 bg-zinc-950/80 text-left space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-extrabold text-zinc-300 flex items-center gap-1">
                    🎯 Pyar Ka Level
                  </span>
                  <span className="text-xs font-bold text-rose-500">9.5 / 10 (Sacha Aur Behad Pyar!)</span>
                </div>
                <div className="h-2 rounded-full bg-zinc-900 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-pink-500 to-rose-600 rounded-full w-[95%]" />
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="space-y-1.5 text-[11px]">
                    <span className="text-green-400 font-extrabold block">💪 Achhi Baatein:</span>
                    <ul className="list-disc pl-4 space-y-1 text-zinc-400">
                      <li>Rooh se rooh ka sacha connection</li>
                      <li>Ek dusre ke sath 100% wafadari aur sacha bharosa</li>
                      <li>Nikah aur ek pyari si zindagi sath bitane ka pakka irada</li>
                    </ul>
                  </div>

                  <div className="space-y-1.5 text-[11px]">
                    <span className="text-amber-400 font-extrabold block">⚠️ Mushkilaat:</span>
                    <ul className="list-disc pl-4 space-y-1 text-zinc-400">
                      <li>Ghar walon ka na manna aur mushkil halat</li>
                      <li>Dono shahron ki doori (Karachi vs Burewala)</li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Final Verdict Banner */}
              <div className="p-3.5 rounded-xl border border-rose-500/10 bg-rose-500/5 text-left flex gap-3 items-start">
                <Info className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[10px] font-extrabold text-rose-400 uppercase tracking-widest block">🔮 Advice</span>
                  <p className="text-[11px] text-zinc-300 leading-relaxed mt-0.5">
                    "Yeh rishta bohot hi anmol aur sacha hai. Sabr rakhein, dono sath mil kar Tahajjud ki duayein karein, aur apne online kaam (Shopify/Web design) par focus karein taake financially mazboot ho sakein. Sachi mohabbat hamesha kamyab hoti hai!"
                  </p>
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: SHAHAN'S 6-STEP HALAL JOURNEY */}
          {activeTab === "plan" && (
            <div className="space-y-4 text-left animate-fadeIn">
              
              <div className="p-3.5 rounded-xl border border-zinc-900 bg-zinc-950/60">
                <span className="text-[9px] font-extrabold text-rose-400 uppercase tracking-widest block">🎯 Humara Goal</span>
                <p className="text-[11px] text-zinc-300 leading-relaxed mt-1 font-semibold">
                  Apni mohabbat (Amna) ko izzat ke sath halal tarike se apna banana — yani Nikah karna.
                </p>
              </div>

              {/* Timeline Steps */}
              <div className="relative pl-6 border-l-2 border-rose-500/30 space-y-5">
                
                {/* Step 1 */}
                <div className="relative">
                  <span className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-green-500 flex items-center justify-center text-[8px] font-bold text-black ring-4 ring-zinc-950">
                    ✓
                  </span>
                  <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                    <span className="text-[9px] font-bold text-green-400 uppercase">Step 1: Ghar Walon Ko Manane Ki Koshish (Done)</span>
                    <h5 className="text-[11px] font-black mt-0.5">Abbu se izzat se baat ki</h5>
                    <p className="text-[10px] text-zinc-400 leading-relaxed mt-1">
                      Result: Unhone samajhne k bajaye gussa kiya. Shahan ka faisla: Agar ek aur koshish ke baad bhi na maane to Allah ko gawah bana kar apna halal raasta apnaoonga.
                    </p>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="relative">
                  <span className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-rose-500 flex items-center justify-center text-[8px] font-bold text-white ring-4 ring-zinc-950">
                    2
                  </span>
                  <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                    <span className="text-[9px] font-bold text-rose-400 uppercase">Step 2: Karachi Ka Safar (Departure)</span>
                    <h5 className="text-[11px] font-black mt-0.5">Quiet preparations aur safar ki taiyari</h5>
                    <p className="text-[10px] text-zinc-400 leading-relaxed mt-1">
                      Timing: Friday ki raat ya Saturday subah nikalna hai. Laptop, Mobile, Chargers, Kapray aur zaroori samaan quietly pack karna hai. Burewala Station se 1:00 PM ki train se Karachi ke liye rawana hona hai.
                    </p>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="relative">
                  <span className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-rose-500 flex items-center justify-center text-[8px] font-bold text-white ring-4 ring-zinc-950">
                    3
                  </span>
                  <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                    <span className="text-[9px] font-bold text-rose-400 uppercase">Step 3: Karachi Pohanch Kar Taiyari</span>
                    <h5 className="text-[11px] font-black mt-0.5">First Impression sabse zaroori hai</h5>
                    <p className="text-[10px] text-zinc-400 leading-relaxed mt-1">
                      Karachi pohanch kar sabse pehle fresh hona hai aur neat & clean lagna hai taake sacha aur achha impression pade. 3:00 PM sharp Amna ke ghar pohanchna hai, jahan unki api bhi support ke liye hongi.
                    </p>
                  </div>
                </div>

                {/* Step 4 */}
                <div className="relative">
                  <span className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-rose-500 flex items-center justify-center text-[8px] font-bold text-white ring-4 ring-zinc-950">
                    4
                  </span>
                  <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                    <span className="text-[9px] font-bold text-rose-400 uppercase">Step 4: Amna Ke Ghar Walon Ko Manana</span>
                    <h5 className="text-[11px] font-black mt-0.5">Izzat aur Pyaar se baat rakhna</h5>
                    <p className="text-[10px] text-zinc-400 leading-relaxed mt-1 italic">
                      "Main Amna se sachi mohabbat karta hoon aur use halal rishtey mein lana chahta hoon. Mujhe kaam sikha dein, main zimmedari uthaoonga aur aapki har shart mujhe manzoor hai." Unka dil jeetne ki puri koshish.
                    </p>
                  </div>
                </div>

                {/* Step 5 */}
                <div className="relative">
                  <span className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-rose-500 flex items-center justify-center text-[8px] font-bold text-white ring-4 ring-zinc-950">
                    5
                  </span>
                  <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                    <span className="text-[9px] font-bold text-rose-400 uppercase">Step 5: Scholar Support (Agar baap zid pe rahe)</span>
                    <h5 className="text-[11px] font-black mt-0.5">Deen ki roshni mein samjhana</h5>
                    <p className="text-[10px] text-zinc-400 leading-relaxed mt-1">
                      Ek local Mufti/Scholar ko sath le kar jana jo unke walid ko samjhayein ke Amna baaligh hai aur use apne nikaah ka faisla karne ka mukammal haq hai, aur be-wajah rokna sharai tor par durust nahi.
                    </p>
                  </div>
                </div>

                {/* Step 6 */}
                <div className="relative">
                  <span className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-rose-500 flex items-center justify-center text-[8px] font-bold text-white ring-4 ring-zinc-950">
                    6
                  </span>
                  <div className="p-3 rounded-xl border border-zinc-900 bg-zinc-950/40">
                    <span className="text-[9px] font-bold text-rose-400 uppercase">Step 6: Halal Nikah (Akhri Kadam)</span>
                    <h5 className="text-[11px] font-black mt-0.5">Allah ke fazl se rishta pakka karna</h5>
                    <p className="text-[10px] text-zinc-400 leading-relaxed mt-1">
                      Agar sab tareeqe fail ho jayein, to scholar ke samne pakiza tarike se Nikah karna taake rishta hamesha ke liye halal aur mukammal ho jaye.
                    </p>
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* TAB 3: SHARIAH & FAMILY PLANNING QUESTIONS */}
          {activeTab === "shariah" && (
            <div className="space-y-4 text-left animate-fadeIn">
              
              <div className="p-4 rounded-2xl border border-zinc-900 bg-zinc-950/60 space-y-3">
                <span className="text-[10px] font-extrabold text-rose-400 uppercase tracking-widest flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5" /> Ghar Walon Ka Be-Wajah Mana Karna
                </span>
                <p className="text-[11px] text-zinc-300 leading-relaxed">
                  Agar ghar wale sirf rang, biradri, ya doori ki wajah se rishta rok rahe hon, to deen mein ise pasand nahi kiya gaya. Islam niyat, achhe character aur sachi mohabbat ko ahmiyat deta hai. Apne rishtey ko halal karne ke liye scholar ki help lena bilkul sahi rasta hai.
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-zinc-900 bg-zinc-950/60 space-y-3">
                <span className="text-[10px] font-extrabold text-violet-400 uppercase tracking-widest flex items-center gap-1">
                  <Info className="w-3.5 h-3.5" /> Rishtey Ki Pakizgi Aur Sacha Pyar
                </span>
                <p className="text-[11px] text-zinc-300 leading-relaxed">
                  Shahan ne hamesha koshish ki hai ke rishta bilkul pakiza rahe aur koi galat kaam na ho. ChatGPT ne bhi guide kiya hai ke nikaah ke baad sachi mohabbat aur physical khushiyan dono ke rishtey ko aur bhi khubsoorat aur pakka banati hain.
                </p>
              </div>

              <div className="p-4 rounded-2xl border border-zinc-900 bg-zinc-950/60 space-y-3">
                <span className="text-[10px] font-extrabold text-rose-400 uppercase tracking-widest flex items-center gap-1">
                  🌱 Family Planning (Bacha Rokna)
                </span>
                <div className="space-y-2 text-[11px] text-zinc-300">
                  <p>
                    Shadi ke baad thode time baby delay karne ke liye medical aur sharai tor par yeh asaan aur safe raste apnaaye ja sakte hain:
                  </p>
                  <ul className="list-disc pl-4 space-y-1.5 text-zinc-400 text-[10px]">
                    <li><strong>Condoms Use Karna:</strong> Yeh sabse safe, asaan aur sasta tareeqa hai bacha rokne ka.</li>
                    <li><strong>Calendar Method:</strong> Fertile dinon ka dhyan rakhna taake pregnancy na ho.</li>
                    <li><strong>Azl (Coitus Interruptus):</strong> Dono ki marzi se peche hat jana, jiski deen mein ijazat hai.</li>
                  </ul>
                </div>
              </div>

            </div>
          )}

          {/* TAB 4: WHISPERS OF SOUL (DIALOUGES & EXCERPTS) */}
          {activeTab === "whispers" && (
            <div className="space-y-3 text-left animate-fadeIn">
              
              <div className="p-3.5 rounded-xl border border-zinc-900 bg-zinc-950/60 relative">
                <span className="text-[8px] font-bold text-rose-400 uppercase font-sans">Amna Ke Dil Ki Baat: ♥</span>
                <p className="text-xs font-serif font-black text-rose-400 leading-relaxed italic mt-1">
                  "Main srif tumhari hoon. Tum bolo ruk jaun, toh ruk jaungi. Dunia chhor dungi, par tumhara saath nahi."
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-zinc-900 bg-zinc-950/60 relative">
                <span className="text-[8px] font-bold text-zinc-400 uppercase font-sans">Shahan Ke Dil Ki Baat: ♥</span>
                <p className="text-xs font-serif font-black text-zinc-200 leading-relaxed italic mt-1">
                  "Tere jaisa koi nahi, Amna. Meri jaan, meri bivi, meri zindagi — tujhme hi khatam ho sab kuch."
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-zinc-900 bg-zinc-950/60 relative">
                <span className="text-[8px] font-bold text-rose-400 uppercase font-sans">Amna Ka Wada: ♥</span>
                <p className="text-xs font-serif font-black text-rose-400 leading-relaxed italic mt-1">
                  "I love you too Miya ji. Aur yeh Amna Zahoor mar sakti hai lekin bewafai nahi karegi. Aur na hi apne naam ke aage Shahan ke ilawa kisi aur ka naam lagne degi. Yeh apni poori koshish karke is Amna Zahoor ko Amna Shahan — Mrs. Shahan — banayegi."
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-zinc-900 bg-zinc-950/60 relative">
                <span className="text-[8px] font-bold text-zinc-400 uppercase font-sans">Shahan Ka Jawab: ♥</span>
                <p className="text-xs font-serif font-black text-zinc-200 leading-relaxed italic mt-1">
                  "Uff khudaya… kitna dard bhara message hai. Parhte hue hi dil mein khoof aur dar aur aankhon mein aansu aa jaate hain. Meri jaan aap ne mujhe apni izzat ki zimmedari di hai. Yeh Shahan mar sakta hai par apni zimmedari se peecha nahi hatay ga."
                </p>
              </div>

              <div className="p-3.5 rounded-xl border border-zinc-900 bg-zinc-950/60 relative">
                <span className="text-[8px] font-bold text-pink-400 uppercase font-sans">Tahajjud Ka Chamatkar (Synchronicity) ✨</span>
                <p className="text-xs font-serif text-zinc-300 leading-relaxed mt-1">
                  Ek raat Shahan ne pehli baar uth kar Amna ke liye <strong>Tahajjud</strong> parhi, aur bilkul usi waqt Karachi mein Amna ne bhi Shahan ke liye Tahajjud ki dua parhi thi. Dono ke dilon ka connection bohot hi khubsoorat aur roohani hai.
                </p>
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer */}
        <footer className="px-5 py-3 border-t border-zinc-900 bg-zinc-950/90 flex justify-between items-center relative z-10 text-[9px] text-zinc-500">
          <span>Analysis Generated by ChatGPT & AI Studio</span>
          <span className="text-rose-500 font-bold">InshaAllah Humesha Saath ♥</span>
        </footer>

      </div>
    </div>
  );
}
