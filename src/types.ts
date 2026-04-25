export type Dimension = 'Past' | 'Present' | 'Future';

export interface Position {
  x: number;
  y: number;
}

export interface Entity {
  id: string;
  type: 'player' | 'npc' | 'item' | 'obstacle';
  pos: Position;
  dimension: Dimension;
  sprite?: string;
  name?: string;
}

export interface GameState {
  player: Entity & { health: number; mana: number; energy: number };
  currentDimension: Dimension;
  entities: Entity[];
  dialogue: string | null;
  inventory: string[];
  keysCollected: number;
  portalPos: Position | null;
  shieldTime: number;
  swordTime: number;
  isWin: boolean;
  isGameOver: boolean;
}
