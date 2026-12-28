export type StructureType =
  | 'drain_pipe'
  | 'water_pump'
  | 'retention_basin'
  | 'permeable_road'
  | 'drainage_canal'
  | 'green_space';

export type ToolMode = StructureType | 'inspect' | 'demolish';

export type TileKind =
  | 'road'
  | 'road_cross'
  | 'sidewalk'
  | 'building'
  | 'house'
  | 'market'
  | 'park'
  | 'empty'
  | 'canal_natural';

export type GamePhase = 'start' | 'playing' | 'won' | 'lost' | 'completed';

export type CameraPreset = 'overview' | 'top' | 'street';

export interface StructureSpec {
  id: StructureType;
  name: string;
  shortName: string;
  cost: number;
  drainRate: number; // cm/sec equivalent local removal
  radius: number; // tile radius (Chebyshev/Manhattan influence)
  allowedOn: TileKind[];
  description: string;
  engineeringPrinciple: string;
  accentHex: string;
}

export const STRUCTURE_SPECS: Record<StructureType, StructureSpec> = {
  drain_pipe: {
    id: 'drain_pipe',
    name: 'ท่อระบายน้ำ',
    shortName: 'ท่อระบายน้ำ',
    cost: 120,
    drainRate: 0.22,
    radius: 1,
    allowedOn: ['road', 'road_cross', 'sidewalk', 'market', 'empty'],
    description: 'รับน้ำฝนจากผิวถนนลงสู่ท่อใต้ดินอย่างรวดเร็ว (มีโบนัสเมื่อวางใกล้คลองหรือบ่อพักน้ำ)',
    engineeringPrinciple: 'การระบายน้ำแบบแรงโน้มถ่วง (Gravity Drainage)',
    accentHex: '#0284c7',
  },
  water_pump: {
    id: 'water_pump',
    name: 'เครื่องสูบน้ำ',
    shortName: 'เครื่องสูบน้ำ',
    cost: 260,
    drainRate: 0.48,
    radius: 2,
    allowedOn: ['road', 'road_cross', 'sidewalk', 'market', 'empty', 'park'],
    description: 'สูบน้ำท่วมขังปริมาณมากออกจากพื้นที่ลุ่มต่ำได้ทันที ครอบคลุมพื้นที่รอบข้าง 2 ช่อง',
    engineeringPrinciple: 'การเพิ่มพลังงานกลด้วยแรงดัน (Mechanical Pumping)',
    accentHex: '#d97706',
  },
  retention_basin: {
    id: 'retention_basin',
    name: 'บ่อพักน้ำ',
    shortName: 'บ่อพักน้ำ',
    cost: 300,
    drainRate: 0.34,
    radius: 2,
    allowedOn: ['empty', 'park', 'sidewalk', 'market'],
    description: 'รองรับและกักเก็บน้ำส่วนเกินชั่วคราว ช่วยลดระดับน้ำบนถนนข้างเคียงในช่วงฝนตกหนัก',
    engineeringPrinciple: 'การหน่วงน้ำชั่วคราว (Detention & Retention)',
    accentHex: '#0891b2',
  },
  permeable_road: {
    id: 'permeable_road',
    name: 'ถนนคอนกรีตซึมน้ำ',
    shortName: 'ถนนซึมน้ำ',
    cost: 180,
    drainRate: 0.19,
    radius: 1,
    allowedOn: ['road', 'road_cross', 'market', 'sidewalk'],
    description: 'ผิวถนนมีรูพรุนช่วยให้น้ำฝนซึมลงชั้นดินใต้ถนนโดยตรง ลดน้ำท่วมขังผิวทาง',
    engineeringPrinciple: 'การซึมผ่านสู่ชั้นดิน (Permeable Infiltration)',
    accentHex: '#64748b',
  },
  drainage_canal: {
    id: 'drainage_canal',
    name: 'ระบบคลองระบายน้ำ',
    shortName: 'คลองระบายน้ำ',
    cost: 340,
    drainRate: 0.56,
    radius: 2,
    allowedOn: ['empty', 'park', 'sidewalk', 'canal_natural'],
    description: 'ขุดคลองคอนกรีตเปิดทางน้ำไหลออกจากเขตเมือง เพิ่มประสิทธิภาพสูงสุดให้ท่อและเครื่องสูบน้ำใกล้เคียง',
    engineeringPrinciple: 'ทางน้ำเปิดความเร็วสูง (Open Channel Hydraulics)',
    accentHex: '#0369a1',
  },
  green_space: {
    id: 'green_space',
    name: 'พื้นที่สีเขียวสำหรับดูดซับน้ำ',
    shortName: 'พื้นที่สีเขียว',
    cost: 150,
    drainRate: 0.17,
    radius: 2,
    allowedOn: ['empty', 'park', 'sidewalk', 'market'],
    description: 'สวนซับน้ำ (Rain Garden) ช่วยชะลอและดูดซับน้ำฝนตามธรรมชาติอย่างยั่งยืน',
    engineeringPrinciple: 'โครงสร้างพื้นฐานสีเขียว (Nature-Based Solution)',
    accentHex: '#059669',
  },
};

export const STRUCTURE_ORDER: StructureType[] = [
  'drain_pipe',
  'water_pump',
  'retention_basin',
  'permeable_road',
  'drainage_canal',
  'green_space',
];

export interface GridTile {
  x: number;
  z: number;
  kind: TileKind;
  elevation: number; // terrain height in meters (road dips are lower)
  waterDepth: number; // meters (0..0.9)
  structure: StructureType | null;
  storedWater: number; // used for retention basin visual fill (0..1)
  roadDir?: 'x' | 'z' | 'cross';
  variant?: number; // building/house/stall style seed
  wasFlooded?: boolean; // tracked for flood-clearance +50 milestones
  clearedAwarded?: boolean;
}

export interface CarRoute {
  axis: 'x' | 'z';
  fixedIndex: number; // row z (if axis='x') or col x (if axis='z')
  laneOffset: number; // lateral offset inside lane
  direction: 1 | -1;
}

export interface LevelConfig {
  id: number;
  name: string;
  shortTitle: string;
  subtitle: string;
  description: string;
  gridSize: number;
  budget: number;
  timeLimit: number; // seconds
  rainRate: number; // m/sec base rainfall
  targetAvgCm: number; // target avg road water depth in cm
  targetMaxCm: number; // target peak road water depth in cm
  holdSeconds: number; // must keep road safe for N seconds to win
  stormIntensityLabel: string;
  lightning: boolean;
  skyColor: number;
  fogDensity: number;
  routes: CarRoute[];
  recommendedStructures: StructureType[];
  buildGrid: () => GridTile[][];
}

export interface LevelScoreRecord {
  levelId: number;
  levelName: string;
  passed: boolean;
  timeUsed: number;
  timeLimit: number;
  budgetSpent: number;
  budgetTotal: number;
  structuresBuilt: number;
  buildPoints: number; // 20 per system
  floodClearCount: number;
  floodClearPoints: number; // 50 per flood milestone cleared
  budgetBonus: number;
  levelClearPoints: number; // 100 on win
  totalLevelScore: number;
  finalAvgCm: number;
}

export interface LeaderboardEntry {
  playerName: string;
  totalScore: number;
  levelsPassed: number;
  completedAt: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  levelId: number;
  timeLeft: number;
  timeLimit: number;
  budget: number;
  budgetTotal: number;
  score: number;
  avgRoadCm: number;
  maxRoadCm: number;
  targetAvgCm: number;
  targetMaxCm: number;
  floodedRoadTiles: number;
  totalRoadTiles: number;
  holdProgress: number; // 0..1 toward victory hold
  structuresBuilt: number;
  floodClearCount: number;
  rainSurge: boolean;
  drainEfficiency: number; // 0..100 %
  hoveredTileInfo: {
    x: number;
    z: number;
    kind: TileKind;
    waterCm: number;
    structure: StructureType | null;
    canPlace: boolean;
    reason: string;
  } | null;
}

export interface SimulationEvent {
  type: 'build' | 'demolish' | 'flood_cleared' | 'surge' | 'win' | 'lose' | 'error';
  message: string;
  points?: number;
}
