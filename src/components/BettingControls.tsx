import React, { useState } from 'react';
import { Coins, Play, StopCircle } from 'lucide-react';

interface BettingControlsProps {
  balance: number;
  isFlying: boolean;
  gameState: 'idle' | 'flying' | 'crashed' | 'cashed_out';
  onBet: (amount: number) => void;
  onCashOut: () => void;
  currentMultiplier: number;
  isAutoBet: boolean;
  setIsAutoBet: (val: boolean) => void;
  autoCashOut: number | null;
  setAutoCashOut: (val: number | null) => void;
}

export const BettingControls: React.FC<BettingControlsProps> = ({
  balance,
  isFlying,
  gameState,
  onBet,
  onCashOut,
  currentMultiplier,
}) => {
  const [betAmount, setBetAmount] = useState<number>(10);

  const handleBetClick = () => {
    if (betAmount > 0 && betAmount <= balance) {
      onBet(betAmount);
    }
  };

  const quickBets = [1, 5, 10, 50];
  const canBet = balance > 0;

  return (
    <div className="w-full max-w-md mx-auto p-1 sm:p-2 space-y-1 sm:space-y-2">
      {/* Betting Input */}
      <div className="bg-[#064e3b] rounded-2xl p-3 sm:p-4 shadow-xl border border-yellow-500/30">
        <div className="flex flex-col gap-2 sm:gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[9px] sm:text-[10px] font-black text-yellow-500 uppercase tracking-widest">
              APOSTA MANUAL
            </span>
            <div className="flex items-center gap-1">
              <Coins size={10} className="text-yellow-500" />
              <span className="text-[9px] sm:text-[10px] font-black text-yellow-500 uppercase">Ouro</span>
            </div>
          </div>
          
          <div className="relative">
            <input
              type="number"
              value={betAmount}
              onChange={(e) => setBetAmount(Math.max(0, Number(e.target.value)))}
              className="w-full bg-black/20 border-2 border-yellow-500/20 rounded-xl py-2 sm:py-3 px-4 text-yellow-500 font-black text-xl sm:text-2xl text-center focus:outline-none focus:border-yellow-500/50 transition-all"
            />
          </div>

          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {quickBets.map((amount) => (
              <button
                key={amount}
                onClick={() => setBetAmount(amount)}
                className="relative bg-gradient-to-b from-yellow-300 via-yellow-500 to-yellow-600 rounded-md py-1.5 sm:py-2 text-[10px] sm:text-xs font-black text-green-900 transition-all active:scale-90 shadow-[0_2px_0_rgb(161,98,7)] border border-yellow-200/30 overflow-hidden group"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-500" />
                {amount}
              </button>
            ))}
          </div>

          <div className="h-16 sm:h-20">
            {gameState === 'idle' ? (
              <button
                onClick={handleBetClick}
                disabled={!canBet || betAmount > balance || betAmount <= 0}
                className="w-full h-full bg-yellow-500 hover:bg-yellow-400 disabled:bg-white/10 disabled:text-white/20 text-green-900 font-black rounded-xl text-lg sm:text-xl uppercase tracking-tighter shadow-[0_4px_0_rgb(202,138,4)] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-2"
              >
                <Play size={18} fill="currentColor" />
                Decolar!
              </button>
            ) : gameState === 'flying' ? (
              <button
                onClick={onCashOut}
                className="w-full h-full bg-yellow-500 hover:bg-yellow-400 text-green-900 font-black rounded-xl text-lg sm:text-xl uppercase tracking-tighter shadow-[0_4px_0_rgb(202,138,4)] active:translate-y-1 active:shadow-none transition-all flex flex-col items-center justify-center"
              >
                <div className="flex items-center gap-2">
                  <StopCircle size={18} fill="currentColor" />
                  Sacar Ouro
                </div>
                <span className="text-[10px] sm:text-xs opacity-80">{(betAmount * currentMultiplier).toFixed(0)} Barras</span>
              </button>
            ) : (
              <button
                disabled
                className="w-full h-full bg-white/5 text-white/20 font-black rounded-xl text-lg sm:text-xl uppercase tracking-tighter flex items-center justify-center"
              >
                Próximo Voo...
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
