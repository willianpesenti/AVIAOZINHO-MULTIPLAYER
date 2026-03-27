import { useState, useEffect, useCallback, useRef } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { BettingControls } from './components/BettingControls';
import { AdminPanel } from './components/AdminPanel';
import { MultiplayerLogin } from './components/MultiplayerLogin';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, CheckCircle2, Trophy, Users, ShieldCheck, Medal, Timer } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, onSnapshot, updateDoc, collection, query, orderBy, limit, setDoc, serverTimestamp, getDocs, writeBatch, getDoc } from 'firebase/firestore';

interface UserData {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  balance: number;
  isApproved: boolean;
  role: string;
  titles?: number;
}

interface RankingData {
  uid: string;
  displayName: string;
  balance: number;
  titles?: number;
  photoURL?: string;
}

export default function App() {
  const [balance, setBalance] = useState(100);
  const [isFlying, setIsFlying] = useState(false);
  const [multiplier, setMultiplier] = useState(1.0);
  const [betAmount, setBetAmount] = useState(0);
  const [history, setHistory] = useState<number[]>([]);
  const [gameState, setGameState] = useState<'idle' | 'flying' | 'crashed' | 'cashed_out'>('idle');
  const [lastWin, setLastWin] = useState<number | null>(null);
  const [countdown, setCountdown] = useState<number>(0);

  // Firebase States
  const [user, setUser] = useState<UserData | null>(null);
  const [rankings, setRankings] = useState<RankingData[]>([]);
  const [isMultiplayer, setIsMultiplayer] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showMultiplayerLogin, setShowMultiplayerLogin] = useState(false);
  const [nextResetTime, setNextResetTime] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState<string>('');

  const crashPointRef = useRef<number>(0);
  const lastBetAmountRef = useRef<number>(10);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userRef = doc(db, 'users', firebaseUser.uid);
        onSnapshot(userRef, (docSnap) => {
          if (docSnap.exists()) {
            const userData = docSnap.data() as UserData;
            setUser(userData);
            if (isMultiplayer) {
              setBalance(userData.balance);
            }
          }
        }, (error) => {
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
        });
      } else {
        setUser(null);
        setIsMultiplayer(false);
      }
    });
    return () => unsubscribe();
  }, [isMultiplayer]);

  // Rankings Listener
  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('balance', 'desc'), limit(10));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const rankData = snapshot.docs.map(doc => ({
        uid: doc.id,
        displayName: doc.data().displayName,
        balance: doc.data().balance,
        titles: doc.data().titles || 0,
        photoURL: doc.data().photoURL
      }));
      setRankings(rankData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    });
    return () => unsubscribe();
  }, []);

  // Reset Logic & Timer
  useEffect(() => {
    const configRef = doc(db, 'config', 'global');
    const unsubscribe = onSnapshot(configRef, async (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const lastReset = data.lastResetTime?.toDate().getTime() || Date.now();
        const interval = (data.resetIntervalHours || 6) * 60 * 60 * 1000;
        const nextReset = lastReset + interval;
        setNextResetTime(nextReset);

        // Check if reset is needed (Admin only triggers to avoid multiple writes, but anyone can if we want)
        if (Date.now() > nextReset && user?.email === 'willianpesenti@gmail.com') {
          await performTournamentReset();
        }
      } else if (user?.email === 'willianpesenti@gmail.com') {
        // Initialize config if missing
        await setDoc(configRef, {
          lastResetTime: serverTimestamp(),
          resetIntervalHours: 6
        });
      }
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!nextResetTime) return;
    const interval = setInterval(() => {
      const diff = nextResetTime - Date.now();
      if (diff <= 0) {
        setTimeLeft('REINICIANDO...');
      } else {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [nextResetTime]);

  const performTournamentReset = async () => {
    try {
      const usersSnap = await getDocs(collection(db, 'users'));
      if (usersSnap.empty) return;

      const batch = writeBatch(db);
      
      // Find winner among approved users
      let winner: any = null;
      let maxBalance = -1;
      
      usersSnap.docs.forEach(doc => {
        const data = doc.data();
        if (data.isApproved && data.balance > maxBalance) {
          maxBalance = data.balance;
          winner = { id: doc.id, titles: data.titles || 0 };
        }
      });

      // Update winner titles and reset all balances
      usersSnap.docs.forEach(doc => {
        const userRef = doc.ref;
        const updateData: any = { balance: 100 };
        if (winner && doc.id === winner.id) {
          updateData.titles = winner.titles + 1;
        }
        batch.update(userRef, updateData);
      });

      // Update last reset time
      batch.update(doc(db, 'config', 'global'), {
        lastResetTime: serverTimestamp()
      });

      await batch.commit();
      console.log('Tournament Reset Successful');
    } catch (error) {
      console.error('Error resetting tournament:', error);
    }
  };

  const updateFirestoreBalance = async (newBalance: number) => {
    if (user && isMultiplayer) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          balance: newBalance
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
  };

  const startFlight = useCallback((amount: number) => {
    if (amount <= 0 || amount > balance || gameState !== 'idle') return;
    if (isMultiplayer && (!user || !user.isApproved)) {
      alert("Aguarde a aprovação do administrador para jogar no modo Multiplayer.");
      return;
    }
    
    lastBetAmountRef.current = amount;
    setBetAmount(amount);
    const newBalance = balance - amount;
    setBalance(newBalance);
    updateFirestoreBalance(newBalance);
    
    setMultiplier(1.0);
    setIsFlying(true);
    setGameState('flying');
    setLastWin(null);

    const random = Math.random();
    let crashPoint;
    if (random < 0.25) {
      crashPoint = 1.0 + Math.random() * 0.15;
    } else if (random < 0.7) {
      crashPoint = 1.15 + Math.random() * 1.35;
    } else if (random < 0.95) {
      crashPoint = 2.5 + Math.random() * 2.5;
    } else {
      crashPoint = 5.0 + Math.random() * 5.0;
    }
    crashPointRef.current = crashPoint;
  }, [balance, gameState, isMultiplayer, user]);

  const cashOut = useCallback(() => {
    if (gameState !== 'flying') return;
    
    const winAmount = betAmount * multiplier;
    const newBalance = balance + winAmount;
    setBalance(newBalance);
    updateFirestoreBalance(newBalance);
    
    setLastWin(winAmount);
    setGameState('cashed_out');
  }, [gameState, betAmount, multiplier, balance, user, isMultiplayer]);

  useEffect(() => {
    if (gameState === 'flying' || (gameState === 'cashed_out' && isFlying)) {
      const interval = setInterval(() => {
        setMultiplier(prev => {
          const growthRate = 0.003 + (prev * 0.001); 
          const next = prev + growthRate;
          
          if (next >= crashPointRef.current) {
            clearInterval(interval);
            setIsFlying(false);
            if (gameState === 'flying') {
              setGameState('crashed');
            }
            setHistory(h => [crashPointRef.current, ...h].slice(0, 5));
            return crashPointRef.current;
          }
          return next;
        });
      }, 30);

      return () => clearInterval(interval);
    }
  }, [isFlying, gameState]);

  useEffect(() => {
    if (!isFlying && (gameState === 'crashed' || gameState === 'cashed_out')) {
      setCountdown(3);
      const timer = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            setGameState('idle');
            setMultiplier(1.0);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [isFlying, gameState]);

  const toggleMultiplayer = () => {
    if (!user) {
      setShowMultiplayerLogin(true);
    } else {
      setIsMultiplayer(!isMultiplayer);
      if (!isMultiplayer) {
        setBalance(user.balance);
      } else {
        setBalance(100); // Reset to offline balance
      }
    }
  };

  return (
    <div className="fixed inset-0 bg-[#064e3b] text-yellow-500 font-sans selection:bg-yellow-500/30 overflow-hidden flex flex-col items-center justify-center">
      <div className="w-full sm:max-w-md h-full sm:h-[95dvh] flex flex-col bg-black/20 sm:rounded-[2.5rem] sm:border-4 border-yellow-500/20 overflow-hidden relative shadow-[0_0_50px_rgba(0,0,0,0.5)]">
        
        {/* Integrated Header */}
        <div className="absolute top-4 sm:top-6 left-0 right-0 z-50 flex justify-between items-center px-4 sm:px-6">
          {/* Admin Button */}
          <div className="w-12 h-12 flex items-center justify-center">
            {user?.email === 'willianpesenti@gmail.com' && (
              <button
                onClick={() => setShowAdminPanel(true)}
                className="bg-black/60 backdrop-blur-md border-2 border-yellow-500/40 p-2.5 rounded-full text-yellow-500 shadow-lg hover:bg-yellow-500 hover:text-green-900 transition-all active:scale-90"
                title="Painel ADM"
              >
                <ShieldCheck size={20} />
              </button>
            )}
          </div>

          {/* Balance Display */}
          <div className="bg-black/60 backdrop-blur-md border-2 border-yellow-500/40 px-3 sm:px-6 py-1 sm:py-2 rounded-full flex flex-col items-center shadow-lg min-w-[120px] sm:min-w-[160px]">
            {user && isMultiplayer ? (
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1 mb-0.5">
                  <span className="text-[7px] sm:text-[9px] font-black text-yellow-500/60 uppercase tracking-widest truncate max-w-[80px]">
                    {user.displayName.split(' ')[0]}
                  </span>
                  <div className="flex items-center">
                    {Array.from({ length: Math.min(user.titles || 0, 3) }).map((_, i) => (
                      <Medal key={i} size={8} className="text-yellow-500" />
                    ))}
                    {(user.titles || 0) > 3 && <span className="text-[7px] text-yellow-500">+{user.titles! - 3}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-base sm:text-2xl text-white leading-none">
                    {balance.toFixed(0)}
                  </span>
                  <div className={`w-1.5 h-1.5 rounded-full ${user.isApproved ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
                </div>
              </div>
            ) : (
              <>
                <span className="text-[8px] sm:text-[10px] font-black text-yellow-500 uppercase tracking-[0.2em] leading-none mb-1">
                  BAÚ DE OURO
                </span>
                <span className="font-black text-lg sm:text-2xl text-white leading-none">
                  {balance.toFixed(0)}
                </span>
              </>
            )}
          </div>

          {/* Multiplayer/Account Button */}
          <div className="w-12 h-12 flex items-center justify-center">
            <button
              onClick={() => setShowMultiplayerLogin(true)}
              className={`bg-black/60 backdrop-blur-md border-2 p-2.5 rounded-full shadow-lg transition-all active:scale-90 ${
                user ? 'border-green-500/40 text-green-500' : 'border-yellow-500/40 text-yellow-500'
              } hover:bg-white/10`}
              title={user ? 'Minha Conta' : 'Entrar'}
            >
              {user ? (
                <img 
                  src={user.photoURL || ''} 
                  alt="User" 
                  className="w-5 h-5 rounded-full" 
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'https://api.dicebear.com/7.x/avataaars/svg?seed=' + user.uid;
                  }}
                />
              ) : (
                <Users size={20} />
              )}
            </button>
          </div>
        </div>

        {/* Main Game Area */}
        <div className="flex-1 relative min-h-0">
          <GameCanvas 
            multiplier={multiplier} 
            isFlying={isFlying} 
            gameState={gameState}
            countdown={countdown}
          />
        </div>

        {/* Integrated Controls Area - ADAPTIVE HEIGHT */}
        <div className="h-auto min-h-[440px] sm:min-h-[500px] bg-black/40 backdrop-blur-xl border-t-2 border-yellow-500/20 p-3 sm:p-4 pb-6 sm:pb-8 flex-shrink-0 flex flex-col">
          
          {/* Tournament Header & Timer */}
          <div className="flex flex-col gap-2 mb-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <Trophy size={16} className="text-yellow-500" />
                <span className="text-[11px] font-black text-yellow-500 uppercase tracking-widest">Campeonato de Ouro</span>
              </div>
              <div className="flex items-center gap-2 bg-yellow-500/10 px-3 py-1 rounded-full border border-yellow-500/20">
                <Timer size={12} className="text-yellow-500 animate-pulse" />
                <span className="text-[9px] font-black text-yellow-500 uppercase tracking-widest">{timeLeft}</span>
              </div>
            </div>
          </div>

          {/* Ranking or History */}
          <div className="flex flex-col gap-2 mb-4 flex-shrink-0">
            {isMultiplayer ? (
              <div className="bg-black/40 rounded-2xl p-3 border border-yellow-500/10">
                <div className="grid grid-cols-1 gap-1.5 max-h-[140px] overflow-y-auto no-scrollbar pr-1">
                  {rankings.map((rank, idx) => (
                    <div key={rank.uid} className={`flex items-center justify-between rounded-xl p-2 border transition-all ${rank.uid === user?.uid ? 'bg-yellow-500/20 border-yellow-500/40' : 'bg-white/5 border-white/5 group hover:border-yellow-500/30'}`}>
                      <div className="flex items-center gap-3">
                        <span className={`text-[10px] font-black w-4 ${idx < 3 ? 'text-yellow-500' : 'text-white/30'}`}>#{idx + 1}</span>
                        <div className="relative">
                          <img 
                            src={rank.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${rank.uid}`} 
                            alt={rank.displayName} 
                            className="w-6 h-6 rounded-full border border-yellow-500/20"
                            referrerPolicy="no-referrer"
                          />
                          {(rank.titles || 0) > 0 && (
                            <div className="absolute -top-1 -right-1 bg-yellow-500 text-green-900 rounded-full w-3 h-3 flex items-center justify-center shadow-lg">
                              <Medal size={8} strokeWidth={3} />
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-[10px] font-black text-white truncate max-w-[100px]">{rank.displayName}</span>
                          <div className="flex items-center gap-1">
                            {Array.from({ length: Math.min(rank.titles || 0, 5) }).map((_, i) => (
                              <Medal key={i} size={8} className="text-yellow-500" />
                            ))}
                            {(rank.titles || 0) > 5 && <span className="text-[8px] text-yellow-500">+{rank.titles! - 5}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end">
                        <span className="text-[11px] font-black text-yellow-500">{rank.balance.toFixed(0)}</span>
                        <span className="text-[7px] font-black text-yellow-500/40 uppercase">Ouro</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-black/20 rounded-xl p-2 border border-white/5">
                <div className="flex justify-center gap-1 h-8 items-center overflow-x-auto no-scrollbar">
                  {history.length > 0 ? history.map((val, idx) => (
                    <div key={idx} className="bg-yellow-500/10 px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-black text-yellow-500 border border-yellow-500/20 flex-shrink-0">
                      {val.toFixed(2)}x
                    </div>
                  )) : (
                    <span className="text-[9px] sm:text-[10px] font-black text-yellow-500/20 uppercase tracking-widest">Histórico de Voo</span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex-1 flex flex-col justify-center gap-3">
            <BettingControls
              balance={balance}
              isFlying={isFlying}
              gameState={gameState}
              onBet={startFlight}
              onCashOut={cashOut}
              currentMultiplier={multiplier}
            />

            <div className="flex justify-center">
              <button
                onClick={toggleMultiplayer}
                className={`flex items-center justify-center gap-2 px-8 py-2.5 rounded-full font-black text-[10px] sm:text-xs uppercase tracking-widest transition-all border-2 shadow-lg relative overflow-hidden group ${
                  isMultiplayer 
                    ? 'bg-yellow-500 text-green-900 border-yellow-500 shadow-yellow-500/40 scale-105' 
                    : 'bg-black/40 text-yellow-500 border-yellow-500/20 hover:border-yellow-500/50'
                }`}
              >
                {isMultiplayer && (
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-full animate-[shimmer_2s_infinite]" />
                )}
                <Users size={16} />
                {isMultiplayer ? 'MODO MULTIPLAYER ATIVO' : 'ATIVAR MULTIPLAYER'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {showAdminPanel && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <AdminPanel onClose={() => setShowAdminPanel(false)} />
          </motion.div>
        )}
        {showMultiplayerLogin && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <MultiplayerLogin 
              user={user} 
              onClose={() => setShowMultiplayerLogin(false)} 
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
