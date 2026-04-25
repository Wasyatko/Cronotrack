import React from 'react';
import { motion } from 'motion/react';

interface DialogueProps {
  text: string;
  onComplete: () => void;
}

export const Dialogue: React.FC<DialogueProps> = ({ text, onComplete }) => {
  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.8, opacity: 0 }}
      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 w-full max-w-[240px] px-4 pointer-events-auto font-display"
    >
      <div 
        onClick={onComplete}
        className="bg-[#2f3640] border-4 border-[#1e272e] p-6 rounded-xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] cursor-pointer group relative text-center ring-2 ring-[#fbc531]/30 ring-offset-2 ring-offset-black"
      >
        <div className="text-[#f5f6fa] text-sm leading-relaxed tracking-wide mb-4 font-medium italic">
          {text}
        </div>
        <div className="flex justify-center border-t border-[#fbc531]/10 pt-3">
          <motion.div 
            animate={{ opacity: [0.3, 1, 0.3], scale: [0.95, 1, 0.95] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="text-[#fbc531] text-xs font-pixel uppercase font-bold tracking-widest"
          >
            ... ДАЛІ ...
          </motion.div>
        </div>
        
        {/* Ornate Fantasy Accents */}
        <div className="absolute top-2 left-2 text-[#fbc531]/20 scale-75">
          <svg viewBox="0 0 100 100" className="w-6 h-6" fill="currentColor">
            <path d="M50 10 C30 30 10 50 10 70 C10 90 30 90 50 70 C70 90 90 90 90 70 C90 50 70 30 50 10 Z" />
          </svg>
        </div>
        <div className="absolute bottom-2 right-2 text-[#fbc531]/20 scale-75 rotate-180">
          <svg viewBox="0 0 100 100" className="w-6 h-6" fill="currentColor">
            <path d="M50 10 C30 30 10 50 10 70 C10 90 30 90 50 70 C70 90 90 90 90 70 C90 50 70 30 50 10 Z" />
          </svg>
        </div>
        <div className="absolute top-0 right-0 w-8 h-8 border-t-2 border-r-2 border-[#fbc531]/40 rounded-tr-xl" />
        <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-[#fbc531]/40 rounded-tl-xl" />
        <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-[#fbc531]/40 rounded-br-xl" />
        <div className="absolute bottom-0 left-0 w-8 h-8 border-b-2 border-l-2 border-[#fbc531]/40 rounded-tl-xl" />
      </div>
    </motion.div>
  );
};

