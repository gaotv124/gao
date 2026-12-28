import React from 'react';
import { ArrowRight, CheckCircle2, Home, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { LevelScoreRecord } from '../types/game';

interface ResultModalProps {
  playerName: string;
  record: LevelScoreRecord;
  allRecords: LevelScoreRecord[];
  isFinalLevel: boolean;
  onNextLevel: () => void;
  onRetry: () => void;
  onFinishSummary: () => void;
  onBackToMenu: () => void;
  showFullSummary: boolean;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  playerName,
  record,
  allRecords,
  isFinalLevel,
  onNextLevel,
  onRetry,
  onFinishSummary,
  onBackToMenu,
  showFullSummary,
}) => {
  const grandTotal = allRecords.reduce((acc, r) => acc + r.totalLevelScore, 0);
  const passedCount = allRecords.filter((r) => r.passed).length;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/72">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div
          className={`px-6 py-5 border-b border-slate-700 flex items-center justify-between gap-4 ${
            showFullSummary
              ? 'bg-sky-950/80'
              : record.passed
              ? 'bg-emerald-950/80'
              : 'bg-rose-950/80'
          }`}
        >
          <div className="flex items-center gap-3.5">
            {showFullSummary ? (
              <Trophy className="w-10 h-10 text-amber-400 shrink-0" />
            ) : record.passed ? (
              <CheckCircle2 className="w-10 h-10 text-emerald-400 shrink-0" />
            ) : (
              <XCircle className="w-10 h-10 text-rose-400 shrink-0" />
            )}
            <div>
              <h2 className="font-display text-2xl font-bold text-white leading-tight">
                {showFullSummary
                  ? 'สรุปผลภารกิจวิศวกรพิชิตน้ำท่วมถนน'
                  : record.passed
                  ? `ภารกิจสำเร็จ! ผ่านด่านที่ ${record.levelId}`
                  : `ภารกิจไม่สำเร็จ (ด่านที่ ${record.levelId})`}
              </h2>
              <p className="text-sm text-slate-300 mt-0.5">
                ผู้เล่น: <span className="text-white font-semibold">{playerName}</span>
                {!showFullSummary && (
                  <>
                    {' '}
                    · ระดับน้ำถนนเฉลี่ยสุดท้าย{' '}
                    <span className="font-mono tabular-nums text-sky-300">{record.finalAvgCm} ซม.</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-xs text-slate-400">คะแนนรวม</div>
            <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
              {(showFullSummary ? grandTotal : record.totalLevelScore).toLocaleString()}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto custom-scroll space-y-5 flex-1">
          {!showFullSummary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700">
                <div className="text-xs text-slate-400">สร้างระบบระบายน้ำ ({record.structuresBuilt} ชิ้น)</div>
                <div className="font-mono text-xl font-semibold text-sky-300 mt-1 tabular-nums">
                  +{record.buildPoints}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700">
                <div className="text-xs text-slate-400">แก้ไขน้ำท่วม ({record.floodClearCount} ช่วง)</div>
                <div className="font-mono text-xl font-semibold text-emerald-300 mt-1 tabular-nums">
                  +{record.floodClearPoints}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700">
                <div className="text-xs text-slate-400">โบนัสงบประมาณ</div>
                <div className="font-mono text-xl font-semibold text-amber-300 mt-1 tabular-nums">
                  +{record.budgetBonus}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700">
                <div className="text-xs text-slate-400">ผ่านเลเวล</div>
                <div className="font-mono text-xl font-semibold text-white mt-1 tabular-nums">
                  +{record.levelClearPoints}
                </div>
              </div>
            </div>
          )}

          {/* Full Score Summary Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">
                ตารางสรุปคะแนนแต่ละเลเวล
              </h3>
              <span className="text-xs text-slate-400 tabular-nums">
                ผ่านแล้ว {passedCount} ด่าน · ผู้จัดทำ: นายโชติภณ เยียวรัมย์
              </span>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-700">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-slate-800 text-slate-300 border-b border-slate-700">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">เลเวล</th>
                    <th className="py-2.5 px-3 font-semibold">ผลลัพธ์</th>
                    <th className="py-2.5 px-3 font-semibold text-right">เวลาที่ใช้</th>
                    <th className="py-2.5 px-3 font-semibold text-right">งบที่เหลือ</th>
                    <th className="py-2.5 px-3 font-semibold text-right">สร้าง (+20)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">แก้ท่วม (+50)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">โบนัส</th>
                    <th className="py-2.5 px-3 font-semibold text-right">รวม</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-slate-900 text-slate-200">
                  {allRecords.map((r) => (
                    <tr key={`${r.levelId}-${r.timeUsed}`}>
                      <td className="py-2.5 px-3 font-medium whitespace-nowrap">
                        ด่าน {r.levelId}: {r.levelName}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={r.passed ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                          {r.passed ? 'ผ่าน' : 'ไม่ผ่าน'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {r.timeUsed}/{r.timeLimit} วิ
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-200">
                        ฿{(r.budgetTotal - r.budgetSpent).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.buildPoints}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{r.floodClearPoints}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-300">
                        {r.budgetBonus}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-sky-300 tabular-nums">
                        {r.totalLevelScore.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-800/80 border-t border-slate-700 text-white font-semibold">
                  <tr>
                    <td colSpan={7} className="py-2.5 px-3 text-right">
                      คะแนนสะสมสุทธิ
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-amber-300 tabular-nums text-base">
                      {grandTotal.toLocaleString()}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Engineering Insight */}
          <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/80 text-sm text-slate-300 leading-relaxed">
            <span className="font-display font-semibold text-sky-300">ข้อคิดเชิงวิศวกรรม: </span>
            {record.passed
              ? 'การผสานโครงสร้างสีเทา (ท่อระบายน้ำ เครื่องสูบน้ำ คลองคอนกรีต) เข้ากับโครงสร้างสีเขียว (พื้นที่สีเขียวและถนนซึมน้ำ) ช่วยลดปริมาณน้ำไหลบ่าและทำให้ระบบระบายน้ำเมืองมีประสิทธิภาพสูงสุดอย่างยั่งยืน'
              : 'ลองวางเครื่องสูบน้ำในจุดที่ถนนยุบตัวต่ำที่สุด สร้างระบบคลองระบายน้ำใกล้ทางแยก และเพิ่มพื้นที่สีเขียวรอบนอกเพื่อลดน้ำไหลบ่าเข้าถนน'}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-800/80 border-t border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToMenu}
            className="px-4 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            กลับหน้าหลัก
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onRetry}
              className="px-5 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 border border-slate-500 text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              เล่นด่านนี้ใหม่
            </button>

            {!showFullSummary && record.passed && !isFinalLevel && (
              <button
                type="button"
                onClick={onNextLevel}
                className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm flex items-center gap-2 cursor-pointer"
              >
                ไปเลเวลถัดไป
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {!showFullSummary && record.passed && isFinalLevel && (
              <button
                type="button"
                onClick={onFinishSummary}
                className="px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm flex items-center gap-2 cursor-pointer"
              >
                <Trophy className="w-4 h-4" />
                ดูสรุปคะแนนทั้งหมด
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
