import React, { useState } from 'react';
import { auth, googleProvider, db, handleFirestoreError, OperationType } from '../firebase';
import { signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { LogIn, LogOut, ShieldCheck, UserCircle2, X } from 'lucide-react';

interface MultiplayerLoginProps {
  onClose: () => void;
  user: any;
}

export const MultiplayerLogin: React.FC<MultiplayerLoginProps> = ({ onClose, user }) => {
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const userRef = doc(db, 'users', result.user.uid);
      const userDoc = await getDoc(userRef);

      if (!userDoc.exists()) {
        await setDoc(userRef, {
          uid: result.user.uid,
          email: result.user.email,
          displayName: result.user.displayName,
          photoURL: result.user.photoURL,
          balance: 100, // Initial balance
          role: 'player',
          isApproved: false, // Needs admin approval
          createdAt: serverTimestamp()
        });
      } else {
        // Update photoURL if it changed
        await updateDoc(userRef, {
          photoURL: result.user.photoURL
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'users');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#064e3b] border-4 border-yellow-500/40 rounded-[2rem] w-full max-w-sm flex flex-col overflow-hidden shadow-2xl">
        <div className="p-6 border-b border-yellow-500/20 flex items-center justify-between bg-black/20">
          <div className="flex items-center gap-3">
            <div className="bg-yellow-500 p-2 rounded-lg">
              <UserCircle2 className="text-green-900" size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-yellow-500 uppercase tracking-tighter">Multiplayer</h2>
              <p className="text-[10px] text-yellow-500/60 uppercase font-bold tracking-widest">Campeonato de Ouro</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-yellow-500/20 text-yellow-500 rounded-lg transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-8 flex flex-col items-center gap-6">
          {user ? (
            <div className="w-full space-y-6">
              <div className="flex flex-col items-center gap-3">
                <img 
                  src={user.photoURL || ''} 
                  alt={user.displayName || ''} 
                  className="w-20 h-20 rounded-full border-4 border-yellow-500/40 shadow-xl"
                  referrerPolicy="no-referrer"
                />
                <div className="text-center">
                  <h3 className="text-lg font-black text-white">{user.displayName}</h3>
                  <p className="text-xs text-yellow-500/60 font-mono">{user.email}</p>
                </div>
              </div>

              <div className="bg-black/40 border border-yellow-500/20 rounded-2xl p-4 flex items-center justify-center gap-3">
                <ShieldCheck className="text-yellow-500" size={20} />
                <span className="text-xs font-black text-yellow-500 uppercase tracking-widest">
                  {user.isApproved ? 'Acesso Liberado' : 'Aguardando Aprovação'}
                </span>
              </div>

              <button
                onClick={handleLogout}
                className="w-full py-3 bg-red-500/20 hover:bg-red-500/30 text-red-500 font-black rounded-xl text-sm uppercase tracking-widest transition-all flex items-center justify-center gap-2"
              >
                <LogOut size={18} />
                Sair da Conta
              </button>
            </div>
          ) : (
            <div className="w-full space-y-6">
              <p className="text-center text-yellow-500/70 text-sm font-medium leading-relaxed">
                Entre com sua conta Google para participar do campeonato e registrar seu saldo no ranking global.
              </p>
              
              <button
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-4 bg-yellow-500 hover:bg-yellow-400 disabled:bg-white/10 disabled:text-white/20 text-green-900 font-black rounded-xl text-sm uppercase tracking-widest shadow-[0_4px_0_rgb(202,138,4)] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-3"
              >
                {loading ? (
                  <div className="animate-spin rounded-full h-5 w-5 border-2 border-green-900 border-t-transparent" />
                ) : (
                  <>
                    <LogIn size={20} />
                    Entrar com Google
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
