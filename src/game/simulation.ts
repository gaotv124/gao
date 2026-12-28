import {
  GridTile,
  LevelConfig,
  LevelScoreRecord,
  STRUCTURE_SPECS,
  SimulationEvent,
  StructureType,
} from '../types/game';

export interface SimState {
  level: LevelConfig;
  grid: GridTile[][];
  budget: number;
  budgetTotal: number;
  timeLeft: number;
  elapsed: number;
  score: number;
  structuresBuilt: number;
  buildPoints: number;
  floodClearCount: number;
  floodClearPoints: number;
  holdTimer: number;
  rainSurge: boolean;
  surgeCooldown: number;
  avgRoadCm: number;
  maxRoadCm: number;
  floodedRoadTiles: number;
  totalRoadTiles: number;
  drainEfficiency: number;
  ended: boolean;
  won: boolean;
  milestoneHalfCleared: boolean;
  milestoneMostlyCleared: boolean;
  milestoneDryAwarded: boolean;
}

export function createSimState(level: LevelConfig): SimState {
  const grid = level.buildGrid();
  const state: SimState = {
    level,
    grid,
    budget: level.budget,
    budgetTotal: level.budget,
    timeLeft: level.timeLimit,
    elapsed: 0,
    score: 0,
    structuresBuilt: 0,
    buildPoints: 0,
    floodClearCount: 0,
    floodClearPoints: 0,
    holdTimer: 0,
    rainSurge: false,
    surgeCooldown: 24,
    avgRoadCm: 0,
    maxRoadCm: 0,
    floodedRoadTiles: 0,
    totalRoadTiles: 0,
    drainEfficiency: 0,
    ended: false,
    won: false,
    milestoneHalfCleared: false,
    milestoneMostlyCleared: false,
    milestoneDryAwarded: false,
  };
  recomputeMetrics(state);
  return state;
}

export function isRoadTile(tile: GridTile): boolean {
  return tile.kind === 'road' || tile.kind === 'road_cross';
}

export function canPlaceStructure(
  state: SimState,
  x: number,
  z: number,
  type: StructureType
): { ok: boolean; reason: string } {
  const size = state.level.gridSize;
  if (x < 0 || z < 0 || x >= size || z >= size) {
    return { ok: false, reason: 'อยู่นอกพื้นที่ก่อสร้าง' };
  }
  const tile = state.grid[z][x];
  const spec = STRUCTURE_SPECS[type];
  if (tile.structure) {
    return { ok: false, reason: 'มีสิ่งก่อสร้างในช่องนี้แล้ว' };
  }
  if (!spec.allowedOn.includes(tile.kind)) {
    return { ok: false, reason: 'ไม่สามารถวางบนพื้นที่ประเภทนี้ได้' };
  }
  if (state.budget < spec.cost) {
    return { ok: false, reason: `งบประมาณไม่พอ (ต้องใช้ ฿${spec.cost.toLocaleString()})` };
  }
  return { ok: true, reason: 'คลิกเพื่อก่อสร้าง' };
}

export function placeStructure(
  state: SimState,
  x: number,
  z: number,
  type: StructureType
): SimulationEvent {
  const check = canPlaceStructure(state, x, z, type);
  if (!check.ok) {
    return { type: 'error', message: check.reason };
  }
  const spec = STRUCTURE_SPECS[type];
  const tile = state.grid[z][x];
  tile.structure = type;
  if (type === 'drainage_canal') {
    tile.elevation = Math.min(tile.elevation, -0.22);
  }
  state.budget -= spec.cost;
  state.structuresBuilt += 1;
  state.buildPoints += 20;
  state.score += 20;

  return {
    type: 'build',
    message: `สร้าง${spec.shortName}สำเร็จ (+20 คะแนน)`,
    points: 20,
  };
}

export function demolishStructure(
  state: SimState,
  x: number,
  z: number
): SimulationEvent {
  const size = state.level.gridSize;
  if (x < 0 || z < 0 || x >= size || z >= size) {
    return { type: 'error', message: 'อยู่นอกพื้นที่' };
  }
  const tile = state.grid[z][x];
  if (!tile.structure) {
    return { type: 'error', message: 'ไม่มีสิ่งก่อสร้างให้รื้อถอน' };
  }
  const spec = STRUCTURE_SPECS[tile.structure];
  const refund = Math.round(spec.cost * 0.75);
  tile.structure = null;
  tile.storedWater = 0;
  state.budget += refund;
  if (state.structuresBuilt > 0) {
    state.structuresBuilt -= 1;
    state.buildPoints = Math.max(0, state.buildPoints - 20);
    state.score = Math.max(0, state.score - 20);
  }
  return {
    type: 'demolish',
    message: `รื้อถอน${spec.shortName} (คืนงบ ฿${refund.toLocaleString()})`,
  };
}

function hasNearby(
  grid: GridTile[][],
  size: number,
  cx: number,
  cz: number,
  radius: number,
  match: (t: GridTile) => boolean
): boolean {
  for (let dz = -radius; dz <= radius; dz++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
      if (match(grid[nz][nx])) return true;
    }
  }
  return false;
}

export function stepSimulation(state: SimState, dt: number): SimulationEvent[] {
  if (state.ended) return [];
  const events: SimulationEvent[] = [];
  const size = state.level.gridSize;
  const grid = state.grid;

  const clampedDt = Math.min(dt, 0.08);
  state.elapsed += clampedDt;
  state.timeLeft = Math.max(0, state.timeLeft - clampedDt);

  // Periodic monsoon rain surge on higher levels for dramatic pacing
  state.surgeCooldown -= clampedDt;
  if (state.surgeCooldown <= 0) {
    if (!state.rainSurge && state.level.id >= 2 && state.timeLeft > 22) {
      state.rainSurge = true;
      state.surgeCooldown = 9;
      events.push({
        type: 'surge',
        message: 'ฝนตกหนักระลอกใหม่กำลังมา! เร่งระบายน้ำบนถนน',
      });
    } else {
      state.rainSurge = false;
      state.surgeCooldown = 20;
    }
  }

  const rainMultiplier = state.rainSurge ? 1.55 : 1.0;
  const rainPerTile = state.level.rainRate * rainMultiplier * clampedDt;

  let totalInflow = 0;
  let totalRemoved = 0;

  // 1) Rainfall + natural soil infiltration
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const t = grid[z][x];
      if (t.kind === 'building' || t.kind === 'house') {
        // Roof runoff sheds slightly onto neighbors later, keep roof dry
        t.waterDepth = 0;
        continue;
      }
      t.waterDepth += rainPerTile;
      totalInflow += rainPerTile;

      // Baseline natural absorption
      if (t.kind === 'park') {
        const absorb = Math.min(t.waterDepth, 0.014 * clampedDt);
        t.waterDepth -= absorb;
        totalRemoved += absorb;
      } else if (t.kind === 'empty') {
        const absorb = Math.min(t.waterDepth, 0.008 * clampedDt);
        t.waterDepth -= absorb;
        totalRemoved += absorb;
      } else if (t.kind === 'canal_natural') {
        // Natural river/canal carries water out steadily
        if (t.waterDepth > 0.22) {
          const carry = Math.min(t.waterDepth - 0.16, 0.09 * clampedDt);
          t.waterDepth -= carry;
          totalRemoved += carry;
        }
      }
    }
  }

  // 2) Engineering structures drainage & synergies
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const t = grid[z][x];
      if (!t.structure) continue;
      const spec = STRUCTURE_SPECS[t.structure];

      // Synergy multiplier when connected to canals/basins
      let synergy = 1.0;
      if (t.structure === 'drain_pipe' || t.structure === 'water_pump') {
        const nearCanalOrBasin = hasNearby(
          grid,
          size,
          x,
          z,
          2,
          (n) =>
            n.structure === 'drainage_canal' ||
            n.structure === 'retention_basin' ||
            n.kind === 'canal_natural'
        );
        if (nearCanalOrBasin) synergy = 1.45;
      } else if (t.structure === 'drainage_canal') {
        const nearPipe = hasNearby(
          grid,
          size,
          x,
          z,
          2,
          (n) => n.structure === 'drain_pipe' || n.structure === 'water_pump'
        );
        if (nearPipe) synergy = 1.25;
      }

      const power = spec.drainRate * synergy * clampedDt;
      const r = spec.radius;

      // Apply drainage across radius with distance falloff
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = x + dx;
          const nz = z + dz;
          if (nx < 0 || nz < 0 || nx >= size || nz >= size) continue;
          const nt = grid[nz][nx];
          if (nt.kind === 'building' || nt.kind === 'house') continue;
          const dist = Math.hypot(dx, dz);
          if (dist > r + 0.35) continue;

          const falloff = dist === 0 ? 1.0 : Math.max(0.28, 1.0 - dist / (r + 1.0));
          // Pumps pull actively even from uphill; pipes/basins favor nearby road water
          const roadBoost = isRoadTile(nt) ? 1.2 : 1.0;
          const amount = Math.min(nt.waterDepth, power * falloff * roadBoost * 0.42);
          if (amount > 0) {
            nt.waterDepth -= amount;
            totalRemoved += amount;
            if (t.structure === 'retention_basin') {
              t.storedWater = Math.min(1, t.storedWater + amount * 0.9);
            }
          }
        }
      }

      // Retention basin slowly releases stored water into groundwater
      if (t.structure === 'retention_basin' && t.storedWater > 0) {
        t.storedWater = Math.max(0, t.storedWater - 0.025 * clampedDt);
      }
    }
  }

  // 3) Shallow-water cellular flow (water moves from higher surface head to lower neighbors)
  const deltaWater: number[][] = Array.from({ length: size }, () => Array(size).fill(0));
  const flowCoeff = Math.min(0.24, 1.4 * clampedDt);

  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const a = grid[z][x];
      if (a.waterDepth <= 0.004 || a.kind === 'building' || a.kind === 'house') continue;
      const headA = a.elevation + a.waterDepth;

      // Check 4 orthogonal neighbors
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (const [dx, dz] of dirs) {
        const nx = x + dx;
        const nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= size || nz >= size) {
          // Slight edge runoff out of map boundaries
          const edgeDrain = Math.min(a.waterDepth * 0.12, 0.015 * clampedDt);
          deltaWater[z][x] -= edgeDrain;
          totalRemoved += edgeDrain;
          continue;
        }
        const b = grid[nz][nx];
        if (b.kind === 'building' || b.kind === 'house') continue;
        const headB = b.elevation + b.waterDepth;
        if (headA > headB + 0.005) {
          const transfer = Math.min(a.waterDepth * 0.2, (headA - headB) * flowCoeff);
          deltaWater[z][x] -= transfer;
          deltaWater[nz][nx] += transfer;
        }
      }
    }
  }

  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const t = grid[z][x];
      if (t.kind === 'building' || t.kind === 'house') continue;
      t.waterDepth = Math.max(0, Math.min(0.85, t.waterDepth + deltaWater[z][x]));
    }
  }

  // Recompute road metrics
  recomputeMetrics(state);

  // Instant efficiency readout (0..100%)
  const ratio = totalInflow > 0 ? totalRemoved / (totalInflow * 1.35) : 1;
  const targetEff = Math.min(100, Math.max(0, ratio * 100));
  state.drainEfficiency = state.drainEfficiency * 0.92 + targetEff * 0.08;

  // Milestone: Flood clearance (+50 points per major milestone)
  const dryFraction =
    state.totalRoadTiles > 0
      ? (state.totalRoadTiles - state.floodedRoadTiles) / state.totalRoadTiles
      : 0;

  if (!state.milestoneHalfCleared && dryFraction >= 0.5 && state.structuresBuilt >= 1) {
    state.milestoneHalfCleared = true;
    state.floodClearCount += 1;
    state.floodClearPoints += 50;
    state.score += 50;
    events.push({
      type: 'flood_cleared',
      message: 'ลดพื้นที่น้ำท่วมถนนได้เกิน 50% (+50 คะแนน)',
      points: 50,
    });
  }
  if (!state.milestoneMostlyCleared && dryFraction >= 0.8 && state.structuresBuilt >= 1) {
    state.milestoneMostlyCleared = true;
    state.floodClearCount += 1;
    state.floodClearPoints += 50;
    state.score += 50;
    events.push({
      type: 'flood_cleared',
      message: 'แก้ไขปัญหาน้ำท่วมได้มากกว่า 80% (+50 คะแนน)',
      points: 50,
    });
  }
  if (
    !state.milestoneDryAwarded &&
    state.avgRoadCm <= state.level.targetAvgCm &&
    state.maxRoadCm <= state.level.targetMaxCm &&
    state.structuresBuilt >= 1
  ) {
    state.milestoneDryAwarded = true;
    state.floodClearCount += 1;
    state.floodClearPoints += 50;
    state.score += 50;
    events.push({
      type: 'flood_cleared',
      message: 'ระดับน้ำถนนปลอดภัยทุกจุดแล้ว! (+50 คะแนน)',
      points: 50,
    });
  }

  // Win condition: keep avg & peak road water under targets for holdSeconds
  const isSafe =
    state.avgRoadCm <= state.level.targetAvgCm &&
    state.maxRoadCm <= state.level.targetMaxCm &&
    state.structuresBuilt >= 1;

  if (isSafe) {
    state.holdTimer = Math.min(state.level.holdSeconds, state.holdTimer + clampedDt);
    if (state.holdTimer >= state.level.holdSeconds) {
      state.ended = true;
      state.won = true;
      const budgetBonus = computeBudgetBonus(state);
      state.score += 100 + budgetBonus;
      events.push({
        type: 'win',
        message: `ผ่าน${state.level.shortTitle}! (+100 และโบนัสงบประมาณ +${budgetBonus})`,
        points: 100 + budgetBonus,
      });
    }
  } else {
    state.holdTimer = Math.max(0, state.holdTimer - clampedDt * 0.7);
  }

  // Lose condition: timer ran out
  if (!state.ended && state.timeLeft <= 0) {
    state.ended = true;
    state.won = false;
    events.push({
      type: 'lose',
      message: 'หมดเวลาแล้ว! ถนนยังมีน้ำท่วมขังสูงกว่าเกณฑ์ปลอดภัย',
    });
  }

  return events;
}

export function recomputeMetrics(state: SimState): void {
  const size = state.level.gridSize;
  let sumCm = 0;
  let maxCm = 0;
  let roadCount = 0;
  let floodedCount = 0;
  const thresholdCm = Math.max(12, state.level.targetAvgCm + 2);

  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const t = state.grid[z][x];
      if (!isRoadTile(t)) continue;
      const cm = t.waterDepth * 100;
      sumCm += cm;
      if (cm > maxCm) maxCm = cm;
      roadCount += 1;
      if (cm > thresholdCm) floodedCount += 1;
    }
  }

  state.totalRoadTiles = roadCount;
  state.floodedRoadTiles = floodedCount;
  state.avgRoadCm = roadCount > 0 ? sumCm / roadCount : 0;
  state.maxRoadCm = maxCm;
}

export function computeBudgetBonus(state: SimState): number {
  if (!state.won) return 0;
  const ratio = state.budget / Math.max(1, state.budgetTotal);
  return Math.round(ratio * 120);
}

export function buildLevelRecord(state: SimState): LevelScoreRecord {
  const budgetBonus = computeBudgetBonus(state);
  const levelClearPoints = state.won ? 100 : 0;
  return {
    levelId: state.level.id,
    levelName: state.level.shortTitle,
    passed: state.won,
    timeUsed: Math.round(state.level.timeLimit - state.timeLeft),
    timeLimit: state.level.timeLimit,
    budgetSpent: state.budgetTotal - state.budget,
    budgetTotal: state.budgetTotal,
    structuresBuilt: state.structuresBuilt,
    buildPoints: state.buildPoints,
    floodClearCount: state.floodClearCount,
    floodClearPoints: state.floodClearPoints,
    budgetBonus,
    levelClearPoints,
    totalLevelScore: state.score,
    finalAvgCm: Math.round(state.avgRoadCm * 10) / 10,
  };
}
