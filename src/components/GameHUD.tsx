import React from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Droplets,
  Eye,
  Grid2x2,
  Home,
  RotateCcw,
  Trash2,
  Trees,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  Wrench,
} from 'lucide-react';
import {
  CameraPreset,
  HudSnapshot,
  STRUCTURE_ORDER,
  STRUCTURE_SPECS,
  StructureType,
  ToolMode,
} from '../types/game';
import { LEVELS } from '../game/levels';

interface GameHUDProps {
  playerName: string;
  cumulativeScore: number;
  hud: HudSnapshot;
  activeTool: ToolMode;
  dockOpen: boolean;
  muted: boolean;
  toastMessage: string | null;
  toastTone: 'info' | 'good' | 'warn';
  onSelectTool: (tool: ToolMode) => void;
  onToggleDock: () => void;
  onToggleMute: () => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onRestart: () => void;
  onMenu: () => void;
}

const STRUCTURE_ICONS: Record<StructureType, React.ReactNode> = {
  drain_pipe: <Grid2x2 className="w-4 h-4" />,
  water_pump: <Wind className="w-4 h-4" />,
  retention_basin: <Droplets className="w-4 h-4" />,
  permeable_road: <Wrench className="w-4 h-4" />,
  drainage_canal: <Waves className="w-4 h-4" />,
  green_space: <Trees className="w-4 h-4" />,
};

function formatTime(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  playerName,
  cumulativeScore,
  hud,
  activeTool,
  dockOpen,
  muted,
  toastMessage,
  toastTone,
  onSelectTool,
  onToggleDock,
  onToggleMute,
  onCameraPreset,
  onRestart,
  onMenu,
}) => {
  const levelCfg = LEVELS.find((l) => l.id === hud.levelId) ?? LEVELS[0];
  const isSafe = hud.avgRoadCm <= hud.targetAvgCm && hud.maxRoadCm <= hud.targetMaxCm;
  const isUrgent = hud.timeLeft <= 20;
  const totalDisplayedScore = cumulativeScore + hud.score;

  const activeSpec =
    activeTool !== 'inspect' && activeTool !== 'demolish' ? STRUCTURE_SPECS[activeTool] : null;

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between">
      {/* Compact Top Bar (solid/rgba surface — no backdrop-filter over WebGL) */}
      <div className="pointer-events-auto mx-3 mt-3 px-4 py-2.5 rounded-xl bg-slate-900/92 border border-slate-700/90 shadow-lg flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
        {/* Zone 1: Level & Player */}
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-sky-300 font-medium whitespace-nowrap">
            <span>ด่าน {hud.levelId}/5</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[160px] text-slate-300">{playerName}</span>
          </div>
          <div className="font-display text-sm sm:text-base font-semibold text-white truncate max-w-[260px]">
            {levelCfg.shortTitle}
          </div>
        </div>

        {/* Zone 2: Core Metrics (Tabular Numerals) */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
          <div className="flex flex-col">
            <span className="text-[11px] text-slate-400 leading-none">เวลาที่เหลือ</span>
            <span
              className={`font-mono font-semibold text-base tabular-nums ${
                isUrgent ? 'text-rose-400' : 'text-white'
              }`}
            >
              {formatTime(hud.timeLeft)}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-[11px] text-slate-400 leading-none">งบประมาณ</span>
            <span className="font-mono font-semibold text-base text-amber-300 tabular-nums">
              ฿{hud.budget.toLocaleString()}
            </span>
          </div>

          <div className="flex flex-col">
            <span className="text-[11px] text-slate-400 leading-none">คะแนนสะสม</span>
            <span className="font-mono font-semibold text-base text-sky-300 tabular-nums">
              {totalDisplayedScore.toLocaleString()}
            </span>
          </div>

          <div className="flex flex-col min-w-[150px]">
            <div className="flex items-center justify-between text-[11px] leading-none mb-1">
              <span className="text-slate-400">ระดับน้ำถนน (เป้า ≤{hud.targetAvgCm} ซม.)</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  isSafe ? 'text-emerald-400' : hud.avgRoadCm > 20 ? 'text-rose-400' : 'text-sky-300'
                }`}
              >
                {hud.avgRoadCm.toFixed(1)} ซม.
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
              <div
                className={`h-full transition-all duration-150 ${
                  isSafe ? 'bg-emerald-500' : hud.avgRoadCm > 20 ? 'bg-rose-500' : 'bg-sky-400'
                }`}
                style={{ width: `${Math.min(100, (hud.avgRoadCm / 35) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Zone 3: Quick Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRestart}
            title="เริ่มด่านนี้ใหม่"
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            เริ่มใหม่
          </button>
          <button
            type="button"
            onClick={onMenu}
            title="กลับหน้าหลัก"
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Home className="w-3.5 h-3.5" />
            เมนู
          </button>
        </div>
      </div>

      {/* Hold-Safe Progress Banner / Rain Surge Notice (top-center, non-blocking) */}
      <div className="flex flex-col items-center gap-2 px-4 mt-2">
        {hud.holdProgress > 0 && (
          <div className="px-4 py-1.5 rounded-lg bg-emerald-900/95 border border-emerald-500/70 text-emerald-100 text-xs font-medium shadow-md flex items-center gap-3">
            <span>ถนนปลอดภัยแล้ว! รักษาระดับน้ำเพื่อผ่านด่าน</span>
            <div className="w-24 h-2 bg-emerald-950 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-100"
                style={{ width: `${Math.round(hud.holdProgress * 100)}%` }}
              />
            </div>
            <span className="font-mono tabular-nums">{Math.round(hud.holdProgress * 100)}%</span>
          </div>
        )}
        {hud.rainSurge && (
          <div className="px-4 py-1.5 rounded-lg bg-amber-900/95 border border-amber-500/70 text-amber-100 text-xs font-medium shadow-md">
            คำเตือน: ฝนตกหนักระลอกใหม่! เพิ่มกำลังการระบายน้ำ
          </div>
        )}
        {toastMessage && (
          <div
            className={`px-4 py-1.5 rounded-lg text-xs font-medium shadow-md border ${
              toastTone === 'good'
                ? 'bg-emerald-900/95 border-emerald-500 text-emerald-100'
                : toastTone === 'warn'
                ? 'bg-rose-900/95 border-rose-500 text-rose-100'
                : 'bg-slate-800/95 border-slate-600 text-slate-100'
            }`}
          >
            {toastMessage}
          </div>
        )}
      </div>

      {/* Spacer keeps 3D viewport center 100% unobstructed */}
      <div className="flex-1" />

      {/* Bottom Collapsible Control Dock */}
      <div className="flex flex-col items-center pb-3 px-3 pointer-events-none">
        {/* Collapse Toggle Button */}
        <button
          type="button"
          onClick={onToggleDock}
          className="pointer-events-auto mb-1 px-3 py-1 rounded-t-lg bg-slate-900/92 border border-b-0 border-slate-700 text-xs text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'ซ่อนแถบเครื่องมือ (H)' : 'แสดงเครื่องมือก่อสร้าง (H)'}
        </button>

        {dockOpen && (
          <div className="pointer-events-auto w-full max-w-[1040px] rounded-2xl bg-slate-900/94 border border-slate-700 shadow-2xl p-3 flex flex-col gap-2.5">
            {/* Active Tool Engineering Principle Readout + Hovered Tile Readout */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs border-b border-slate-800 pb-2">
              <div className="text-slate-200 min-w-0">
                {activeSpec ? (
                  <>
                    <span className="font-display font-semibold text-sky-300">{activeSpec.name}</span>
                    <span className="mx-1.5 text-slate-500">·</span>
                    <span className="text-slate-300">{activeSpec.description}</span>
                    <span className="hidden md:inline text-slate-400 ml-2">
                      ({activeSpec.engineeringPrinciple})
                    </span>
                  </>
                ) : activeTool === 'demolish' ? (
                  <span className="text-rose-300">
                    โหมดรื้อถอน: คลิกบนสิ่งก่อสร้างเพื่อนำออกและรับงบคืน 75%
                  </span>
                ) : (
                  <span className="text-sky-200">
                    โหมดสำรวจ: ลากเมาส์หมุนกล้องดูแอ่งน้ำท่วม และเลื่อนลูกกลิ้งเพื่อซูมเข้า-ออก
                  </span>
                )}
              </div>
              {hud.hoveredTileInfo && (
                <div className="text-xs font-mono tabular-nums text-slate-300 shrink-0">
                  ระดับน้ำจุดนี้:{' '}
                  <span
                    className={
                      hud.hoveredTileInfo.waterCm > hud.targetAvgCm
                        ? 'text-amber-300 font-semibold'
                        : 'text-emerald-400 font-semibold'
                    }
                  >
                    {hud.hoveredTileInfo.waterCm.toFixed(1)} ซม.
                  </span>
                  <span className="mx-1.5 text-slate-600">|</span>
                  <span className={hud.hoveredTileInfo.canPlace ? 'text-emerald-400' : 'text-slate-400'}>
                    {hud.hoveredTileInfo.reason}
                  </span>
                </div>
              )}
            </div>

            {/* Structure Build Palette + Camera & Audio */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 flex-1 min-w-[280px]">
                {STRUCTURE_ORDER.map((type) => {
                  const spec = STRUCTURE_SPECS[type];
                  const active = activeTool === type;
                  const affordable = hud.budget >= spec.cost;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => onSelectTool(type)}
                      className={`px-2 py-2 rounded-xl border text-left transition-colors cursor-pointer flex flex-col gap-1 ${
                        active
                          ? 'bg-sky-900/75 border-sky-400 text-white'
                          : affordable
                          ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:border-slate-500'
                          : 'bg-slate-900/80 border-slate-800 text-slate-500'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span style={{ color: active ? '#7dd3fc' : spec.accentHex }}>
                          {STRUCTURE_ICONS[type]}
                        </span>
                        <span
                          className={`text-[11px] font-mono tabular-nums font-semibold ${
                            affordable ? 'text-amber-300' : 'text-rose-400'
                          }`}
                        >
                          ฿{spec.cost}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium leading-tight truncate">
                        {spec.shortName}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Utility Tools Divider */}
              <div className="flex items-center gap-1.5 pl-1 border-l border-slate-700/80 shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectTool('inspect')}
                  title="สำรวจพื้นที่"
                  className={`px-2.5 py-2 rounded-lg border text-xs font-medium flex flex-col items-center gap-0.5 cursor-pointer ${
                    activeTool === 'inspect'
                      ? 'bg-sky-900/75 border-sky-400 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <Eye className="w-4 h-4" />
                  <span className="text-[10px] whitespace-nowrap">สำรวจ</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTool('demolish')}
                  title="รื้อถอนสิ่งก่อสร้าง"
                  className={`px-2.5 py-2 rounded-lg border text-xs font-medium flex flex-col items-center gap-0.5 cursor-pointer ${
                    activeTool === 'demolish'
                      ? 'bg-rose-900/75 border-rose-400 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <Trash2 className="w-4 h-4" />
                  <span className="text-[10px] whitespace-nowrap">รื้อถอน</span>
                </button>

                {/* Camera Presets */}
                <div className="hidden lg:flex items-center gap-1 ml-1 pl-2 border-l border-slate-700/80">
                  <Camera className="w-3.5 h-3.5 text-slate-400 mr-0.5" />
                  {(
                    [
                      ['overview', 'ภาพรวม'],
                      ['top', 'มุมสูง'],
                      ['street', 'ถนน'],
                    ] as [CameraPreset, string][]
                  ).map(([preset, label]) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onCameraPreset(preset)}
                      className="px-2 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Mute Audio */}
                <button
                  type="button"
                  onClick={onToggleMute}
                  title={muted ? 'เปิดเสียง' : 'ปิดเสียง'}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-sky-400" />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
