import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Dimension, GameState, Position, Entity } from '../types';
import { HealthPanel, InventoryPanel, ShiftButton, EraLabel } from '../components/HUD';
import { Dialogue } from '../components/Dialogue';
import { Sword, Shield, Key } from 'lucide-react';
import confetti from 'canvas-confetti';
import { soundService } from './SoundService';

const TILE_SIZE = 50; // Visual tile size
const WORLD_SIZE = 20;

// Simple Maze Generation
const generateMaze = (size: number) => {
  const maze = Array(size).fill(0).map(() => Array(size).fill(1));
  const walk = (x: number, y: number) => {
    maze[y][x] = 0;
    const dirs = [[0, 2], [0, -2], [2, 0], [-2, 0]].sort(() => Math.random() - 0.5);
    for (const [dx, dy] of dirs) {
      const nx = x + dx, ny = y + dy;
      if (nx > 0 && nx < size - 1 && ny > 0 && ny < size - 1 && maze[ny][nx] === 1) {
        maze[y + dy / 2][x + dx / 2] = 0;
        walk(nx, ny);
      }
    }
  };
  walk(1, 1);
  return maze;
};

const MAZE_LAYOUT = generateMaze(WORLD_SIZE);

// Generate dimension-specific torches with coverage logic
const generateTorches = () => {
  const torches: Record<Dimension, Position[]> = { Past: [], Present: [], Future: [] };
  const dims: Dimension[] = ['Past', 'Present', 'Future'];
  
  // Find all walls
  const wallPositions: Position[] = [];
  for (let y = 0; y < WORLD_SIZE; y++) {
    for (let x = 0; x < WORLD_SIZE; x++) {
      if (MAZE_LAYOUT[y][x] === 1) wallPositions.push({ x, y });
    }
  }

  // Distribute torches to ensure coverage
  // We'll place a torch every few tiles and rotate dimensions
  let dimIdx = 0;
  for (let y = 0; y < WORLD_SIZE; y += 4) {
    for (let x = 0; x < WORLD_SIZE; x += 4) {
      // Find nearest wall to (x,y)
      let bestWall = wallPositions[0];
      let minDist = Infinity;
      wallPositions.forEach(w => {
        const d = Math.abs(w.x - x) + Math.abs(w.y - y);
        if (d < minDist) {
          minDist = d;
          bestWall = w;
        }
      });
      torches[dims[dimIdx]].push(bestWall);
      dimIdx = (dimIdx + 1) % dims.length;
    }
  }

  // Add some extra random torches
  wallPositions.forEach(w => {
    if (Math.random() < 0.05) {
      torches[dims[Math.floor(Math.random() * dims.length)]].push(w);
    }
  });

  return torches;
};

// Generate dimension-specific torches with coverage logic
const TORCH_MAP = (() => {
  const torches: Record<Dimension, Position[]> = { Past: [], Present: [], Future: [] };
  const dims: Dimension[] = ['Past', 'Present', 'Future'];
  const wallPositions: Position[] = [];
  for (let y = 0; y < WORLD_SIZE; y++) {
    for (let x = 0; x < WORLD_SIZE; x++) {
      if (MAZE_LAYOUT[y][x] === 1) wallPositions.push({ x, y });
    }
  }
  let dimIdx = 0;
  for (let y = 0; y < WORLD_SIZE; y += 4) {
    for (let x = 0; x < WORLD_SIZE; x += 4) {
      let bestWall = wallPositions[0];
      let minDist = Infinity;
      wallPositions.forEach(w => {
        const d = Math.abs(w.x - x) + Math.abs(w.y - y);
        if (d < minDist) {
          minDist = d;
          bestWall = w;
        }
      });
      torches[dims[dimIdx]].push(bestWall);
      dimIdx = (dimIdx + 1) % dims.length;
    }
  }
  wallPositions.forEach(w => {
    if (Math.random() < 0.05) {
      torches[dims[Math.floor(Math.random() * dims.length)]].push(w);
    }
  });
  return torches;
})();

// Secondary decor details (bones, rocks, debris)
const DECOR_MAP = (() => {
  const decor: {pos: Position, type: 'rock' | 'debris' | 'marking' | 'skull'}[] = [];
  for (let y = 0; y < WORLD_SIZE; y++) {
    for (let x = 0; x < WORLD_SIZE; x++) {
      if (MAZE_LAYOUT[y][x] === 0 && Math.random() < 0.08) {
        const types: Array<'rock' | 'debris' | 'marking' | 'skull'> = ['rock', 'debris', 'marking', 'skull'];
        decor.push({ pos: { x, y }, type: types[Math.floor(Math.random() * types.length)] });
      }
    }
  }
  return decor;
})();

interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  type?: 'dust' | 'wisp' | 'spark';
  driftOffset?: number;
}

const generateEntities = (): Entity[] => {
  const entities: Entity[] = [];
  const dimensions: Dimension[] = ['Past', 'Present', 'Future'];
  const keyNames = ['Chrono Key', 'Aether Key', 'Void Key', 'Ancient Key', 'Iron Key', 'Neon Key', 'Mossy Key'];

  // 7 Keys across dimensions - Ensure floor placement
  keyNames.forEach((name, i) => {
    let rx, ry;
    do {
      rx = Math.floor(Math.random() * WORLD_SIZE);
      ry = Math.floor(Math.random() * WORLD_SIZE);
    } while (MAZE_LAYOUT[ry][rx] === 1 || (rx === 1 && ry === 1) || entities.some(e => e.pos.x === rx && e.pos.y === ry));
    
    entities.push({ 
      id: `key${i}`, 
      type: 'item', 
      pos: { x: rx, y: ry }, 
      dimension: dimensions[i % dimensions.length], 
      name 
    });
  });

  // Shields - 1 per era
  dimensions.forEach(dim => {
    let rx, ry;
    do {
      rx = Math.floor(Math.random() * WORLD_SIZE);
      ry = Math.floor(Math.random() * WORLD_SIZE);
    } while (MAZE_LAYOUT[ry][rx] === 1 || (rx === 1 && ry === 1) || entities.some(e => e.pos.x === rx && e.pos.y === ry));
    entities.push({ id: `shield_${dim}`, type: 'item', pos: { x: rx, y: ry }, dimension: dim, name: 'Shield' });
  });

  // Sword - 1 in Present
  let srx, sry;
  do {
    srx = Math.floor(Math.random() * WORLD_SIZE);
    sry = Math.floor(Math.random() * WORLD_SIZE);
  } while (MAZE_LAYOUT[sry][srx] === 1 || (srx === 1 && sry === 1) || entities.some(e => e.pos.x === srx && e.pos.y === sry));
  entities.push({ id: `sword_Present`, type: 'item', pos: { x: srx, y: sry }, dimension: 'Present', name: 'Sword' });

  // Skeletons
  dimensions.forEach(dim => {
    for (let i = 0; i < 12; i++) {
      let rx, ry;
      do {
        rx = Math.floor(Math.random() * WORLD_SIZE);
        ry = Math.floor(Math.random() * WORLD_SIZE);
      } while (MAZE_LAYOUT[ry][rx] === 1 || (rx === 1 && ry === 1) || entities.some(e => e.pos.x === rx && e.pos.y === ry));
      entities.push({ id: `skel_${dim}_${i}`, type: 'npc', pos: { x: rx, y: ry }, dimension: dim, name: 'Skeleton' });
    }
  });

  return entities;
};

const eraLabels = {
  Past: 'МИНУЛЕ',
  Present: 'СЬОГОДЕННЯ',
  Future: 'МАЙБУТНЄ'
};

const OrnateBorder = () => (
  <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-xl">
    <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-[#fbc531]/60 rounded-tr-xl" />
    <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-[#fbc531]/60 rounded-tl-xl" />
    <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-[#fbc531]/60 rounded-br-xl" />
    <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-[#fbc531]/60 rounded-bl-xl" />
  </div>
);

export const GameEngine: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<GameState>({
    player: {
      id: 'player',
      type: 'player',
      pos: { x: 1, y: 1 },
      dimension: 'Present',
      health: 100,
      mana: 100,
      energy: 100,
    },
    currentDimension: 'Present',
    entities: generateEntities(),
    dialogue: "Зберіть усі 7 Хроно-ключів у трьох вимірах, щоб відкрити фінальну браму. Остерігайтеся скелетів!",
    inventory: [],
    keysCollected: 0,
    portalPos: null,
    shieldTime: 0,
    swordTime: 0,
    isWin: false,
    isGameOver: false,
  });

  const [isTransitioning, setIsTransitioning] = useState(false);
  const [showEra, setShowEra] = useState(false);
  const [combatPos, setCombatPos] = useState<Position | null>(null);
  const [portalAppearanceTime, setPortalAppearanceTime] = useState<number | null>(null);
  const [combatFrame, setCombatFrame] = useState(0);
  const [frame, setFrame] = useState(0);
  const [shake, setShake] = useState(0);
  const [lastStepTime, setLastStepTime] = useState(0);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [screenSize, setScreenSize] = useState({ width: window.innerWidth, height: window.innerHeight });

  const moveQueueRef = useRef<{ dx: number, dy: number } | null>(null);
  const lastMoveTimeRef = useRef<number>(0);
  const latestMovePlayer = useRef<(dx: number, dy: number) => void>(() => {});
  const MOVE_COOLDOWN = 180;

  // Window resize listener
  useEffect(() => {
    const handleResize = () => setScreenSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isHorizontal = screenSize.width > screenSize.height;

  // Tickers and Updates
  useEffect(() => {
    const ticker = setInterval(() => {
      setShake(s => Math.max(0, s - 2));
      setParticles(prev => prev.map(p => ({
        ...p,
        x: p.x + p.vx,
        y: p.y + p.vy,
        life: p.life - 16
      })).filter(p => p.life > 0));

      // Process input queue
      if (moveQueueRef.current && Date.now() - lastMoveTimeRef.current >= MOVE_COOLDOWN) {
        const { dx, dy } = moveQueueRef.current;
        moveQueueRef.current = null;
        lastMoveTimeRef.current = Date.now();
        soundService.playMove();
        latestMovePlayer.current(dx, dy);
      }
    }, 16);
    return () => clearInterval(ticker);
  }, []);

  // Ambient Atmosphere (Dust & Wisps)
  useEffect(() => {
    const ambientInterval = setInterval(() => {
      const { currentDimension } = state;
      const isPast = currentDimension === 'Past';
      const isFuture = currentDimension === 'Future';
      
      // Spawn Dust
      if (Math.random() < (isPast ? 0.4 : 0.2)) {
        const newParticle: Particle = {
          id: Math.random(),
          x: Math.random() * WORLD_SIZE * TILE_SIZE,
          y: Math.random() * WORLD_SIZE * TILE_SIZE,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          life: 3000 + Math.random() * 3000,
          maxLife: 6000,
          color: isPast ? 'rgba(251, 197, 49, 0.15)' : 'rgba(255, 255, 255, 0.08)',
          size: 1 + Math.random() * 1.5,
          type: 'dust'
        };
        setParticles(p => [...p, newParticle]);
      }

      // Spawn Magical Wisps (Special Dimensions)
      if ((isPast || isFuture) && Math.random() < 0.05) {
        const newWisp: Particle = {
          id: Math.random(),
          x: Math.random() * WORLD_SIZE * TILE_SIZE,
          y: Math.random() * WORLD_SIZE * TILE_SIZE,
          vx: (Math.random() - 0.5) * 0.1,
          vy: - (0.2 + Math.random() * 0.3), // Float upwards
          life: 5000 + Math.random() * 5000,
          maxLife: 10000,
          color: isPast ? 'rgba(251, 197, 49, 0.3)' : 'rgba(84, 160, 255, 0.3)',
          size: 4 + Math.random() * 6,
          type: 'wisp',
          driftOffset: Math.random() * Math.PI * 2
        };
        setParticles(p => [...p, newWisp]);
      }
    }, 150);
    return () => clearInterval(ambientInterval);
  }, [state.currentDimension]);

  // Power-up tickers
  useEffect(() => {
    const ticker = setInterval(() => {
      setState(s => ({
        ...s,
        shieldTime: Math.max(0, s.shieldTime - 1),
        swordTime: Math.max(0, s.swordTime - 1)
      }));
    }, 1000);
    return () => clearInterval(ticker);
  }, []);

  // Animation frame
  useEffect(() => {
    const timer = setInterval(() => setFrame(f => (f + 1) % 8), 150);
    return () => clearInterval(timer);
  }, []);

  // Combat animation timer
  useEffect(() => {
    if (combatPos) {
      const timer = setInterval(() => {
        setCombatFrame(f => {
          if (f >= 5) {
            setCombatPos(null);
            return 0;
          }
          return f + 1;
        });
      }, 50);
      return () => clearInterval(timer);
    }
  }, [combatPos]);

  const movePlayer = (dx: number, dy: number) => {
    if (state.dialogue || state.isWin || state.isGameOver || isTransitioning) return;
    
    setLastStepTime(Date.now());

    setState(s => {
      const newPos = { x: s.player.pos.x + dx, y: s.player.pos.y + dy };
      if (newPos.x < 0 || newPos.x >= WORLD_SIZE || newPos.y < 0 || newPos.y >= WORLD_SIZE || MAZE_LAYOUT[newPos.y][newPos.x] === 1) return s;
      
      // Check Portal
      if (s.portalPos && newPos.x === s.portalPos.x && newPos.y === s.portalPos.y) {
        return { ...s, isWin: true, player: { ...s.player, pos: newPos } };
      }

      const interaction = s.entities.find(e => e.pos.x === newPos.x && e.pos.y === newPos.y && e.dimension === s.currentDimension);
      if (interaction) {
        if (interaction.type === 'npc') {
          // Check power-ups
          if (s.swordTime > 0) {
            // Kill skeleton
            soundService.playCombat();
            setCombatPos({ ...newPos });
            setCombatFrame(0);
            setShake(10);
            return {
              ...s,
              entities: s.entities.filter(ent => ent.id !== interaction.id)
            };
          }
          if (s.shieldTime > 0) {
            // Pass through - allow move without damage
            return { ...s, player: { ...s.player, pos: newPos } }; 
          }

          soundService.playCombat();
          setCombatPos({ ...newPos });
          setCombatFrame(0);
          setShake(20);
          const newHealth = Math.max(0, s.player.health - 20);
          return { 
            ...s, 
            player: { ...s.player, health: newHealth }, 
            entities: s.entities.filter(ent => ent.id !== interaction.id),
            isGameOver: newHealth <= 0
          };
        }
        if (interaction.type === 'item') {
          soundService.playKey();
          
          if (interaction.name === 'Shield') {
            confetti();
            return {
              ...s,
              shieldTime: 10,
              entities: s.entities.filter(ent => ent.id !== interaction.id),
              dialogue: "ЗАХИСНИЙ ЩИТ АКТИВОВАНО! (10 секунд)"
            };
          }

          if (interaction.name === 'Sword') {
            confetti();
            return {
              ...s,
              swordTime: 10,
              entities: s.entities.filter(ent => ent.id !== interaction.id),
              dialogue: "МАГІЧНИЙ МЕЧ АКТИВОВАНО! (10 секунд)"
            };
          }

          // Chrono-Key Sparks
          const bursts = 15;
          const newSparks: Particle[] = [];
          for (let i = 0; i < bursts; i++) {
            newSparks.push({
              id: Math.random(),
              x: interaction.pos.x * TILE_SIZE + TILE_SIZE / 2,
              y: interaction.pos.y * TILE_SIZE + TILE_SIZE / 2,
              vx: (Math.random() - 0.5) * 5,
              vy: (Math.random() - 0.5) * 5,
              life: 500 + Math.random() * 500,
              maxLife: 1000,
              color: '#fbc531',
              size: 3 + Math.random() * 3
            });
          }
          setParticles(p => [...p, ...newSparks]);

          confetti();
          const newKeys = s.keysCollected + 1;
          
          let portalPos = s.portalPos;
          let dialogue = `Ви знайшли: ${interaction.name}! (${newKeys}/7)`;
          
          if (newKeys === 7) {
            // Generate Portal
            let rx, ry;
            do {
              rx = Math.floor(Math.random() * WORLD_SIZE);
              ry = Math.floor(Math.random() * WORLD_SIZE);
            } while (MAZE_LAYOUT[ry][rx] === 1 || (rx === newPos.x && ry === newPos.y));
            portalPos = { x: rx, y: ry };
            setPortalAppearanceTime(Date.now());
            soundService.playPortal();
            dialogue = null; // Removed portal opening dialogue per request
          }

          return { 
            ...s, 
            keysCollected: newKeys,
            portalPos,
            inventory: [...s.inventory, interaction.name!], 
            entities: s.entities.filter(ent => ent.id !== interaction.id), 
            dialogue 
          };
        }
      }
      return { ...s, player: { ...s.player, pos: newPos } };
    });
  };

  latestMovePlayer.current = movePlayer;

  // NPC Random Movement
  useEffect(() => {
    const moveNPCs = setInterval(() => {
      setState(s => {
        if (s.isWin || s.isGameOver) return s;
        const newEntities = s.entities.map(ent => {
          if (ent.type !== 'npc') return ent;
          const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
          const dir = dirs[Math.floor(Math.random() * dirs.length)];
          const nextPos = { x: ent.pos.x + dir[0], y: ent.pos.y + dir[1] };
          
          if (nextPos.x >= 0 && nextPos.x < WORLD_SIZE && nextPos.y >= 0 && nextPos.y < WORLD_SIZE && MAZE_LAYOUT[nextPos.y][nextPos.x] === 0) {
            if (nextPos.x === s.player.pos.x && nextPos.y === s.player.pos.y && ent.dimension === s.currentDimension) {
              if (s.shieldTime > 0) return ent; // Shielded - NPC can't hit player
              soundService.playCombat();
              setCombatPos({ ...nextPos });
              setCombatFrame(0);
              return { ...ent, id: 'DELETED' };
            }
            return { ...ent, pos: nextPos };
          }
          return ent;
        }).filter(e => e.id !== 'DELETED');
        
        const hitCount = s.entities.length - newEntities.length;
        if (hitCount > 0) {
          const newHealth = Math.max(0, s.player.health - 20);
          return { 
            ...s, 
            entities: newEntities, 
            player: { ...s.player, health: newHealth },
            isGameOver: newHealth <= 0
          };
        }
        return { ...s, entities: newEntities };
      });
    }, 1000);
    return () => clearInterval(moveNPCs);
  }, []);

  // Input handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (state.dialogue || state.isWin || state.isGameOver) {
        setState(s => ({ ...s, dialogue: null }));
        return;
      }
      
      const processKey = (dx: number, dy: number) => {
        const now = Date.now();
        if (now - lastMoveTimeRef.current >= MOVE_COOLDOWN) {
          moveQueueRef.current = null;
          lastMoveTimeRef.current = now;
          soundService.playMove();
          latestMovePlayer.current(dx, dy);
        } else {
          moveQueueRef.current = { dx, dy };
        }
      };

      switch (e.key) {
        case 'ArrowUp': case 'w': processKey(0, -1); break;
        case 'ArrowDown': case 's': processKey(0, 1); break;
        case 'ArrowLeft': case 'a': processKey(-1, 0); break;
        case 'ArrowRight': case 'd': processKey(1, 0); break;
        case ' ': shiftDimension(); break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.dialogue, state.currentDimension, state.isWin, state.isGameOver, isTransitioning]);

  const shiftDimension = () => {
    if (isTransitioning || state.isWin || state.isGameOver) return;
    soundService.playShift();
    setIsTransitioning(true);
    const dimensions: Dimension[] = ['Past', 'Present', 'Future'];
    const nextDim = dimensions[(dimensions.indexOf(state.currentDimension) + 1) % dimensions.length];
    setTimeout(() => {
      setState(s => ({ ...s, currentDimension: nextDim }));
      setShowEra(true);
      setTimeout(() => setShowEra(false), 2000);
      setIsTransitioning(false);
    }, 400);
  };

  const handleTouch = (e: React.MouseEvent | React.TouchEvent) => {
    if (state.dialogue || state.isWin || state.isGameOver) {
      setState(s => ({ ...s, dialogue: null }));
      return;
    }
    if (isTransitioning) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? (e as React.TouchEvent).touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? (e as React.TouchEvent).touches[0].clientY : (e as React.MouseEvent).clientY;

    const tapX = (clientX - rect.left) * (canvas.width / rect.width);
    const tapY = (clientY - rect.top) * (canvas.height / rect.height);

    const playerPX = state.player.pos.x * TILE_SIZE + TILE_SIZE / 2;
    const playerPY = state.player.pos.y * TILE_SIZE + TILE_SIZE / 2;

    const dx = tapX - playerPX;
    const dy = tapY - playerPY;

    const processTouch = (dx: number, dy: number) => {
      const now = Date.now();
      if (now - lastMoveTimeRef.current >= MOVE_COOLDOWN) {
        moveQueueRef.current = null;
        lastMoveTimeRef.current = now;
        soundService.playMove();
        movePlayer(dx, dy);
      } else {
        moveQueueRef.current = { dx, dy };
      }
    };

    // Movement: One tap = one step (removed 200px limit)
    if (Math.abs(dx) > Math.abs(dy)) {
      if (Math.abs(dx) > 10) { // Small deadzone
        processTouch(dx > 0 ? 1 : -1, 0);
      }
    } else {
      if (Math.abs(dy) > 10) { // Small deadzone
        processTouch(0, dy > 0 ? 1 : -1);
      }
    }
  };

  // Rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let animationFrameId: number;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;

      ctx.save();
      if (shake > 0) {
        const sx = (Math.random() - 0.5) * shake;
        const sy = (Math.random() - 0.5) * shake;
        ctx.translate(sx, sy);
      }

      const dimThemes = {
        Past: { floor: '#4b6584', wall: '#778ca3', wallSecondary: '#a5b1c2', moss: '#26de81', accent: '#f7b731' },
        Present: { floor: '#353b48', wall: '#2f3640', wallSecondary: '#1e272e', moss: '#4cd137', accent: '#718093' },
        Future: { floor: '#1e272e', wall: '#151b21', wallSecondary: '#0a0d10', moss: '#0984e3', accent: '#00cec9' },
      };
      const theme = dimThemes[state.currentDimension];

      // Helper to get brightness at a position (Past: light, Present: med, Future: dark)
      const getBrightness = (tx: number, ty: number) => {
        const ambientMap = { Past: 0.7, Present: 0.55, Future: 0.25 };
        let maxBrightness = ambientMap[state.currentDimension]; 
        const currentTorches = TORCH_MAP[state.currentDimension];
        currentTorches.forEach(torch => {
          const dist = Math.sqrt(Math.pow(tx - torch.x, 2) + Math.pow(ty - torch.y, 2));
          if (dist < 6) {
            const b = Math.max(0, 1 - dist / 6);
            if (b > maxBrightness) maxBrightness = b;
          }
        });
        return maxBrightness;
      };

      // Draw Tiles
      for (let y = 0; y < WORLD_SIZE; y++) {
        for (let x = 0; x < WORLD_SIZE; x++) {
          const px = x * TILE_SIZE;
          const py = y * TILE_SIZE;
          const brightness = getBrightness(x, y);

          if (MAZE_LAYOUT[y][x] === 1) {
            // Ornate stone wall
            ctx.fillStyle = theme.wallSecondary;
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            
            // Stone bricks pattern
            ctx.strokeStyle = 'rgba(0,0,0,0.4)';
            ctx.lineWidth = 1;
            // Draw 2 horizontal lines per tile
            ctx.beginPath();
            ctx.moveTo(px, py + TILE_SIZE/2); ctx.lineTo(px + TILE_SIZE, py + TILE_SIZE/2);
            // Draw vertical mortar (alternating)
            ctx.moveTo(px + TILE_SIZE/2, py); ctx.lineTo(px + TILE_SIZE/2, py + TILE_SIZE/2);
            ctx.moveTo(px + TILE_SIZE/4, py + TILE_SIZE/2); ctx.lineTo(px + TILE_SIZE/4, py + TILE_SIZE);
            ctx.moveTo(px + 3*TILE_SIZE/4, py + TILE_SIZE/2); ctx.lineTo(px + 3*TILE_SIZE/4, py + TILE_SIZE);
            ctx.stroke();

            // Moss/Vines hanging from top
            if ((x * y) % 3 === 0) {
              ctx.fillStyle = theme.moss;
              ctx.fillRect(px + 4, py, 2, 10);
              ctx.fillRect(px + 2, py + 8, 8, 3);
            }
          } else {
            // Textured floor tile
            ctx.fillStyle = theme.floor;
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            
            // Subtle grit/texture
            ctx.fillStyle = 'rgba(255,255,255,0.03)';
            for(let i=0; i<3; i++) {
              ctx.fillRect(px + (x*y*i)%TILE_SIZE, py + (x+y+i)%TILE_SIZE, 2, 2);
            }

            // Floor Cracks
            if ((x * y * 3) % 13 === 0) {
              ctx.strokeStyle = 'rgba(0,0,0,0.15)';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(px + (x*7)%TILE_SIZE, py + (y*3)%TILE_SIZE);
              ctx.lineTo(px + (x*7+10)%TILE_SIZE, py + (y*3+15)%TILE_SIZE);
              ctx.stroke();
            }

            // Dirt patches
            if ((x + y * 7) % 23 === 0) {
              ctx.fillStyle = 'rgba(0,0,0,0.1)';
              ctx.beginPath();
              ctx.ellipse(px + TILE_SIZE/2, py + TILE_SIZE/2, 12, 6, x*y, 0, Math.PI * 2);
              ctx.fill();
            }

            // Small water puddle
            if ((x * y) % 17 === 0) {
              ctx.fillStyle = 'rgba(0, 206, 201, 0.2)';
              ctx.beginPath();
              ctx.ellipse(px + 25, py + 25, 10, 5, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            
            // Grass / Moss sprigs
            if ((x + y) % 11 === 0) {
              ctx.fillStyle = theme.moss;
              // Main patch
              ctx.fillRect(px + 10, py + 10, 4, 3);
              // Extra sprigs
              if ((x*y)%2 === 0) {
                ctx.fillRect(px + 15, py + 12, 2, 5);
                ctx.fillRect(px + 8, py + 15, 2, 4);
              }
            }

            // Secondary Random Decor
            const decoration = DECOR_MAP.find(d => d.pos.x === x && d.pos.y === y);
            if (decoration) {
              ctx.fillStyle = 'rgba(0,0,0,0.2)';
              if (decoration.type === 'rock') {
                ctx.fillRect(px + 10, py + 30, 8, 8);
              } else if (decoration.type === 'debris') {
                ctx.fillRect(px + 30, py + 15, 6, 4);
              } else if (decoration.type === 'skull') {
                ctx.fillStyle = '#ecf0f1';
                ctx.fillRect(px + 20, py + 20, 6, 6);
                ctx.fillStyle = 'black';
                ctx.fillRect(px + 21, py + 22, 1, 1);
                ctx.fillRect(px + 24, py + 22, 1, 1);
              } else if (decoration.type === 'marking') {
                ctx.strokeStyle = 'rgba(255,255,255,0.1)';
                ctx.beginPath();
                ctx.moveTo(px + 10, py + 10); ctx.lineTo(px + 40, py + 40);
                ctx.stroke();
              }
            }
          }

          // Apply darkness overlay
          ctx.fillStyle = `rgba(0, 0, 0, ${1 - brightness})`;
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

          // Torches (drawn on top of darkness)
          const isTorch = TORCH_MAP[state.currentDimension].some(t => t.x === x && t.y === y);
          if (isTorch) {
            const tx = px + TILE_SIZE / 2;
            const ty = py + TILE_SIZE / 2;
            // Torch stick
            ctx.fillStyle = '#5d4037';
            ctx.fillRect(tx - 2, ty, 4, 8);
            // Animated Flame
            const flameOffset = Math.sin(Date.now() / 100) * 2;
            ctx.fillStyle = frame % 2 === 0 ? '#ff9f43' : '#ff4757';
            ctx.beginPath();
            ctx.arc(tx, ty - 4 + flameOffset, 4, 0, Math.PI * 2);
            ctx.fill();
            // Glow
            const grad = ctx.createRadialGradient(tx, ty - 4, 0, tx, ty - 4, 40);
            grad.addColorStop(0, 'rgba(255, 159, 67, 0.3)');
            grad.addColorStop(1, 'rgba(255, 159, 67, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(tx - 40, ty - 44, 80, 80);
          }
        }
      }

      // Entities
      state.entities.forEach(ent => {
        if (ent.dimension !== state.currentDimension) return;
        const ex = ent.pos.x * TILE_SIZE + TILE_SIZE / 2;
        const ey = ent.pos.y * TILE_SIZE + TILE_SIZE / 2;
        const brightness = ent.type === 'item' ? 1 : getBrightness(ent.pos.x, ent.pos.y);

        ctx.save();
        ctx.globalAlpha = brightness;

        if (ent.type === 'npc') {
          // Skeleton
          ctx.fillStyle = '#ecf0f1';
          // Head
          ctx.fillRect(ex - 6, ey - 12, 12, 12);
          // Eyes
          ctx.fillStyle = '#2c3e50';
          ctx.fillRect(ex - 4, ey - 8, 2, 2);
          ctx.fillRect(ex + 2, ey - 8, 2, 2);
          // Body
          ctx.fillStyle = '#ecf0f1';
          ctx.fillRect(ex - 2, ey, 4, 10);
          // Sword
          ctx.fillStyle = '#95a5a6';
          ctx.fillRect(ex + 4, ey, 2, 8);
        } else if (ent.type === 'item') {
          if (ent.name === 'Shield') {
            // Draw Shield Item
            ctx.fillStyle = '#3498db';
            ctx.beginPath();
            ctx.moveTo(ex - 6, ey - 8);
            ctx.lineTo(ex + 6, ey - 8);
            ctx.lineTo(ex + 6, ey);
            ctx.quadraticCurveTo(ex, ey + 10, ex - 6, ey);
            ctx.fill();
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else if (ent.name === 'Sword') {
            // Redesigned Sword Item (Distinct from keys)
            ctx.save();
            ctx.translate(ex, ey);
            ctx.rotate(-Math.PI / 4); // Diagonally placed
            // Blade
            ctx.fillStyle = '#dfe6e9';
            ctx.fillRect(-2, -14, 4, 18);
            // Cross guard
            ctx.fillStyle = '#f1c40f';
            ctx.fillRect(-6, 2, 12, 3);
            // Handle
            ctx.fillStyle = '#5d4037';
            ctx.fillRect(-2, 5, 4, 6);
            // Pommel
            ctx.fillStyle = '#f1c40f';
            ctx.beginPath();
            ctx.arc(0, 11, 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            // Key
            ctx.fillStyle = '#f1c40f';
            ctx.fillRect(ex - 4, ey - 6, 8, 4);
            ctx.fillRect(ex - 2, ey - 2, 4, 10);
            ctx.fillRect(ex + 2, ey + 4, 4, 2);
          }
          // Shine
          if (frame % 2 === 0) {
            ctx.fillStyle = 'white';
            ctx.fillRect(ex - 6, ey - 8, 2, 2);
          }
        }
        ctx.restore();

        // If dark, draw a shadow overlay for entities too
        if (ent.type !== 'item' && brightness < 1) {
          ctx.fillStyle = `rgba(0,0,0,${1 - brightness})`;
          ctx.fillRect(ex - 8, ey - 14, 16, 24);
        }
      });

      // Players
      const px = state.player.pos.x * TILE_SIZE + TILE_SIZE / 2;
      const py = state.player.pos.y * TILE_SIZE + TILE_SIZE / 2;
      
      const pBrightness = getBrightness(state.player.pos.x, state.player.pos.y);

      // Animation calculations
      const timeSinceStep = Date.now() - lastStepTime;
      const stepPulse = Math.max(0, 1 - timeSinceStep / 300);
      const squash = 1 - stepPulse * 0.2;
      const stretch = 1 + stepPulse * 0.1;
      const bounce = Math.sin(Date.now() / 150) * 2;

      ctx.save();
      ctx.globalAlpha = pBrightness;
      ctx.translate(px, py + bounce);
      ctx.scale(squash, stretch);
      ctx.translate(-px, -(py + bounce));

      // Ability Auras
      if (state.shieldTime > 0) {
        const pulse = Math.sin(Date.now() / 100) * 5;
        const grad = ctx.createRadialGradient(px, py + bounce, 10, px, py + bounce, 25 + pulse);
        grad.addColorStop(0, 'rgba(84, 160, 255, 0.4)');
        grad.addColorStop(1, 'rgba(84, 160, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py + bounce, 30 + pulse, 0, Math.PI * 2);
        ctx.fill();
        
        // Shield Ring
        ctx.strokeStyle = 'rgba(84, 160, 255, 0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.lineDashOffset = -Date.now() / 50;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (state.swordTime > 0) {
        const pulse = Math.cos(Date.now() / 80) * 4;
        const grad = ctx.createRadialGradient(px + 8, py + bounce, 5, px + 8, py + bounce, 20 + pulse);
        grad.addColorStop(0, 'rgba(231, 76, 60, 0.5)');
        grad.addColorStop(1, 'rgba(231, 76, 60, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px + 8, py + bounce, 20 + pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // Character (Female Hero)
      // Hair
      ctx.fillStyle = '#3d3d3d';
      ctx.fillRect(px - 8, py - 14 + bounce, 16, 10);
      // Face
      ctx.fillStyle = '#ffdbac';
      ctx.fillRect(px - 6, py - 10 + bounce, 12, 10);
      // Eyes
      ctx.fillStyle = '#2d3436';
      ctx.fillRect(px - 4, py - 6 + bounce, 2, 2);
      ctx.fillRect(px + 2, py - 6 + bounce, 2, 2);
      // Tunic
      ctx.fillStyle = '#0984e3';
      ctx.fillRect(px - 6, py + bounce, 12, 12);
      // Shield
      ctx.fillStyle = '#636e72';
      ctx.fillRect(px - 12, py + 2 + bounce, 8, 10);
      // Sword
      ctx.fillStyle = '#dfe6e9';
      ctx.fillRect(px + 6, py + bounce, 4, 12);
      
      ctx.restore();

      // Player shadow overlay
      if (pBrightness < 1) {
        ctx.fillStyle = `rgba(0,0,0,${1 - pBrightness})`;
        ctx.fillRect(px - 12, py - 14 + bounce, 24, 26);
      }

      // Portal (swirling vortex)
      if (state.portalPos) {
        const ptx = state.portalPos.x * TILE_SIZE + TILE_SIZE / 2;
        const pty = state.portalPos.y * TILE_SIZE + TILE_SIZE / 2;
        const portalFrame = frame % 8;
        
        let pScale = 1;
        let pOpacity = 1;
        let rayIntensity = 0;

        if (portalAppearanceTime) {
          const elapsed = (Date.now() - portalAppearanceTime) / 1000;
          if (elapsed < 2) {
            // Phase 1: Rays only (0-0.8s)
            if (elapsed < 0.8) {
              rayIntensity = elapsed / 0.8;
              pScale = 0;
            } else {
              // Phase 2: Portal grows (0.8-2s)
              rayIntensity = 1 - (elapsed - 0.8) / 1.2;
              pScale = (elapsed - 0.8) / 1.2;
            }
          }
        }

        ctx.save();
        ctx.translate(ptx, pty);

        // Grand Rays
        if (rayIntensity > 0) {
          const numRays = 12;
          ctx.save();
          ctx.rotate((Date.now() / 400));
          for (let i = 0; i < numRays; i++) {
            ctx.beginPath();
            ctx.moveTo(0, 0);
            const angle = (i / numRays) * Math.PI * 2;
            const length = TILE_SIZE * 2 * rayIntensity;
            ctx.lineTo(Math.cos(angle) * length, Math.sin(angle) * length);
            ctx.strokeStyle = `rgba(84, 160, 255, ${rayIntensity * 0.5})`;
            ctx.lineWidth = 2 + rayIntensity * 4;
            ctx.stroke();
          }
          ctx.restore();
        }

        if (pScale > 0) {
          ctx.scale(pScale, pScale);
          ctx.rotate((Date.now() / 200) % (Math.PI * 2));
          
          for (let i = 0; i < 3; i++) {
            const radius = (TILE_SIZE / 2) - (i * 8);
            const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
            grad.addColorStop(0, '#54a0ff');
            grad.addColorStop(0.5, '#2e86de');
            grad.addColorStop(1, 'transparent');
            
            ctx.beginPath();
            ctx.ellipse(0, 0, radius, radius * 0.6, (portalFrame * 45) * Math.PI / 180, 0, Math.PI * 2);
            ctx.fillStyle = grad;
            ctx.fill();
          }
          
          // Portal Core
          ctx.beginPath();
          ctx.arc(0, 0, 4 + Math.sin(Date.now() / 100) * 2, 0, Math.PI * 2);
          ctx.fillStyle = 'white';
          ctx.fill();
        }
        
        ctx.restore();
      }

      // Combat Animation (Sword Swing)
      if (combatPos) {
        const cx = combatPos.x * TILE_SIZE + TILE_SIZE / 2;
        const cy = combatPos.y * TILE_SIZE + TILE_SIZE / 2;
        
        ctx.save();
        ctx.translate(cx, cy);

        // Slash Arc
        ctx.beginPath();
        ctx.arc(0, 0, 20, (combatFrame * 30 - 30) * Math.PI / 180, (combatFrame * 30 + 30) * Math.PI / 180);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 - combatFrame / 10})`;
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.rotate((combatFrame * 30) * Math.PI / 180);
        
        // Sword blade (glowing if sword powerup active)
        ctx.fillStyle = state.swordTime > 0 ? '#ff7675' : '#dfe6e9';
        ctx.fillRect(-2, -20, 4, 15);
        if (state.swordTime > 0) {
          ctx.shadowBlur = 10;
          ctx.shadowColor = '#d63031';
        }
        
        // Hilt
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(-4, -5, 8, 2);
        
        // Flash effect
        ctx.beginPath();
        ctx.arc(0, -15, combatFrame * 5, 0, Math.PI * 2);
        ctx.fillStyle = state.swordTime > 0 ? `rgba(231, 76, 60, ${0.8 - combatFrame / 6})` : `rgba(255, 255, 255, ${1 - combatFrame / 6})`;
        ctx.fill();
        
        ctx.restore();
      }

      // Particles (Dust & Sparks & Wisps)
      particles.forEach(p => {
        const opacity = p.life / p.maxLife;
        ctx.globalAlpha = opacity;
        
        if (p.type === 'wisp') {
          // Drifting magical wisps
          ctx.save();
          const time = Date.now() / 1000;
          const driftX = Math.sin(time + (p.driftOffset || 0)) * 8;
          ctx.translate(p.x + driftX, p.y);
          const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
          grad.addColorStop(0, p.color);
          grad.addColorStop(1, 'transparent');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          // Standard dust or sparks
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x, p.y, p.size, p.size);
        }
      });
      ctx.globalAlpha = 1;

      ctx.restore(); // Context shake restore
      animationFrameId = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(animationFrameId);
  }, [state, frame, combatPos, combatFrame, shake, particles, lastStepTime]);

  return (
    <div className="fixed inset-0 bg-[#0a0a0a] overflow-hidden font-pixel">
      {/* 1% Global Margin Container */}
      <div className="absolute inset-[1%] flex flex-col md:flex-row gap-[2%] overflow-hidden">
        {/* Background Atmosphere */}
        <div className={`fixed inset-0 transition-opacity duration-1000 pointer-events-none ${state.currentDimension === 'Past' ? 'bg-orange-900/10' : state.currentDimension === 'Future' ? 'bg-blue-900/10' : 'bg-transparent'}`} />
        
        {/* Main Layout Orchestrator */}
        <div className={`flex w-full h-full ${isHorizontal ? 'flex-row' : 'flex-col'} items-center justify-center gap-[2%]`}>
          
          <div 
            className="relative flex-none aspect-square ring-4 ring-[#fbc531]/20 ring-offset-2 ring-offset-black rounded-2xl md:rounded-3xl border-[8px] md:border-[16px] border-[#2f3640] shadow-[0_20px_100px_rgba(0,0,0,1)] bg-[#1e272e]"
            style={{
              width: isHorizontal ? 'auto' : '100%',
              height: isHorizontal ? '100%' : 'auto',
              maxWidth: isHorizontal ? 'none' : 'min(100%, 100vw - 2%)',
              maxHeight: isHorizontal ? 'min(100%, 100vh - 2%)' : 'none'
            }}
          >
            {/* Dialogue (Centered in Game Area) */}
            <AnimatePresence>
              {state.dialogue && (
                <Dialogue text={state.dialogue} onComplete={() => setState(s => ({ ...s, dialogue: null }))} />
              )}
            </AnimatePresence>

            <motion.div
              initial={false}
              animate={{ 
                scale: isTransitioning ? [1, 1.05, 0.95, 1] : 1,
                filter: isTransitioning ? 'brightness(2) contrast(1.5) blur(2px)' : 'brightness(1) contrast(1) blur(0px)',
                x: isTransitioning ? [0, -5, 5, -5, 0] : 0
              }}
              transition={{ duration: 0.4 }}
              className="w-full h-full relative overflow-hidden"
            >
              <canvas 
                ref={canvasRef} 
                width={WORLD_SIZE * TILE_SIZE} 
                height={WORLD_SIZE * TILE_SIZE} 
                onMouseDown={handleTouch}
                onTouchStart={handleTouch}
                className="w-full h-full object-contain cursor-crosshair relative z-10" 
              />
              
              {/* Vignette Overlay */}
              <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_120px_rgba(0,0,0,0.7)] z-20" />
            </motion.div>
          </div>

          {/* Panels Stack (Responsive) */}
          <div className={`flex flex-col gap-4 ${isHorizontal ? 'h-full justify-start items-end flex-1 pr-2 pt-4' : 'w-full justify-center items-center pb-20'}`}>
            <div className="w-full max-w-sm flex flex-col gap-6">
              <HealthPanel health={state.player.health} />
              <InventoryPanel state={state} />
              <EraLabel dimension={state.currentDimension} labels={eraLabels} />
            </div>
          </div>
        </div>

        {/* Shift Button (Bottom Positioned) */}
        <div className={`absolute bottom-4 z-40 ${isHorizontal ? 'right-4' : 'left-1/2 -translate-x-1/2'}`}>
          <ShiftButton onShift={shiftDimension} />
        </div>
      </div>
      
      {/* Overlays */}
      {/* Screen Effects / Game States */}
      <AnimatePresence>
        {state.isGameOver && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
          >
            {/* YOU DIED logic remains same */}
            <div className="w-full flex flex-col items-center">
              <motion.div 
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ delay: 0.5, duration: 1 }}
                className="w-full h-[15vh] bg-black/80 flex items-center justify-center relative border-y border-red-900/30 shadow-[0_0_120px_rgba(220,38,38,0.2)]"
              >
                <motion.h1 
                  initial={{ scale: 1.1, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.8, duration: 2, ease: "easeOut" }}
                  className="text-6xl md:text-8xl lg:text-9xl text-red-700/90 drop-shadow-[0_0_30px_rgba(220,38,38,0.5)] uppercase tracking-[0.25em] font-serif font-normal"
                >
                  ТИ ПОМЕР
                </motion.h1>
              </motion.div>
              <button 
                onClick={() => window.location.reload()}
                className="mt-12 px-8 py-3 bg-transparent text-white/50 hover:text-white transition-all font-display text-sm md:text-base uppercase tracking-[0.3em] w-full max-w-xs border border-white/10 hover:border-white/30 backdrop-blur-sm"
              >
                ЩЕ СПРОБУЄШ?
              </button>
            </div>
          </motion.div>
        )}

        {state.isWin && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-hidden"
          >
            {/* Background Ambient Light */}
            <div className="absolute inset-0 pointer-events-none">
              <motion.div 
                animate={{ 
                  scale: [1, 1.2, 1],
                  opacity: [0.1, 0.2, 0.1]
                }}
                transition={{ repeat: Infinity, duration: 4 }}
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-yellow-500/10 rounded-full blur-[120px]"
              />
            </div>

            <div className="w-full max-w-2xl flex flex-col items-center z-10">
              {/* Victory Banner */}
              <motion.div
                initial={{ y: 50, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: "spring", damping: 15 }}
                className="relative bg-[#2f3640] border-4 border-[#fbc531] p-12 rounded-3xl shadow-[0_20px_100px_rgba(251,197,49,0.3)] w-full flex flex-col items-center"
              >
                <OrnateBorder />
                
                {/* Decorative Icons */}
                <div className="flex gap-4 mb-8">
                  {[Sword, Shield, Key].map((Icon, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ scale: 0, rotate: -45 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ delay: 0.5 + idx * 0.1, type: "spring" }}
                      className="bg-[#1e272e] p-3 border-2 border-[#fbc531]/30 rounded-xl text-[#fbc531]"
                    >
                      <Icon className="w-6 h-6" />
                    </motion.div>
                  ))}
                </div>

                <motion.h1 
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.3, duration: 0.8, ease: "easeOut" }}
                  className="text-5xl md:text-7xl text-[#fbc531] drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)] uppercase tracking-[0.2em] font-display font-black text-center mb-2"
                >
                  ПЕРЕМОГА
                </motion.h1>
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: "80%" }}
                  transition={{ delay: 0.6, duration: 1 }}
                  className="h-1 bg-gradient-to-r from-transparent via-[#fbc531] to-transparent mb-6"
                />
                <motion.p 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1.2 }}
                  className="text-[#f5f6fa]/80 font-display text-lg md:text-xl tracking-[0.2em] uppercase text-center"
                >
                  Лабіринт підкорено!
                </motion.p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.8 }}
                className="w-full flex justify-center mt-12"
              >
                <button 
                  onClick={() => window.location.reload()}
                  className="group relative px-12 py-5 bg-[#fbc531] text-black hover:bg-[#fbc531]/90 transition-all font-display text-xl uppercase tracking-[0.3em] rounded-xl shadow-[0_10px_40px_rgba(251,197,49,0.4)] font-bold overflow-hidden"
                >
                  <motion.div 
                    animate={{ x: ["-100%", "200%"] }}
                    transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-12"
                  />
                  <span className="relative z-10">ЩЕ РАЗ?</span>
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

