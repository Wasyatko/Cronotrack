import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GameState, Dimension } from '../types';
import { Clock, Sword, Shield, Key, Heart } from 'lucide-react';

export const OrnateBorder = () => (
  <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-xl">
    <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-[#fbc531]/40 rounded-tr-xl" />
    <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-[#fbc531]/40 rounded-tl-xl" />
    <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-[#fbc531]/40 rounded-br-xl" />
    <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-[#fbc531]/40 rounded-bl-xl" />
  </div>
);

export const HealthPanel: React.FC<{ health: number }> = ({ health }) => {
  const hearts = Math.ceil(health / 20);
  return (
    <div className="flex gap-1.5 bg-[#2f3640]/80 backdrop-blur-md px-4 py-3 rounded-xl border-2 border-[#fbc531]/20 shadow-xl h-14 items-center justify-center relative w-full pointer-events-auto">
      <OrnateBorder />
      <span className="text-[#fbc531]/60 text-[10px] font-pixel absolute -top-3 left-2 bg-[#1e272e] px-2 border border-[#fbc531]/20 rounded-md">ЖИТТЯ</span>
      {Array.from({ length: 5 }).map((_, i) => (
        <motion.div
          key={i}
          initial={false}
          animate={{ scale: i < hearts ? [1, 1.1, 1] : 1 }}
          transition={{ repeat: i < hearts ? Infinity : 0, duration: 2, delay: i * 0.2 }}
        >
          <Heart 
            className={`w-6 h-6 drop-shadow-[0_0_8px_rgba(239,68,68,0.4)] ${i < hearts ? 'text-red-500 fill-red-500' : 'text-gray-800/50'}`} 
          />
        </motion.div>
      ))}
    </div>
  );
};

export const InventoryPanel: React.FC<{ state: GameState }> = ({ state }) => {
  return (
    <div className="flex gap-4 bg-[#2f3640]/80 backdrop-blur-md px-4 py-3 rounded-xl border-2 border-[#fbc531]/20 shadow-xl h-14 items-center justify-center relative w-full pointer-events-auto">
      <OrnateBorder />
      <span className="text-[#fbc531]/60 text-[10px] font-pixel absolute -top-3 left-2 bg-[#1e272e] px-2 border border-[#fbc531]/20 rounded-md">РЕЧІ</span>
      <ItemIcon 
        icon={<Sword className="w-5 h-5" />} 
        count={state.swordTime}
        active={state.swordTime > 0} 
        glowColor={state.swordTime > 0 ? "rgba(231, 76, 60, 0.6)" : undefined} 
      />
      <ItemIcon 
        icon={<Shield className="w-5 h-5" />} 
        count={state.shieldTime}
        active={state.shieldTime > 0} 
        glowColor={state.shieldTime > 0 ? "rgba(52, 152, 219, 0.6)" : undefined} 
      />
      <ItemIcon 
        icon={<Key className="w-5 h-5" />} 
        count={state.keysCollected} 
        active={state.keysCollected > 0} 
      />
    </div>
  );
};

export const ShiftButton: React.FC<{ onShift: () => void }> = ({ onShift }) => (
  <motion.button
    whileTap={{ scale: 0.95 }}
    onClick={onShift}
    className="pointer-events-auto h-16 w-16 md:w-24 bg-[#54a0ff]/20 backdrop-blur-md rounded-xl border-2 border-[#fbc531]/30 shadow-lg flex items-center justify-center text-white hover:bg-[#54a0ff]/40 transition-colors relative group"
  >
    <OrnateBorder />
    <Clock className="w-8 h-8 text-[#fbc531]" />
    <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#fbc531] text-black text-[8px] px-2 py-0.5 font-pixel rounded-full border border-black font-bold whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">SHIFT ERA</span>
  </motion.button>
);

export const EraLabel: React.FC<{ dimension: Dimension; labels: Record<string, string> }> = ({ dimension, labels }) => (
  <div className="bg-[#2f3640]/80 backdrop-blur-md px-4 py-3 rounded-xl border-2 border-[#fbc531]/20 shadow-xl h-14 items-center justify-center relative w-full flex overflow-hidden">
    <OrnateBorder />
    <span className="text-[#fbc531]/60 text-[10px] font-pixel absolute -top-3 left-2 bg-[#1e272e] px-2 border border-[#fbc531]/20 rounded-md uppercase">Поточна Ера</span>
    <AnimatePresence mode="wait">
      <motion.h3 
        key={dimension}
        initial={{ y: 20, opacity: 0, scale: 0.8 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: -20, opacity: 0, scale: 1.2 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
        className="text-[#fbc531] font-display text-lg tracking-[0.2em] uppercase font-black"
      >
        {labels[dimension]}
      </motion.h3>
    </AnimatePresence>
  </div>
);

const ItemIcon: React.FC<{ icon: React.ReactNode; active?: boolean; count?: number; glowColor?: string }> = ({ icon, active, count, glowColor }) => (
  <motion.div 
    animate={glowColor ? {
      boxShadow: [
        `0 0 0px ${glowColor}`,
        `0 0 15px ${glowColor}`,
        `0 0 0px ${glowColor}`
      ],
      borderColor: glowColor
    } : {}}
    transition={glowColor ? { repeat: Infinity, duration: 1.5 } : {}}
    className={`w-9 h-9 border-2 rounded-lg flex items-center justify-center transition-all relative ${active ? 'bg-[#fbc531]/10 border-[#fbc531]/30 text-[#fbc531]' : 'bg-black/20 border-white/5 text-white/10'}`}
  >
    {icon}
    {count !== undefined && count > 0 && (
      <span className="absolute -top-1.5 -right-1.5 bg-[#fbc531] text-black text-[9px] px-1.5 py-0.5 font-pixel rounded-full border border-black font-bold">
        {count}
      </span>
    )}
  </motion.div>
);
