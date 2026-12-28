import React, { useState } from 'react';
import { BookOpen, Lock, Play, Trophy, User } from 'lucide-react';
import { LEVELS } from '../game/levels';
import { LeaderboardEntry } from '../types/game';

interface StartModalProps {
  initialName: string;
  unlockedLevel: number;
  selectedLevelId: number;
  leaderboard: LeaderboardEntry[];
  onSelectLevel: (levelId: number) => void;
  onStart: (playerName: string, levelId: number) => void;
}

const INSTRUCTIONS = [
  'กรอกชื่อ-นามสกุลก่อนเริ่มเกม',
  'กดปุ่มเริ่มเกมเพื่อเข้าสู่พื้นที่ 3 มิติ',
  'สำรวจพื้นที่ที่เกิดน้ำท่วม (ลากเมาส์หมุนกล้อง / เลื่อนลูกกลิ้งซูม)',
  'เลือกวัสดุและอุปกรณ์ที่เหมาะสมจากแถบเครื่องมือด้านล่าง',
  'วางแผนก่อสร้างระบบระบายน้ำและเชื่อมโยงกับคลองหรือบ่อพักน้ำ',
  'บริหารงบประมาณและเวลาให้เหมาะสมเพื่อรับโบนัสคะแนน',
  'รักษาระดับน้ำถนนให้ปลอดภัยตามเกณฑ์เพื่อปลดล็อกเลเวลต่อไป',
];

export const StartModal: React.FC<StartModalProps> = ({
  initialName,
  unlockedLevel,
  selectedLevelId,
  leaderboard,
  onSelectLevel,
  onStart,
}) => {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'play' | 'guide' | 'scores'>('play');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('กรุณากรอกชื่อ-นามสกุลก่อนเริ่มเกม');
      return;
    }
    setError('');
    onStart(trimmed, selectedLevelId);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/65">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-700/90 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header Band */}
        <div className="px-6 py-5 bg-slate-800/90 border-b border-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-sky-400 tracking-wide">
              เกมการศึกษา 3 มิติ · กระบวนการออกแบบเชิงวิศวกรรม · ม.4
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight mt-0.5">
              3D ภารกิจวิศวกรพิชิตน้ำท่วมถนน
            </h1>
          </div>
          <div className="text-left sm:text-right text-xs text-slate-300 shrink-0">
            <div className="text-slate-400">ผู้จัดทำ</div>
            <div className="font-semibold text-white text-sm">นายโชติภณ เยียวรัมย์</div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-6 pt-3 pb-0 bg-slate-900 border-b border-slate-800">
          <button
            type="button"
            onClick={() => setTab('play')}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
              tab === 'play'
                ? 'bg-slate-800 text-sky-400 border-t border-x border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Play className="w-4 h-4" />
            ลงทะเบียนและเริ่มเกม
          </button>
          <button
            type="button"
            onClick={() => setTab('guide')}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
              tab === 'guide'
                ? 'bg-slate-800 text-sky-400 border-t border-x border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            คำชี้แจงการเล่นเกม
          </button>
          <button
            type="button"
            onClick={() => setTab('scores')}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
              tab === 'scores'
                ? 'bg-slate-800 text-sky-400 border-t border-x border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Trophy className="w-4 h-4" />
            ตารางคะแนนสูงสุด
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto custom-scroll flex-1">
          {tab === 'play' && (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Player Name Input */}
              <div className="space-y-2">
                <label htmlFor="player-name" className="flex items-center gap-2 text-sm font-semibold text-slate-200">
                  <User className="w-4 h-4 text-sky-400" />
                  ชื่อ-นามสกุลผู้เล่น
                </label>
                <input
                  id="player-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="เช่น ด.ช./นาย/นางสาว สมชาย ใจดี"
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-600 text-white placeholder-slate-500 text-base focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                  maxLength={60}
                />
                {error && <p className="text-sm text-rose-400 font-medium">{error}</p>}
              </div>

              {/* Level Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-200">เลือกเลเวลภารกิจ (5 เลเวล)</span>
                  <span className="text-xs text-slate-400 tabular-nums">ปลดล็อกแล้ว {unlockedLevel}/5 ด่าน</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  {LEVELS.map((lvl) => {
                    const locked = lvl.id > unlockedLevel;
                    const active = lvl.id === selectedLevelId;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        disabled={locked}
                        onClick={() => onSelectLevel(lvl.id)}
                        className={`text-left p-3 rounded-xl border transition-colors cursor-pointer disabled:cursor-not-allowed flex flex-col justify-between min-h-[104px] ${
                          active
                            ? 'bg-sky-900/50 border-sky-400 text-white'
                            : locked
                            ? 'bg-slate-950/60 border-slate-800 text-slate-500'
                            : 'bg-slate-800/60 border-slate-700 text-slate-200 hover:border-slate-500'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span>ด่าน {lvl.id}</span>
                          {locked ? (
                            <Lock className="w-3.5 h-3.5" />
                          ) : (
                            <span className="text-sky-300 tabular-nums">฿{lvl.budget.toLocaleString()}</span>
                          )}
                        </div>
                        <div className="mt-2">
                          <div className="font-display font-semibold text-sm leading-snug">{lvl.shortTitle}</div>
                          <div className="text-xs text-slate-400 mt-0.5 tabular-nums">{lvl.timeLimit} วินาที</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {/* Selected Level Description */}
                {(() => {
                  const chosen = LEVELS.find((l) => l.id === selectedLevelId) ?? LEVELS[0];
                  return (
                    <div className="mt-2 p-3.5 rounded-xl bg-slate-800/60 border border-slate-700/80 text-sm text-slate-200">
                      <div className="font-display font-semibold text-sky-300">{chosen.name}</div>
                      <p className="text-slate-300 mt-1 leading-relaxed">{chosen.description}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 mt-2 tabular-nums">
                        <span>ระดับฝน: {chosen.stormIntensityLabel}</span>
                        <span>·</span>
                        <span>เป้าหมายเฉลี่ย: ≤ {chosen.targetAvgCm} ซม.</span>
                        <span>·</span>
                        <span>จุดสูงสุด: ≤ {chosen.targetMaxCm} ซม.</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Start Button */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                <div className="text-xs text-slate-400">
                  เกณฑ์คะแนน: สร้างระบบ +20 · แก้ไขน้ำท่วม +50 · ผ่านเลเวล +100 · โบนัสงบประมาณ
                </div>
                <button
                  type="submit"
                  className="w-full sm:w-auto px-8 py-3 rounded-xl bg-sky-500 hover:bg-sky-400 active:bg-sky-600 text-slate-950 font-display font-bold text-base transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Play className="w-5 h-5 fill-current" />
                  เริ่มเกม
                </button>
              </div>
            </form>
          )}

          {tab === 'guide' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h2 className="font-display text-lg font-semibold text-sky-300">ขั้นตอนการเล่นเกม</h2>
                <ol className="space-y-2.5 text-sm text-slate-200">
                  {INSTRUCTIONS.map((step, i) => (
                    <li key={step} className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-md bg-slate-800 border border-slate-700 text-sky-400 font-mono text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {i + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
              <div className="space-y-3">
                <h2 className="font-display text-lg font-semibold text-emerald-300">ระบบคะแนนและการควบคุม</h2>
                <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 space-y-2 text-sm text-slate-200">
                  <div className="flex justify-between">
                    <span>สร้างระบบระบายน้ำสำเร็จ</span>
                    <span className="font-mono text-sky-300 font-semibold tabular-nums">+20 คะแนน / ชิ้น</span>
                  </div>
                  <div className="flex justify-between">
                    <span>แก้ไขปัญหาน้ำท่วมสำเร็จ (50% / 80% / ปลอดภัย)</span>
                    <span className="font-mono text-emerald-300 font-semibold tabular-nums">+50 คะแนน / ช่วง</span>
                  </div>
                  <div className="flex justify-between">
                    <span>ใช้งบประมาณอย่างคุ้มค่า</span>
                    <span className="font-mono text-amber-300 font-semibold tabular-nums">โบนัสสูงสุด +120</span>
                  </div>
                  <div className="flex justify-between">
                    <span>ผ่านแต่ละเลเวล</span>
                    <span className="font-mono text-white font-semibold tabular-nums">+100 คะแนน</span>
                  </div>
                </div>
                <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 space-y-1.5 text-sm text-slate-300">
                  <div><span className="text-white font-semibold">คลิกซ้าย:</span> วางอุปกรณ์ก่อสร้างบนพื้นที่ที่อนุญาต</div>
                  <div><span className="text-white font-semibold">คลิกขวา:</span> รื้อถอนอุปกรณ์ (คืนงบประมาณ 75%)</div>
                  <div><span className="text-white font-semibold">ลากเมาส์ / ซูม:</span> หมุนมุมมอง 3 มิติ เพื่อสำรวจแอ่งน้ำท่วม</div>
                  <div><span className="text-white font-semibold">ปุ่ม H:</span> ซ่อนหรือแสดงแถบเครื่องมือด้านล่าง</div>
                </div>
              </div>
            </div>
          )}

          {tab === 'scores' && (
            <div className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-amber-300">ประวัติคะแนนสูงสุด (บันทึกในเครื่อง)</h2>
              {leaderboard.length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-slate-800/40 border border-slate-700 text-slate-400 text-sm">
                  ยังไม่มีบันทึกคะแนน กรอกชื่อแล้วเริ่มเล่นเพื่อบันทึกสถิติของคุณ
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-700">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-800 text-slate-300 border-b border-slate-700">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">อันดับ</th>
                        <th className="py-2.5 px-4 font-semibold">ชื่อ-นามสกุล</th>
                        <th className="py-2.5 px-4 font-semibold text-right">ด่านที่ผ่าน</th>
                        <th className="py-2.5 px-4 font-semibold text-right">คะแนนรวม</th>
                        <th className="py-2.5 px-4 font-semibold text-right">วันที่</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 bg-slate-900">
                      {leaderboard.map((row, idx) => (
                        <tr key={`${row.playerName}-${row.completedAt}-${idx}`} className="text-slate-200">
                          <td className="py-2.5 px-4 font-mono tabular-nums text-sky-400">#{idx + 1}</td>
                          <td className="py-2.5 px-4 font-medium">{row.playerName}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums">{row.levelsPassed}/5</td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold text-amber-300 tabular-nums">
                            {row.totalScore.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-4 text-right text-xs text-slate-400">{row.completedAt}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
