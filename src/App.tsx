/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { ResultModal } from './components/ResultModal';
import { StartModal } from './components/StartModal';
import { FloodEngine } from './game/FloodEngine';
import { LEVELS } from './game/levels';
import {
  CameraPreset,
  GamePhase,
  HudSnapshot,
  LeaderboardEntry,
  LevelScoreRecord,
  SimulationEvent,
  ToolMode,
} from './types/game';

const STORAGE_PLAYER_KEY = 'flood_game_player_name_v1';
const STORAGE_UNLOCKED_KEY = 'flood_game_unlocked_level_v1';
const STORAGE_LEADERBOARD_KEY = 'flood_game_leaderboard_v1';

const DEFAULT_HUD: HudSnapshot = {
  phase: 'start',
  levelId: 1,
  timeLeft: LEVELS[0].timeLimit,
  timeLimit: LEVELS[0].timeLimit,
  budget: LEVELS[0].budget,
  budgetTotal: LEVELS[0].budget,
  score: 0,
  avgRoadCm: 18,
  maxRoadCm: 28,
  targetAvgCm: LEVELS[0].targetAvgCm,
  targetMaxCm: LEVELS[0].targetMaxCm,
  floodedRoadTiles: 10,
  totalRoadTiles: 20,
  holdProgress: 0,
  structuresBuilt: 0,
  floodClearCount: 0,
  rainSurge: false,
  drainEfficiency: 0,
  hoveredTileInfo: null,
};

function readLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FloodEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<GamePhase>('start');
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_PLAYER_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [unlockedLevel, setUnlockedLevel] = useState<number>(() => {
    try {
      const n = Number(localStorage.getItem(STORAGE_UNLOCKED_KEY) ?? '1');
      return Number.isFinite(n) && n >= 1 && n <= 5 ? n : 1;
    } catch {
      return 1;
    }
  });
  const [selectedLevelId, setSelectedLevelId] = useState<number>(1);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => readLeaderboard());
  const [hud, setHud] = useState<HudSnapshot>(DEFAULT_HUD);
  const [activeTool, setActiveTool] = useState<ToolMode>('drain_pipe');
  const [dockOpen, setDockOpen] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'info' | 'good' | 'warn' } | null>(null);
  const [records, setRecords] = useState<LevelScoreRecord[]>([]);
  const [latestRecord, setLatestRecord] = useState<LevelScoreRecord | null>(null);
  const [showFullSummary, setShowFullSummary] = useState<boolean>(false);

  const showToast = (msg: string, tone: 'info' | 'good' | 'warn' = 'info') => {
    setToast({ msg, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  // Mount Three.js engine once inside isolated ref container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new FloodEngine(mountEl, {
      onHudUpdate: (snap) => {
        setHud(snap);
      },
      onEvent: (ev: SimulationEvent) => {
        if (ev.type === 'build' || ev.type === 'flood_cleared' || ev.type === 'win') {
          showToast(ev.message, 'good');
        } else if (ev.type === 'error' || ev.type === 'lose') {
          showToast(ev.message, 'warn');
        } else {
          showToast(ev.message, 'info');
        }
      },
      onLevelEnd: (record: LevelScoreRecord) => {
        setLatestRecord(record);
        setRecords((prev) => {
          const filtered = prev.filter((r) => r.levelId !== record.levelId);
          return [...filtered, record].sort((a, b) => a.levelId - b.levelId);
        });
        if (record.passed) {
          setUnlockedLevel((prev) => {
            const next = Math.min(LEVELS.length, Math.max(prev, record.levelId + 1));
            try {
              localStorage.setItem(STORAGE_UNLOCKED_KEY, String(next));
            } catch {
              // ignore storage error
            }
            return next;
          });
          setPhase('won');
        } else {
          setPhase('lost');
        }
      },
    });

    engine.loadLevel(LEVELS[0], false);
    engineRef.current = engine;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const saveLeaderboardEntry = (name: string, allRecs: LevelScoreRecord[]) => {
    const totalScore = allRecs.reduce((acc, r) => acc + r.totalLevelScore, 0);
    const levelsPassed = allRecs.filter((r) => r.passed).length;
    const entry: LeaderboardEntry = {
      playerName: name,
      totalScore,
      levelsPassed,
      completedAt: new Date().toLocaleDateString('th-TH', {
        year: '2-digit',
        month: 'short',
        day: 'numeric',
      }),
    };
    setLeaderboard((prev) => {
      const updated = [...prev, entry]
        .sort((a, b) => b.totalScore - a.totalScore)
        .slice(0, 10);
      try {
        localStorage.setItem(STORAGE_LEADERBOARD_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage error
      }
      return updated;
    });
  };

  const handleStart = (name: string, levelId: number) => {
    setPlayerName(name);
    try {
      localStorage.setItem(STORAGE_PLAYER_KEY, name);
    } catch {
      // ignore storage error
    }
    const level = LEVELS.find((l) => l.id === levelId) ?? LEVELS[0];
    setSelectedLevelId(level.id);
    setShowFullSummary(false);
    setActiveTool('drain_pipe');
    setDockOpen(true);
    engineRef.current?.loadLevel(level, true);
    engineRef.current?.setTool('drain_pipe');
    setPhase('playing');
  };

  const handleSelectTool = (tool: ToolMode) => {
    setActiveTool(tool);
    engineRef.current?.setTool(tool);
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    engineRef.current?.setCameraPreset(preset, false);
  };

  const handleRestartLevel = () => {
    setShowFullSummary(false);
    engineRef.current?.resetCurrentLevel();
    setPhase('playing');
  };

  const handleNextLevel = () => {
    const nextId = Math.min(LEVELS.length, hud.levelId + 1);
    const nextLevel = LEVELS.find((l) => l.id === nextId) ?? LEVELS[0];
    setSelectedLevelId(nextLevel.id);
    setShowFullSummary(false);
    engineRef.current?.loadLevel(nextLevel, true);
    engineRef.current?.setTool(activeTool);
    setPhase('playing');
  };

  const handleFinishSummary = () => {
    saveLeaderboardEntry(playerName || 'ผู้เล่น', records);
    setShowFullSummary(true);
    setPhase('completed');
  };

  const handleBackToMenu = () => {
    if (records.length > 0 && phase === 'won') {
      saveLeaderboardEntry(playerName || 'ผู้เล่น', records);
    }
    setShowFullSummary(false);
    engineRef.current?.setPlaying(false);
    setPhase('start');
  };

  const previousCumulativeScore = records
    .filter((r) => r.levelId !== hud.levelId)
    .reduce((acc, r) => acc + r.totalLevelScore, 0);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-900">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* Title & Registration Screen */}
      {phase === 'start' && (
        <StartModal
          initialName={playerName}
          unlockedLevel={unlockedLevel}
          selectedLevelId={selectedLevelId}
          leaderboard={leaderboard}
          onSelectLevel={(id) => {
            setSelectedLevelId(id);
            const lvl = LEVELS.find((l) => l.id === id);
            if (lvl) engineRef.current?.loadLevel(lvl, false);
          }}
          onStart={handleStart}
        />
      )}

      {/* Active Gameplay HUD & Bottom Collapsible Build Dock */}
      {phase === 'playing' && (
        <GameHUD
          playerName={playerName}
          cumulativeScore={previousCumulativeScore}
          hud={hud}
          activeTool={activeTool}
          dockOpen={dockOpen}
          muted={muted}
          toastMessage={toast?.msg ?? null}
          toastTone={toast?.tone ?? 'info'}
          onSelectTool={handleSelectTool}
          onToggleDock={() => setDockOpen((o) => !o)}
          onToggleMute={handleToggleMute}
          onCameraPreset={handleCameraPreset}
          onRestart={handleRestartLevel}
          onMenu={handleBackToMenu}
        />
      )}

      {/* Win / Lose / Full Score Summary Overlay */}
      {(phase === 'won' || phase === 'lost' || phase === 'completed') && latestRecord && (
        <ResultModal
          playerName={playerName}
          record={latestRecord}
          allRecords={records}
          isFinalLevel={latestRecord.levelId === LEVELS.length}
          showFullSummary={showFullSummary || phase === 'completed'}
          onNextLevel={handleNextLevel}
          onRetry={handleRestartLevel}
          onFinishSummary={handleFinishSummary}
          onBackToMenu={handleBackToMenu}
        />
      )}
    </div>
  );
}
