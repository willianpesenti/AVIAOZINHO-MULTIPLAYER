import React, { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, onSnapshot, doc, updateDoc, getDocs, where } from 'firebase/firestore';
import { X, UserCheck, UserMinus, PlusCircle, MinusCircle, LogOut, ShieldCheck } from 'lucide-react';
import { signOut } from 'firebase/auth';

interface UserData {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  balance: number;
  isApproved: boolean;
  role: string;
}

interface AdminPanelProps {
  onClose: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ onClose }) => {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'users'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const usersData = snapshot.docs.map(doc => doc.data() as UserData);
      setUsers(usersData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    });

    return () => unsubscribe();
  }, []);

  const toggleApproval = async (userId: string, currentStatus: boolean) => {
    try {
      await updateDoc(doc(db, 'users', userId), {
        isApproved: !currentStatus
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const toggleRole = async (userId: string, currentRole: string) => {
    try {
      await updateDoc(doc(db, 'users', userId), {
        role: currentRole === 'admin' ? 'player' : 'admin'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const adjustBalance = async (userId: string, amount: number) => {
    const user = users.find(u => u.uid === userId);
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', userId), {
        balance: Math.max(0, user.balance + amount)
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#064e3b] border-4 border-yellow-500/40 rounded-[2rem] w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="p-6 border-b border-yellow-500/20 flex items-center justify-between bg-black/20">
          <div className="flex items-center gap-3">
            <div className="bg-yellow-500 p-2 rounded-lg">
              <UserCheck className="text-green-900" size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-yellow-500 uppercase tracking-tighter">Painel de Admin</h2>
              <p className="text-[10px] text-yellow-500/60 uppercase font-bold tracking-widest">Gerenciamento de Campeonato</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleLogout}
              className="p-2 hover:bg-red-500/20 text-red-500 rounded-lg transition-colors"
              title="Sair"
            >
              <LogOut size={20} />
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-yellow-500/20 text-yellow-500 rounded-lg transition-colors"
            >
              <X size={24} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-yellow-500 border-t-transparent" />
            </div>
          ) : users.length === 0 ? (
            <div className="text-center py-20 text-yellow-500/40 uppercase font-black tracking-widest">
              Nenhum jogador registrado
            </div>
          ) : (
            users.map((user) => (
              <div key={user.uid} className="bg-black/40 border border-yellow-500/20 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {user.photoURL ? (
                    <img 
                      src={user.photoURL} 
                      alt={user.displayName} 
                      className="w-10 h-10 rounded-full border-2 border-yellow-500/40"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-lg ${user.isApproved ? 'bg-yellow-500 text-green-900' : 'bg-red-500/20 text-red-500'}`}>
                      {user.displayName?.[0] || '?'}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-white">{user.displayName || 'Sem Nome'}</span>
                      <span className={`text-[8px] px-1.5 py-0.5 rounded-full font-black uppercase ${user.isApproved ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
                        {user.isApproved ? 'Aprovado' : 'Pendente'}
                      </span>
                      {user.role === 'admin' && (
                        <span className="text-[8px] px-1.5 py-0.5 rounded-full font-black uppercase bg-yellow-500/20 text-yellow-500">
                          Admin
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-yellow-500/60 font-mono">{user.email}</p>
                    <p className="text-xs font-black text-yellow-500">Saldo: {user.balance.toFixed(0)} Ouro</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleRole(user.uid, user.role)}
                    className={`p-2 rounded-lg transition-colors ${user.role === 'admin' ? 'bg-yellow-500 text-green-900' : 'bg-black/40 text-yellow-500 border border-yellow-500/20'}`}
                    title={user.role === 'admin' ? 'Remover Admin' : 'Tornar Admin'}
                  >
                    <ShieldCheck size={18} />
                  </button>
                  
                  <div className="flex bg-black/40 rounded-lg p-1 border border-yellow-500/10">
                    <button
                      onClick={() => adjustBalance(user.uid, -10)}
                      className="p-1.5 hover:bg-red-500/20 text-red-500 rounded transition-colors"
                      title="Remover 10"
                    >
                      <MinusCircle size={18} />
                    </button>
                    <button
                      onClick={() => adjustBalance(user.uid, 10)}
                      className="p-1.5 hover:bg-green-500/20 text-green-500 rounded transition-colors"
                      title="Adicionar 10"
                    >
                      <PlusCircle size={18} />
                    </button>
                  </div>

                  <button
                    onClick={() => toggleApproval(user.uid, user.isApproved)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl font-black text-xs uppercase tracking-tighter transition-all ${
                      user.isApproved 
                        ? 'bg-red-500/20 text-red-500 hover:bg-red-500/30' 
                        : 'bg-yellow-500 text-green-900 hover:bg-yellow-400'
                    }`}
                  >
                    {user.isApproved ? <UserMinus size={14} /> : <UserCheck size={14} />}
                    {user.isApproved ? 'Remover' : 'Aprovar'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
