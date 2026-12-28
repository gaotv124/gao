import { GridTile, LevelConfig, TileKind } from '../types/game';

function createTile(
  x: number,
  z: number,
  kind: TileKind,
  elevation: number,
  waterDepth = 0,
  roadDir?: 'x' | 'z' | 'cross',
  variant = 0
): GridTile {
  return {
    x,
    z,
    kind,
    elevation,
    waterDepth,
    structure: null,
    storedWater: 0,
    roadDir,
    variant,
    wasFlooded: waterDepth >= 0.14 && (kind === 'road' || kind === 'road_cross'),
    clearedAwarded: false,
  };
}

function seed(x: number, z: number, offset = 0): number {
  const n = Math.sin(x * 12.9898 + z * 78.233 + offset) * 43758.5453;
  return n - Math.floor(n);
}

// Level 1: แก้ไขปัญหาน้ำท่วมขังบนถนนทั่วไป
function buildLevel1(): GridTile[][] {
  const size = 10;
  const grid: GridTile[][] = [];
  for (let z = 0; z < size; z++) {
    const row: GridTile[] = [];
    for (let x = 0; x < size; x++) {
      let kind: TileKind = 'empty';
      let elev = 0.28;
      let water = 0.04;
      let dir: 'x' | 'z' | 'cross' | undefined;

      // Main horizontal 2-lane road in the center
      if (z === 4 || z === 5) {
        kind = 'road';
        dir = 'x';
        // Low dip in the middle where rainwater pools
        const dip = Math.max(0, 1 - Math.abs(x - 4.5) / 3.8);
        elev = 0.12 - dip * 0.11;
        water = 0.12 + dip * 0.22;
      } else if (z === 3 || z === 6) {
        kind = 'sidewalk';
        elev = 0.22;
        water = 0.06;
      } else if (z === 1 || z === 8) {
        // Simple houses & park along the road
        if (x === 1 || x === 2 || x === 7 || x === 8) {
          kind = 'house';
          elev = 0.34;
          water = 0.01;
        } else if (x === 4 || x === 5) {
          kind = 'park';
          elev = 0.24;
          water = 0.03;
        }
      } else if (z === 0 && x === 9) {
        kind = 'canal_natural';
        elev = -0.15;
        water = 0.2;
      } else if (z === 9 && x === 9) {
        kind = 'canal_natural';
        elev = -0.15;
        water = 0.2;
      } else if (z === 2 && (x === 0 || x === 9)) {
        kind = 'park';
        elev = 0.25;
      }

      row.push(createTile(x, z, kind, elev, water, dir, seed(x, z, 1)));
    }
    grid.push(row);
  }
  return grid;
}

// Level 2: สร้างท่อระบายน้ำในชุมชน
function buildLevel2(): GridTile[][] {
  const size = 10;
  const grid: GridTile[][] = [];
  for (let z = 0; z < size; z++) {
    const row: GridTile[] = [];
    for (let x = 0; x < size; x++) {
      let kind: TileKind = 'empty';
      let elev = 0.3;
      let water = 0.04;
      let dir: 'x' | 'z' | 'cross' | undefined;

      const isH = z === 4 || z === 5;
      const isV = x === 4 || x === 5;

      if (isH && isV) {
        kind = 'road_cross';
        dir = 'cross';
        elev = 0.0;
        water = 0.34;
      } else if (isH) {
        kind = 'road';
        dir = 'x';
        const dip = Math.max(0, 1 - Math.abs(x - 4.5) / 4.2);
        elev = 0.14 - dip * 0.12;
        water = 0.14 + dip * 0.2;
      } else if (isV) {
        kind = 'road';
        dir = 'z';
        const dip = Math.max(0, 1 - Math.abs(z - 4.5) / 4.2);
        elev = 0.14 - dip * 0.12;
        water = 0.14 + dip * 0.18;
      } else if (z === 3 || z === 6 || x === 3 || x === 6) {
        kind = 'sidewalk';
        elev = 0.22;
        water = 0.07;
      } else {
        // Community houses in all 4 quadrants
        if ((x === 1 || x === 2) && (z === 1 || z === 2)) {
          kind = 'house';
          elev = 0.36;
        } else if ((x === 7 || x === 8) && (z === 1 || z === 2)) {
          kind = z === 1 && x === 8 ? 'park' : 'house';
          elev = 0.34;
        } else if ((x === 1 || x === 2) && (z === 7 || z === 8)) {
          kind = 'house';
          elev = 0.36;
        } else if ((x === 7 || x === 8) && (z === 7 || z === 8)) {
          kind = x === 7 && z === 8 ? 'empty' : 'house';
          elev = 0.34;
        } else if (x === 9 && (z === 0 || z === 1 || z === 2)) {
          kind = 'canal_natural';
          elev = -0.18;
          water = 0.22;
        }
      }
      row.push(createTile(x, z, kind, elev, water, dir, seed(x, z, 2)));
    }
    grid.push(row);
  }
  return grid;
}

// Level 3: แก้ไขปัญหาน้ำท่วมบริเวณตลาด
function buildLevel3(): GridTile[][] {
  const size = 12;
  const grid: GridTile[][] = [];
  for (let z = 0; z < size; z++) {
    const row: GridTile[] = [];
    for (let x = 0; x < size; x++) {
      let kind: TileKind = 'empty';
      let elev = 0.28;
      let water = 0.05;
      let dir: 'x' | 'z' | 'cross' | undefined;

      const isH = z === 5 || z === 6;
      const isV = x === 2 || x === 9;

      if (isH && isV) {
        kind = 'road_cross';
        dir = 'cross';
        elev = 0.04;
        water = 0.32;
      } else if (isH) {
        kind = 'road';
        dir = 'x';
        const dip = Math.max(0, 1 - Math.abs(x - 5.5) / 5.0);
        elev = 0.13 - dip * 0.13;
        water = 0.15 + dip * 0.24;
      } else if (isV) {
        kind = 'road';
        dir = 'z';
        const dip = Math.max(0, 1 - Math.abs(z - 5.5) / 4.8);
        elev = 0.14 - dip * 0.11;
        water = 0.13 + dip * 0.18;
      } else if (z >= 2 && z <= 4 && x >= 4 && x <= 7) {
        // Bustling Thai market plaza
        kind = 'market';
        elev = 0.1;
        water = 0.22;
      } else if (z >= 7 && z <= 8 && x >= 4 && x <= 7) {
        kind = 'market';
        elev = 0.12;
        water = 0.18;
      } else if (z === 4 || z === 7 || x === 3 || x === 8) {
        kind = 'sidewalk';
        elev = 0.2;
        water = 0.08;
      } else if ((z === 0 || z === 1) && (x >= 3 && x <= 8)) {
        kind = x % 2 === 0 ? 'building' : 'house';
        elev = 0.36;
      } else if ((z === 10 || z === 11) && (x === 0 || x === 1 || x === 10 || x === 11)) {
        kind = 'house';
        elev = 0.35;
      } else if (x === 0 && z >= 2 && z <= 8) {
        kind = z === 4 || z === 5 ? 'park' : 'building';
        elev = 0.34;
      } else if (x === 11 && z >= 1 && z <= 9) {
        kind = z >= 3 && z <= 7 ? 'canal_natural' : 'empty';
        elev = z >= 3 && z <= 7 ? -0.2 : 0.24;
        water = z >= 3 && z <= 7 ? 0.25 : 0.04;
      } else if (z === 10 && x >= 4 && x <= 7) {
        kind = 'park';
        elev = 0.22;
      }

      row.push(createTile(x, z, kind, elev, water, dir, seed(x, z, 3)));
    }
    grid.push(row);
  }
  return grid;
}

// Level 4: รับมือกับฝนตกหนักในเขตเมือง
function buildLevel4(): GridTile[][] {
  const size = 12;
  const grid: GridTile[][] = [];
  for (let z = 0; z < size; z++) {
    const row: GridTile[] = [];
    for (let x = 0; x < size; x++) {
      let kind: TileKind = 'empty';
      let elev = 0.3;
      let water = 0.06;
      let dir: 'x' | 'z' | 'cross' | undefined;

      const isH1 = z === 3 || z === 8;
      const isV1 = x === 3 || x === 8;
      const isCenterCross = isH1 && isV1;

      if (isCenterCross) {
        kind = 'road_cross';
        dir = 'cross';
        elev = -0.02;
        water = 0.38;
      } else if (isH1) {
        kind = 'road';
        dir = 'x';
        const dip = Math.max(0, 1 - Math.abs(x - 5.5) / 5.5);
        elev = 0.1 - dip * 0.1;
        water = 0.18 + dip * 0.22;
      } else if (isV1) {
        kind = 'road';
        dir = 'z';
        const dip = Math.max(0, 1 - Math.abs(z - 5.5) / 5.5);
        elev = 0.1 - dip * 0.1;
        water = 0.18 + dip * 0.2;
      } else if (x >= 4 && x <= 7 && z >= 4 && z <= 7) {
        // Central downtown block with plaza
        if ((x === 5 || x === 6) && (z === 5 || z === 6)) {
          kind = 'park';
          elev = 0.16;
          water = 0.14;
        } else {
          kind = (x + z) % 2 === 0 ? 'building' : 'sidewalk';
          elev = kind === 'building' ? 0.42 : 0.2;
          water = kind === 'building' ? 0 : 0.1;
        }
      } else if (x <= 1 && z <= 1) {
        kind = 'building';
        elev = 0.42;
      } else if (x >= 10 && z <= 1) {
        kind = 'building';
        elev = 0.42;
      } else if (x <= 1 && z >= 10) {
        kind = 'building';
        elev = 0.4;
      } else if (x >= 10 && z >= 10) {
        kind = 'canal_natural';
        elev = -0.22;
        water = 0.28;
      } else if (z === 2 || z === 4 || z === 7 || z === 9) {
        kind = 'sidewalk';
        elev = 0.22;
        water = 0.08;
      } else if (x === 1 && (z === 5 || z === 6)) {
        kind = 'building';
        elev = 0.4;
      } else if (x === 10 && (z === 5 || z === 6)) {
        kind = 'market';
        elev = 0.16;
        water = 0.18;
      }

      row.push(createTile(x, z, kind, elev, water, dir, seed(x, z, 4)));
    }
    grid.push(row);
  }
  return grid;
}

// Level 5: สร้างระบบป้องกันน้ำท่วมทั้งเมือง
function buildLevel5(): GridTile[][] {
  const size = 14;
  const grid: GridTile[][] = [];
  for (let z = 0; z < size; z++) {
    const row: GridTile[] = [];
    for (let x = 0; x < size; x++) {
      let kind: TileKind = 'empty';
      let elev = 0.3;
      let water = 0.07;
      let dir: 'x' | 'z' | 'cross' | undefined;

      const isH = z === 3 || z === 6 || z === 7 || z === 10;
      const isV = x === 3 || x === 10;
      const isCross = isH && isV;

      if (isCross) {
        kind = 'road_cross';
        dir = 'cross';
        elev = -0.04;
        water = 0.42;
      } else if (isH) {
        kind = 'road';
        dir = 'x';
        const dip = Math.max(0, 1 - Math.abs(x - 6.5) / 6.0);
        elev = 0.08 - dip * 0.12;
        water = 0.2 + dip * 0.24;
      } else if (isV) {
        kind = 'road';
        dir = 'z';
        const dip = Math.max(0, 1 - Math.abs(z - 6.5) / 6.0);
        elev = 0.08 - dip * 0.12;
        water = 0.2 + dip * 0.2;
      } else if (x === 13 && z >= 2 && z <= 11) {
        // City perimeter drainage canal basin on the east
        kind = 'canal_natural';
        elev = -0.25;
        water = 0.32;
      } else if (z === 0 && x >= 1 && x <= 12) {
        kind = x % 3 === 0 ? 'park' : 'building';
        elev = kind === 'building' ? 0.44 : 0.24;
      } else if (z === 13 && x >= 1 && x <= 11) {
        kind = x % 2 === 0 ? 'house' : 'building';
        elev = 0.4;
      } else if (x >= 5 && x <= 8 && (z === 4 || z === 5)) {
        kind = x === 6 || x === 7 ? 'market' : 'building';
        elev = kind === 'market' ? 0.12 : 0.42;
        water = kind === 'market' ? 0.22 : 0;
      } else if (x >= 5 && x <= 8 && (z === 8 || z === 9)) {
        kind = x === 5 || x === 8 ? 'building' : 'empty';
        elev = kind === 'building' ? 0.42 : 0.2;
        water = kind === 'building' ? 0 : 0.12;
      } else if ((x === 0 || x === 1) && (z === 4 || z === 5 || z === 8 || z === 9)) {
        kind = 'building';
        elev = 0.42;
      } else if (x === 11 && (z === 4 || z === 5 || z === 8 || z === 9)) {
        kind = 'sidewalk';
        elev = 0.2;
      } else if (x === 2 || x === 4 || x === 9 || z === 2 || z === 11) {
        kind = 'sidewalk';
        elev = 0.22;
      } else if (x === 1 && (z === 1 || z === 12)) {
        kind = 'house';
        elev = 0.36;
      } else if (x === 12 && (z === 4 || z === 5 || z === 8 || z === 9)) {
        kind = 'park';
        elev = 0.2;
      }

      row.push(createTile(x, z, kind, elev, water, dir, seed(x, z, 5)));
    }
    grid.push(row);
  }
  return grid;
}

export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    name: 'เลเวล 1: แก้ไขปัญหาน้ำท่วมขังบนถนนทั่วไป',
    shortTitle: 'ถนนทั่วไป',
    subtitle: 'ฝนตกหนักทำให้แอ่งถนนกลางทางเกิดน้ำท่วมขัง',
    description:
      'สำรวจจุดที่ถนนยุบตัวต่ำสุด จากนั้นวางท่อระบายน้ำ ถนนคอนกรีตซึมน้ำ หรือพื้นที่สีเขียวเพื่อลดระดับน้ำให้ต่ำกว่า 12 ซม.',
    gridSize: 10,
    budget: 900,
    timeLimit: 110,
    rainRate: 0.009,
    targetAvgCm: 10,
    targetMaxCm: 16,
    holdSeconds: 3,
    stormIntensityLabel: 'ฝนตกหนักปานกลาง',
    lightning: false,
    skyColor: 0x7b93ab,
    fogDensity: 0.011,
    routes: [
      { axis: 'x', fixedIndex: 4, laneOffset: 0.1, direction: 1 },
      { axis: 'x', fixedIndex: 5, laneOffset: -0.1, direction: -1 },
    ],
    recommendedStructures: ['drain_pipe', 'permeable_road', 'green_space'],
    buildGrid: buildLevel1,
  },
  {
    id: 2,
    name: 'เลเวล 2: สร้างท่อระบายน้ำในชุมชน',
    shortTitle: 'ชุมชนที่อยู่อาศัย',
    subtitle: 'ทางแยกกลางชุมชนน้ำท่วมขัง กระทบการสัญจรของชาวบ้าน',
    description:
      'ออกแบบระบบท่อระบายน้ำควบคู่กับบ่อพักน้ำหรือพื้นที่สีเขียวรอบทางแยก เพื่อดึงน้ำออกจากซอยบ้านเรือน',
    gridSize: 10,
    budget: 1250,
    timeLimit: 125,
    rainRate: 0.012,
    targetAvgCm: 10,
    targetMaxCm: 17,
    holdSeconds: 3.5,
    stormIntensityLabel: 'ฝนตกหนักต่อเนื่อง',
    lightning: false,
    skyColor: 0x6b829b,
    fogDensity: 0.012,
    routes: [
      { axis: 'x', fixedIndex: 4, laneOffset: 0.1, direction: 1 },
      { axis: 'x', fixedIndex: 5, laneOffset: -0.1, direction: -1 },
      { axis: 'z', fixedIndex: 4, laneOffset: -0.1, direction: -1 },
      { axis: 'z', fixedIndex: 5, laneOffset: 0.1, direction: 1 },
    ],
    recommendedStructures: ['drain_pipe', 'retention_basin', 'green_space'],
    buildGrid: buildLevel2,
  },
  {
    id: 3,
    name: 'เลเวล 3: แก้ไขปัญหาน้ำท่วมบริเวณตลาด',
    shortTitle: 'ย่านตลาดสด',
    subtitle: 'ลานตลาดและถนนสายหลักมีน้ำท่วมสูงจากการไหลบ่า',
    description:
      'ใช้เครื่องสูบน้ำร่วมกับท่อระบายน้ำและถนนซึมน้ำเพื่อกอบกู้ตลาดและถนนทั้งสองสายให้กลับมาระบายน้ำได้คล่องตัว',
    gridSize: 12,
    budget: 1650,
    timeLimit: 140,
    rainRate: 0.015,
    targetAvgCm: 11,
    targetMaxCm: 18,
    holdSeconds: 4,
    stormIntensityLabel: 'ฝนตกหนักมาก',
    lightning: false,
    skyColor: 0x5c738c,
    fogDensity: 0.012,
    routes: [
      { axis: 'x', fixedIndex: 5, laneOffset: 0.1, direction: 1 },
      { axis: 'x', fixedIndex: 6, laneOffset: -0.1, direction: -1 },
      { axis: 'z', fixedIndex: 2, laneOffset: 0, direction: 1 },
      { axis: 'z', fixedIndex: 9, laneOffset: 0, direction: -1 },
    ],
    recommendedStructures: ['water_pump', 'drain_pipe', 'permeable_road'],
    buildGrid: buildLevel3,
  },
  {
    id: 4,
    name: 'เลเวล 4: รับมือกับฝนตกหนักในเขตเมือง',
    shortTitle: 'เขตเมืองชั้นใน',
    subtitle: 'พายุฝนกระหน่ำใจกลางเมือง อาคารหนาแน่นและพื้นที่ซึมน้ำน้อย',
    description:
      'ผสานโครงสร้างสีเทา (เครื่องสูบน้ำ คลองระบายน้ำ ท่อ) และสีเขียว (สวนซับน้ำ) รอบสี่แยกใหญ่เพื่อรองรับพายุฝน',
    gridSize: 12,
    budget: 2150,
    timeLimit: 155,
    rainRate: 0.018,
    targetAvgCm: 11,
    targetMaxCm: 19,
    holdSeconds: 4,
    stormIntensityLabel: 'พายุฝนฟ้าคะนอง',
    lightning: true,
    skyColor: 0x4b5f76,
    fogDensity: 0.013,
    routes: [
      { axis: 'x', fixedIndex: 3, laneOffset: 0, direction: 1 },
      { axis: 'x', fixedIndex: 8, laneOffset: 0, direction: -1 },
      { axis: 'z', fixedIndex: 3, laneOffset: 0, direction: 1 },
      { axis: 'z', fixedIndex: 8, laneOffset: 0, direction: -1 },
    ],
    recommendedStructures: ['drainage_canal', 'water_pump', 'retention_basin', 'drain_pipe'],
    buildGrid: buildLevel4,
  },
  {
    id: 5,
    name: 'เลเวล 5: สร้างระบบป้องกันน้ำท่วมทั้งเมือง',
    shortTitle: 'มหานครทั้งเมือง',
    subtitle: 'ภารกิจสุดท้าย! ฝนตกหนักระดับมรสุมครอบคลุมทุกถนนในเมือง',
    description:
      'วางแผนเชิงระบบครบทั้ง 6 อุปกรณ์ สร้างเครือข่ายคลอง ท่อ เครื่องสูบน้ำ บ่อพักน้ำ ถนนซึมน้ำ และพื้นที่สีเขียว เพื่อปกป้องทั้งเมือง',
    gridSize: 14,
    budget: 2950,
    timeLimit: 180,
    rainRate: 0.021,
    targetAvgCm: 12,
    targetMaxCm: 20,
    holdSeconds: 5,
    stormIntensityLabel: 'พายุมรสุมระดับรุนแรง',
    lightning: true,
    skyColor: 0x3d4f63,
    fogDensity: 0.012,
    routes: [
      { axis: 'x', fixedIndex: 3, laneOffset: 0, direction: 1 },
      { axis: 'x', fixedIndex: 6, laneOffset: 0.1, direction: 1 },
      { axis: 'x', fixedIndex: 7, laneOffset: -0.1, direction: -1 },
      { axis: 'x', fixedIndex: 10, laneOffset: 0, direction: -1 },
      { axis: 'z', fixedIndex: 3, laneOffset: 0, direction: 1 },
      { axis: 'z', fixedIndex: 10, laneOffset: 0, direction: -1 },
    ],
    recommendedStructures: [
      'drainage_canal',
      'water_pump',
      'retention_basin',
      'drain_pipe',
      'permeable_road',
      'green_space',
    ],
    buildGrid: buildLevel5,
  },
];
