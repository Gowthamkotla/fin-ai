import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Upload, Home, Shield, Calculator, Wallet, PieChart, Brain, CheckCircle,
  Moon, Sun, Download, Target, TrendingUp, AlertTriangle, Zap, Activity, 
  ShieldAlert, FileText, Calendar, Award, ArrowRight, PiggyBank, CreditCard, 
  AlertOctagon, TrendingDown, Check, Lock, Eye, EyeOff, Search, Briefcase, 
  Landmark, DollarSign, Percent, Plus, Trash2, X, Trophy, Rocket, Sparkles, 
  Bot, User, Send, Code, ArrowUpRight
} from 'lucide-react';

import jsPDF from 'jspdf';

// Firebase
import { auth, db, googleProvider, initializeUser, addTransaction } from './lib/firebase.js';
import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
// ... existing imports
import { onSnapshot, doc, writeBatch, collection, query, orderBy } from 'firebase/firestore'; 
// Added 'query' and 'orderBy' ^

// App components
import FileUploader from './components/FileUploader';
import { 
  processTransactions, 
  calculateHealthScore, 
  detectAnomalies, 
  generateInsights,
  calculateWealthStats, // 👈 New Addition
  calculateTaxStats     // 👈 New Addition
} from './lib/financialBrain';

// 🎨 CUSTOM ANIMATION STYLES (Add this for the floating effect)
const styleTag = document.createElement("style");
styleTag.innerHTML = `
  @keyframes float-slow {
    0% { transform: translateY(0px); }
    50% { transform: translateY(-20px); }
    100% { transform: translateY(0px); }
  }
  @keyframes float-delayed {
    0% { transform: translateY(0px); }
    50% { transform: translateY(-15px); }
    100% { transform: translateY(0px); }
  }
  .animate-float-slow { animation: float-slow 6s ease-in-out infinite; }
  .animate-float-delayed { animation: float-delayed 7s ease-in-out infinite; animation-delay: 1s; }
`;
document.head.appendChild(styleTag);

const Card = ({ children, className = "" }) => (
  <div className={`bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 ${className}`}>
    {children}
  </div>
);

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [transactions, setTransactions] = useState([]);
  const [darkMode, setDarkMode] = useState(false);
  const [privacyMode, setPrivacyMode] = useState(false);
  const [user, setUser] = useState(null);
  const [goals, setGoals] = useState(() => {
    const saved = localStorage.getItem('finai_goals');
    return saved ? JSON.parse(saved) : [
      { id: 1, name: "Emergency Fund", target: 300000, current: 120000, icon: "🛡️", color: "from-emerald-400 to-teal-600" },
      { id: 2, name: "New MacBook",    target: 200000, current: 45000,  icon: "💻", color: "from-blue-400 to-indigo-600" },
      { id: 3, name: "Bali Trip",      target: 150000, current: 20000,  icon: "✈️", color: "from-orange-400 to-pink-600" },
    ];
  });

  useEffect(() => {
    localStorage.setItem('finai_goals', JSON.stringify(goals));
  }, [goals]);
  // ─────────────────────────────────────────────────────────────
  // AUTH & DATA LOGIC (Unchanged)
  // ─────────────────────────────────────────────────────────────
  // ─────────────────────────────────────────────────────────────
  // AUTH & DATA LOGIC (CORRECTED)
  // ─────────────────────────────────────────────────────────────
  
  // 1. Handle Login
  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      if (error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user') {
        console.log("Login cancelled by user");
        return;
      }
      alert("Login failed: " + error.message);
    }
  };

  // 2. Handle Logout
  const handleLogout = async () => {
    try {
      await signOut(auth);
      setTransactions([]); // Clear data instantly on logout
    } catch (error) {
      console.error("Logout Error:", error);
    }
  };

  // 3. Single Effect for Auth & Data Fetching
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      
      if (currentUser) {
        await initializeUser(currentUser);

        // 👇 FIX: This now points to the 'transactions' folder, not the user file
        const transactionsRef = collection(db, "users", currentUser.uid, "transactions");
        
        // Listen for real-time updates
        const unsubscribeSnapshot = onSnapshot(transactionsRef, (snapshot) => {
          const loadedData = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          }));
          
          console.log("Data loaded:", loadedData.length); 
          setTransactions(loadedData);
        });

        return () => unsubscribeSnapshot();
      } else {
        // User logged out
        setTransactions([]);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  // 🚀 ULTRA-FAST PARALLEL UPLOAD 🚀
  const handleFileUploadComplete = async (rawData) => {
    try {
      if (!rawData || rawData.length === 0) { alert("File appears empty!"); return; }

      // 1. NORMALIZE KEYS & CLEAN DATA
      let cleanData = rawData.map(t => {
        let amountVal = t.amount || t.Amount || t.Debit || t.Credit || 0;
        
        if (typeof amountVal === 'string') {
            amountVal = parseFloat(amountVal.replace(/,/g, '').replace(/[^\d.-]/g, ''));
        }

        const desc = t.description || t.Description || t.Narration || "Unknown Transaction";
        
        let finalDate = new Date().toISOString().split('T')[0];
        try {
          const incomingDate = t.date || t.Date;
          if (incomingDate) {
            const d = new Date(incomingDate);
            if (!isNaN(d.getTime())) finalDate = d.toISOString().split('T')[0];
          }
        } catch (e) { console.warn("Invalid date found"); }

        let type = 'debit';
        if (t.type) type = t.type.toLowerCase();
        else if (t.Credit && t.Credit > 0) type = 'credit';
        else if (amountVal > 0 && (desc.toLowerCase().includes('credit') || desc.toLowerCase().includes('deposit'))) type = 'credit';

        return {
          id: Date.now() + Math.random(),
          date: finalDate,
          description: desc,
          amount: Math.abs(amountVal || 0),
          type: type,
          category: t.category || "General"
        };
      });

      // 🛡️ SAFETY VALVE: Filter out "11 Crore" bugs
      cleanData = cleanData.filter(t => {
          if (t.amount === 0) return false;
          if (t.amount > 10000000 && !t.description.toLowerCase().includes('invest')) {
              console.warn("Filtered out suspicious large amount:", t.amount);
              return false; 
          }
          return true;
      });

      // 2. USE THE BRAIN FOR FINAL CATEGORIZATION
      const finalData = processTransactions(cleanData);

      if (finalData.length === 0) { alert("Could not read valid transactions."); return; }

      if (!user) { 
          setTransactions(prev => [...prev, ...finalData]); 
          alert(`Loaded ${finalData.length} transactions.`); 
          return; 
      }

      // 3. ⚡ PARALLEL BATCH UPLOAD (The Speed Fix)
      // Update UI instantly
      setTransactions(prev => [...prev, ...finalData]);

      if (user) {
        const batchSize = 500;
        const batchPromises = [];
        const userTxCollection = collection(db, "users", user.uid, "transactions");

        for (let i = 0; i < finalData.length; i += batchSize) {
            const chunk = finalData.slice(i, i + batchSize);
            const batch = writeBatch(db);
            
            chunk.forEach(tx => {
                const newDocRef = doc(userTxCollection); 
                batch.set(newDocRef, tx);
            });

            batchPromises.push(batch.commit());
        }

        await Promise.all(batchPromises); 
      }
      
      console.log(`Successfully processed ${finalData.length} items.`);

    } catch (error) { 
        console.error("Upload Error:", error); 
        alert("Error processing file: " + error.message); 
    }
  };
  const processed = React.useMemo(() => {
    if (!transactions || transactions.length === 0) return [];
    return processTransactions(transactions);
  }, [transactions]);

  const anomalies = processed.length ? detectAnomalies(processed) : [];
  const health = processed.length ? calculateHealthScore(processed) : { score: 0, grade: 'F' };
  
  const totalIncome = processed.filter(t => t.type === 'credit').reduce((a, t) => a + t.amount, 0);
  const totalSpent = processed.filter(t => t.type === 'debit').reduce((a, t) => a + t.amount, 0);
  const balance = totalIncome - totalSpent;

  useEffect(() => {
    if (darkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [darkMode]);

  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.text("FinAI Report", 20, 20);
    doc.text(`Balance: ${balance}`, 20, 30);
    doc.save("FinAI.pdf");
  };

  // ────────────── VIEWS ──────────────
  const DashboardView = () => {
    // ────────────── STATE & STORAGE ──────────────
    // Load goals from local storage or use default
  
    const [showGoalModal, setShowGoalModal] = useState(false);
    const [newGoal, setNewGoal] = useState({ name: '', target: '' });

    // ────────────── SAFE CALCULATIONS ──────────────
    // 1. Safety Check: Ensure data exists before using it
    const safeProcessed = processed || []; 
    const safeHealth = health || { score: 0, grade: 'N/A' };

    // 2. Financial Math
    const totalIncome = safeProcessed.filter(t => t.type === 'credit').reduce((a, t) => a + t.amount, 0);
    const totalSpent = safeProcessed.filter(t => t.type === 'debit').reduce((a, t) => a + t.amount, 0);
    const balance = totalIncome - totalSpent;
    const burnRate = Math.round(totalSpent / 30) || 0; 
    
    // Avoid infinity if burnRate is 0
    const runwayDays = burnRate > 0 ? Math.round(balance / burnRate) : "∞";

    // ────────────── HANDLERS ──────────────
    const handleAddGoal = () => {
      if (!newGoal.name || !newGoal.target) return;
      const goal = {
        id: Date.now(),
        name: newGoal.name,
        target: parseInt(newGoal.target),
        current: 0,
        icon: "🎯",
        color: "from-purple-400 to-fuchsia-600"
      };
      setGoals([...goals, goal]);
      setNewGoal({ name: '', target: '' });
      setShowGoalModal(false);
    };

    const handleDeleteGoal = (id) => {
      setGoals(goals.filter(g => g.id !== id));
    };

    const handleAddFunds = (id) => {
      setGoals(goals.map(g => {
        if (g.id === id) {
          const add = g.target * 0.1; // Add 10% for demo
          return { ...g, current: Math.min(g.current + add, g.target) };
        }
        return g;
      }));
    };

    return (
      <div className="space-y-8 pb-12 relative">
        
        {/* HERO SECTION: GLASSMORPHISM CARD */}
        <div className="relative overflow-hidden rounded-3xl bg-slate-900 text-white shadow-2xl p-8 md:p-12">
          {/* Animated Background */}
          <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-600/30 rounded-full blur-3xl -mr-20 -mt-20 animate-pulse"></div>
          <div className="absolute bottom-0 left-0 w-72 h-72 bg-purple-600/20 rounded-full blur-3xl -ml-10 -mb-10"></div>
          
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
            <div>
              <div className="inline-flex items-center gap-2 bg-white/10 px-3 py-1 rounded-full text-xs font-bold mb-4 border border-white/10">
                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                System Online
              </div>
              <h1 className="text-5xl md:text-6xl font-black mb-2 tracking-tight">
                <span className={`transition-all duration-300 ${privacyMode ? 'blur-lg select-none' : ''}`}>
                 ₹{balance.toLocaleString()}
                </span>
              </h1>
              <p className="text-indigo-200 text-lg mb-6">Total Available Balance</p>
              
              <div className="flex gap-4">
                <button onClick={() => setActiveTab('upload')} className="bg-white text-slate-900 px-6 py-3 rounded-xl font-bold hover:scale-105 transition shadow-lg flex items-center gap-2">
                  <Upload className="w-5 h-5" /> Import Data
                </button>
                <button onClick={() => setActiveTab('insights')} className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-indigo-500 transition shadow-lg border border-indigo-400/30">
                  Analytics
                </button>
              </div>
            </div>

            {/* Health & Runway Stats */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/5 backdrop-blur-sm p-5 rounded-2xl border border-white/10">
                <Activity className="w-8 h-8 text-emerald-400 mb-3" />
                <p className="text-sm text-gray-400">Health Score</p>
                <p className="text-3xl font-black">{safeHealth.score}/100</p>
              </div>
              <div className="bg-white/5 backdrop-blur-sm p-5 rounded-2xl border border-white/10">
                <TrendingDown className="w-8 h-8 text-orange-400 mb-3" />
                <p className="text-sm text-gray-400">Runway</p>
                <p className="text-3xl font-black">{runwayDays} Days</p>
              </div>
              <div className="bg-white/5 backdrop-blur-sm p-5 rounded-2xl border border-white/10 col-span-2">
                 <div className="flex justify-between items-center">
                    <div>
                      <p className="text-sm text-gray-400">Monthly Burn</p>
                      <p className="text-2xl font-black">
                        <span className={`transition-all duration-300 ${privacyMode ? 'blur-lg select-none' : ''}`}>
                          ₹{totalSpent.toLocaleString()}
                        </span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-400">Income</p>
                      <p className="text-2xl font-black text-emerald-400">
                        <span className={`transition-all duration-300 ${privacyMode ? 'blur-lg select-none' : ''}`}>
                          +₹{totalIncome.toLocaleString()}
                        </span>
                      </p>
                    </div>
                 </div>
                 {/* Safe Progress Bar */}
                 <div className="w-full bg-white/10 h-2 rounded-full mt-4 overflow-hidden">
                    <div className="h-full bg-emerald-500" style={{ width: `${totalIncome > 0 ? ((totalIncome-totalSpent)/totalIncome * 100) : 0}%` }}></div>
                 </div>
                 <p className="text-xs text-center mt-2 text-emerald-400">
                   {totalIncome > 0 ? `Saving ${((totalIncome-totalSpent)/totalIncome*100).toFixed(0)}% of income` : 'No income data'}
                 </p>
              </div>
            </div>
          </div>
        </div>

        {/* ────────────── GOALS SECTION ────────────── */}
        <div>
          <div className="flex justify-between items-end mb-6">
            <div>
              <h2 className="text-3xl font-bold text-gray-800 dark:text-white flex items-center gap-3">
                <Rocket className="w-8 h-8 text-purple-600" /> Financial Goals
              </h2>
              <p className="text-gray-500">Track, fund, and conquer your targets.</p>
            </div>
            <button 
              onClick={() => setShowGoalModal(true)}
              className="flex items-center gap-2 bg-gray-900 dark:bg-white text-white dark:text-gray-900 px-5 py-2 rounded-full font-bold hover:scale-105 transition shadow-lg"
            >
              <Plus className="w-5 h-5" /> New Goal
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {goals.map((goal) => {
              const percent = Math.min((goal.current / goal.target) * 100, 100);
              const isComplete = percent === 100;

              return (
                <div key={goal.id} className="group relative bg-white dark:bg-gray-800 p-6 rounded-3xl shadow-xl border border-gray-100 dark:border-gray-700 hover:-translate-y-2 transition-all duration-300">
                  <button 
                    onClick={() => handleDeleteGoal(goal.id)}
                    className="absolute top-4 right-4 text-gray-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>

                  <div className="flex justify-between items-start mb-4">
                    <span className="text-4xl filter drop-shadow-md">{goal.icon}</span>
                    {isComplete && <Trophy className="w-8 h-8 text-yellow-400 animate-bounce" />}
                  </div>
                  
                  <h3 className="text-xl font-bold text-gray-800 dark:text-white mb-1">{goal.name}</h3>
                  <div className="flex justify-between items-end mb-4">
                    <p className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-gray-700 to-gray-900 dark:from-white dark:to-gray-400">
                      ₹{goal.current.toLocaleString()}
                    </p>
                    <p className="text-xs font-bold text-gray-400">/ {goal.target >= 100000 ? (goal.target/100000).toFixed(1) + 'L' : (goal.target/1000).toFixed(0) + 'k'}</p>
                  </div>

                  {/* Progress Bar */}
                  <div className="relative w-full bg-gray-100 dark:bg-gray-700 h-4 rounded-full overflow-hidden shadow-inner">
                    <div 
                      className={`absolute top-0 left-0 h-full rounded-full bg-gradient-to-r ${goal.color} transition-all duration-1000`}
                      style={{ width: `${percent}%` }}
                    ></div>
                    <div className="absolute top-0 left-0 w-full h-full bg-white/20 -skew-x-12 translate-x-[-100%] group-hover:animate-shimmer"></div>
                  </div>

                  <div className="flex justify-between items-center mt-6">
                    <p className="text-sm font-bold text-gray-500">{percent.toFixed(0)}% Done</p>
                    <button 
                      onClick={() => handleAddFunds(goal.id)}
                      disabled={isComplete}
                      className={`text-xs font-bold px-3 py-1 rounded-lg border transition ${
                        isComplete 
                        ? 'border-green-200 text-green-600 bg-green-50' 
                        : 'border-indigo-200 text-indigo-600 hover:bg-indigo-50'
                      }`}
                    >
                      {isComplete ? 'COMPLETED' : '+ ADD FUNDS'}
                    </button>
                  </div>
                </div>
              );
            })}

            <button 
              onClick={() => setShowGoalModal(true)}
              className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-3xl flex flex-col items-center justify-center p-6 text-gray-400 hover:text-indigo-500 hover:border-indigo-400 hover:bg-indigo-50 dark:hover:bg-gray-800 transition-all group min-h-[250px]"
            >
              <div className="bg-gray-100 dark:bg-gray-700 p-4 rounded-full mb-4 group-hover:scale-110 transition">
                <Plus className="w-8 h-8" />
              </div>
              <p className="font-bold text-lg">Create New Goal</p>
            </button>
          </div>
        </div>

        {/* ────────────── MODAL POPUP ────────────── */}
        {showGoalModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-white dark:bg-gray-900 w-full max-w-md rounded-3xl p-8 shadow-2xl border border-gray-100 dark:border-gray-700 transform transition-all scale-100">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-black text-gray-800 dark:text-white">New Target 🎯</h3>
                <button onClick={() => setShowGoalModal(false)} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full">
                  <X className="w-6 h-6 text-gray-500" />
                </button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-gray-500 mb-2">Goal Name</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Dream Bike"
                    className="w-full bg-gray-50 dark:bg-gray-800 border-none rounded-xl p-4 font-bold text-lg focus:ring-2 focus:ring-indigo-500"
                    value={newGoal.name}
                    onChange={(e) => setNewGoal({...newGoal, name: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-500 mb-2">Target Amount (₹)</label>
                  <input 
                    type="number" 
                    placeholder="100000"
                    className="w-full bg-gray-50 dark:bg-gray-800 border-none rounded-xl p-4 font-bold text-lg focus:ring-2 focus:ring-indigo-500"
                    value={newGoal.target}
                    onChange={(e) => setNewGoal({...newGoal, target: e.target.value})}
                  />
                </div>
                
                <button 
                  onClick={handleAddGoal}
                  className="w-full bg-indigo-600 text-white font-bold py-4 rounded-xl text-lg hover:bg-indigo-700 hover:scale-[1.02] transition-all shadow-xl mt-4"
                >
                  Create Goal
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // UPLOAD VIEW
  const UploadView = () => (
    <div className="space-y-12 py-10">
      <Card className="p-12 text-center">
        <div className="max-w-2xl mx-auto">
          <Brain className="w-24 h-24 text-purple-600 mx-auto mb-8" />
          <h2 className="text-5xl font-bold mb-6 text-gray-800 dark:text-white">Upload Your Bank Statement</h2>
          <p className="text-xl text-gray-600 dark:text-gray-300 mb-12">
            CSV, Excel, PDF or Screenshots — 100% private
          </p>
          <FileUploader onTransactions={handleFileUploadComplete} />
          {transactions.length > 0 && (
            <div className="mt-12 p-8 bg-green-50 dark:bg-green-900/30 border-4 border-green-400 dark:border-green-600 rounded-3xl">
              <CheckCircle className="w-16 h-16 text-green-600 dark:text-green-400 mx-auto mb-4" />
              <p className="text-3xl font-black text-green-700 dark:text-green-300">
                Loaded {transactions.length} transactions!
              </p>
            </div>
          )}
        </div>
      </Card>

      {/* SAVINGS GOALS SUMMARY IN UPLOAD VIEW */}
      {transactions.length > 0 && (
        <Card className="p-12 bg-gradient-to-r from-emerald-600 to-teal-700 text-white rounded-3xl shadow-2xl">
          <h2 className="text-5xl font-bold text-center mb-12">Your Savings Goals</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {goals.map(goal => (
              <div key={goal.id} className="bg-white/20 backdrop-blur-xl rounded-3xl p-10 text-center hover:scale-105 transition">
                <Target className="w-20 h-20 mx-auto mb-6" />
                <h3 className="text-3xl font-bold mb-6">{goal.name}</h3>
                <p className={`text-6xl font-black mb-3 ${privacyMode ? 'blur-md select-none' : ''}`}>₹{goal.current.toLocaleString()}</p>
                <p className="text-xl opacity-90 mb-8">of ₹{goal.target.toLocaleString()}</p>
                <div className="w-full bg-white/40 rounded-full h-12 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-yellow-400 to-lime-500 transition-all duration-1500"
                    style={{ width: `${(goal.current / goal.target) * 100}%` }}
                  />
                </div>
                <p className="text-4xl font-black mt-6">
                  {Math.round((goal.current / goal.target) * 100)}%
                </p>
              </div>
            ))}
          </div>
          <p className="text-center text-3xl font-bold mt-12">
            Monthly Surplus: <span className="text-yellow-300">₹{balance.toLocaleString()}</span>
          </p>
        </Card>
      )}
    </div>
  );
  const FraudView = () => {
    const hasFraud = anomalies.length > 0;
    
    return (
      <div className="space-y-8 pb-12">
        {/* SOC HEADER */}
        <div className="bg-black text-white p-10 rounded-3xl shadow-2xl relative overflow-hidden border border-gray-800">
          <div className="absolute top-0 right-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,rgba(220,38,38,0.15),transparent_70%)] animate-pulse"></div>
          
          <div className="relative z-10 text-center">
            <div className="inline-block p-4 rounded-full bg-red-900/30 mb-6 border border-red-500/30">
              <ShieldAlert className="w-16 h-16 text-red-500 animate-pulse" />
            </div>
            <h1 className="text-5xl font-black mb-2 text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-orange-500">
              SECURITY CENTRE
            </h1>
            <p className="text-red-200/60 uppercase tracking-[0.3em] font-bold">
              {hasFraud ? 'Threats Detected' : 'System Secure'}
            </p>
          </div>
        </div>

        {/* THREAT GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Status Monitor */}
          <Card className="p-8 bg-gray-900 border border-gray-800 text-white flex flex-col justify-center items-center">
            <div className={`w-32 h-32 rounded-full border-4 flex items-center justify-center mb-4 ${hasFraud ? 'border-red-500 text-red-500' : 'border-green-500 text-green-500'}`}>
              <div className="text-center">
                <span className="text-4xl font-black block">{anomalies.length}</span>
                <span className="text-xs uppercase font-bold">Alerts</span>
              </div>
            </div>
            <p className="text-gray-400 text-sm">AI Anomaly Scan Complete</p>
          </Card>

          {/* Alert List */}
          <div className="lg:col-span-2 space-y-4">
            {anomalies.length === 0 ? (
              <div className="bg-emerald-900/20 border border-emerald-500/30 p-8 rounded-2xl flex items-center gap-6">
                <CheckCircle className="w-12 h-12 text-emerald-500" />
                <div>
                  <h3 className="text-xl font-bold text-emerald-400">All Systems Normal</h3>
                  <p className="text-emerald-200/70">No duplicate charges or unusually high transactions detected in this period.</p>
                </div>
              </div>
            ) : (
              anomalies.map((a, i) => (
                <div key={i} className="bg-red-900/10 border border-red-500/30 p-6 rounded-2xl flex items-start gap-4 hover:bg-red-900/20 transition">
                  <AlertTriangle className="w-8 h-8 text-red-500 flex-shrink-0" />
                  <div className="flex-1">
                    <div className="flex justify-between items-start">
                      <h4 className="font-bold text-red-400 text-lg">{a.reason}</h4>
                      <span className="bg-red-500/20 text-red-400 px-3 py-1 rounded-full text-xs font-bold">HIGH RISK</span>
                    </div>
                    <p className="text-gray-300 mt-1">
                      Transaction of <strong className="text-white">₹{a.amount}</strong> detected. 
                      Potential duplicate or outlier.
                    </p>
                    <p className="text-xs text-gray-500 mt-2">Detected on {a.date}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  };
  const TaxView = () => {
    // Logic (Keep existing logic but enhance presentation)
    const credits = processed.filter(t => t.type === 'credit');
    const debits = processed.filter(t => t.type === 'debit');
    const totalIncome = credits.reduce((sum, t) => sum + t.amount, 0);
    
    // Auto-detect deductions
    const hasInsurance = debits.some(t => /insurance|mediclaim|policy/i.test(t.description));
    const hasPF = debits.some(t => /ppf|epf|provident/i.test(t.description));
    const hasHomeLoan = debits.some(t => /home loan|housing/i.test(t.description));
    
    // Mock calculations for demo (replace with real math if needed)
    const deductions = (hasInsurance ? 25000 : 0) + (hasPF ? 150000 : 0) + (hasHomeLoan ? 200000 : 0);
    const taxableIncome = Math.max(0, totalIncome - 500000 - deductions);
    const taxPayable = taxableIncome * 0.1; // Simple 10% assumption

    return (
      <div className="space-y-8 pb-12">
        <div className="text-center mb-8">
          <h1 className="text-5xl font-black bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent mb-2">
            Tax Optimizer
          </h1>
          <p className="text-gray-500">Auto-detected deductions from your statements</p>
        </div>

        {/* TAX SUMMARY CARD */}
        <div className="bg-slate-900 text-white rounded-3xl p-10 shadow-2xl flex flex-col md:flex-row items-center justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/20 rounded-full blur-3xl -mr-32 -mt-32"></div>
          
          <div className="relative z-10 space-y-2">
            <p className="text-emerald-400 font-bold tracking-widest uppercase text-sm">Projected Tax</p>
            <h2 className="text-6xl font-black">₹{taxPayable.toLocaleString()}</h2>
            <p className="text-slate-400">Based on Old Regime (Approx)</p>
          </div>

          <div className="relative z-10 mt-8 md:mt-0 flex gap-4">
             <div className="text-right">
                <p className="text-sm text-slate-400">Total Deductions Found</p>
                <p className="text-3xl font-bold text-white">₹{deductions.toLocaleString()}</p>
             </div>
             <div className="h-16 w-1 bg-slate-700 rounded-full"></div>
             <div className="text-left">
                <p className="text-sm text-slate-400">Taxable Income</p>
                <p className="text-3xl font-bold text-white">₹{taxableIncome.toLocaleString()}</p>
             </div>
          </div>
        </div>

        {/* DEDUCTION DETECTOR */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card className={`p-6 border-l-4 ${hasPF ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' : 'border-slate-300 opacity-60'}`}>
            <div className="flex justify-between items-start mb-3">
              <h3 className="font-bold text-lg">Section 80C</h3>
              {hasPF ? <CheckCircle className="text-emerald-600" /> : <AlertOctagon className="text-slate-400" />}
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">Investments (PPF, ELSS, EPF)</p>
            <p className="text-2xl font-black mt-2">{hasPF ? 'Detected' : 'Not Found'}</p>
          </Card>

          <Card className={`p-6 border-l-4 ${hasInsurance ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' : 'border-slate-300 opacity-60'}`}>
            <div className="flex justify-between items-start mb-3">
              <h3 className="font-bold text-lg">Section 80D</h3>
              {hasInsurance ? <CheckCircle className="text-emerald-600" /> : <AlertOctagon className="text-slate-400" />}
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">Health Insurance Premium</p>
            <p className="text-2xl font-black mt-2">{hasInsurance ? 'Detected' : 'Not Found'}</p>
          </Card>

          <Card className={`p-6 border-l-4 ${hasHomeLoan ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' : 'border-slate-300 opacity-60'}`}>
            <div className="flex justify-between items-start mb-3">
              <h3 className="font-bold text-lg">Sec 24(b)</h3>
              {hasHomeLoan ? <CheckCircle className="text-emerald-600" /> : <AlertOctagon className="text-slate-400" />}
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">Home Loan Interest</p>
            <p className="text-2xl font-black mt-2">{hasHomeLoan ? 'Detected' : 'Not Found'}</p>
          </Card>
        </div>
      </div>
    );
  };
  const PortfolioView = () => {
    // Logic
    const investments = processed.filter(t => /zerodha|groww|kuvera|coin|sip|mutual|stock/i.test(t.description));
    const totalInvested = investments.reduce((sum, t) => sum + t.amount, 0);
    const currentValue = totalInvested * 1.12; // 12% mock return
    const gain = currentValue - totalInvested;
    
    // Millionaire Calculator
    const monthlyContribution = totalInvested / 12; // Rough avg
    const target = 10000000; // 1 Crore
    const yearsToGoal = monthlyContribution > 0 
      ? (Math.log(target / (monthlyContribution * 12)) / Math.log(1.12)) // Simplified compounding log
      : 99;

    return (
      <div className="space-y-8 pb-12">
        <div className="text-center mb-8">
           <h1 className="text-5xl font-black bg-gradient-to-r from-amber-500 to-orange-600 bg-clip-text text-transparent mb-2">
            Wealth Terminal
          </h1>
          <p className="text-gray-500">Live Portfolio Tracking</p>
        </div>

        {/* MAIN ASSET CARD */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-8 bg-slate-900 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 p-6 opacity-20">
              <Landmark className="w-40 h-40 text-amber-500" />
            </div>
            <div className="relative z-10">
              <p className="text-amber-500 font-bold uppercase tracking-widest text-xs mb-2">Total Net Assets</p>
              <h2 className="text-6xl font-black mb-4">₹{Math.round(currentValue).toLocaleString()}</h2>
              
              <div className="flex gap-4">
                <div className="bg-green-500/20 px-4 py-2 rounded-lg border border-green-500/30">
                  <p className="text-xs text-green-400 font-bold">Total Gain</p>
                  <p className="text-xl font-bold text-green-400">+₹{Math.round(gain).toLocaleString()}</p>
                </div>
                <div className="bg-white/10 px-4 py-2 rounded-lg border border-white/10">
                   <p className="text-xs text-gray-400 font-bold">Invested</p>
                   <p className="text-xl font-bold">₹{Math.round(totalInvested).toLocaleString()}</p>
                </div>
              </div>
            </div>
          </Card>

          {/* ROAD TO 1 CRORE */}
          <Card className="p-8 bg-gradient-to-br from-indigo-600 to-blue-700 text-white flex flex-col justify-center">
             <div className="flex items-center gap-4 mb-6">
               <div className="bg-white/20 p-3 rounded-full">
                 <TrendingUp className="w-8 h-8 text-white" />
               </div>
               <div>
                 <h3 className="text-2xl font-bold">Road to ₹1 Crore</h3>
                 <p className="text-indigo-200 text-sm">Based on current monthly investment</p>
               </div>
             </div>
             
             {monthlyContribution > 0 ? (
               <div>
                 <p className="text-5xl font-black mb-2">{Math.abs(yearsToGoal).toFixed(1)} <span className="text-2xl font-medium">Years</span></p>
                 <p className="text-indigo-200">Keep investing ₹{Math.round(monthlyContribution).toLocaleString()}/mo to hit your goal.</p>
                 <div className="mt-6 w-full bg-black/20 h-3 rounded-full overflow-hidden">
                    <div className="h-full bg-white/80 w-1/12 animate-pulse"></div>
                 </div>
               </div>
             ) : (
               <p className="text-xl font-bold text-indigo-100">Start investing to see your forecast!</p>
             )}
          </Card>
        </div>

        {/* HOLDINGS LIST */}
        <Card className="p-8">
           <h3 className="text-xl font-bold mb-6">Recent Investments Detected</h3>
           {investments.length === 0 ? (
             <p className="text-gray-500 italic">No investment transactions found in uploaded statements.</p>
           ) : (
             <div className="space-y-3">
               {investments.slice(0, 5).map((t, i) => (
                 <div key={i} className="flex justify-between items-center p-4 bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700">
                   <div className="flex items-center gap-3">
                     <div className="bg-amber-100 dark:bg-amber-900/30 p-2 rounded-lg">
                       <PieChart className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                     </div>
                     <span className="font-bold text-gray-700 dark:text-gray-200">{t.description}</span>
                   </div>
                   <span className="font-bold text-emerald-600">₹{t.amount.toLocaleString()}</span>
                 </div>
               ))}
             </div>
           )}
        </Card>
      </div>
    );
  };
  const BudgetView = () => {
    // ────────────── LOGIC ENGINE ──────────────
    const [selectedMonth, setSelectedMonth] = useState(null);

    // 1. ADVANCED CATEGORIZER (Needs vs Wants vs Savings)
    const categorizeBudget = (desc) => {
      const d = desc.toLowerCase();
      // SAVINGS
      if (/zerodha|groww|sip|mutual|stock|ppf|nps|rd|fd|invest|save/i.test(d)) 
        return { type: 'Savings', icon: PiggyBank, color: 'text-emerald-500', bg: 'bg-emerald-500' };
      
      // NEEDS (Fixed, Survival)
      if (/rent|emi|house|loan|electricity|bill|gas|water|petrol|fuel|grocer|milk|veg|doctor|med|hospital|school|fee|education|insurance/i.test(d)) 
        return { type: 'Needs', icon: Home, color: 'text-blue-500', bg: 'bg-blue-500' };
      
      // WANTS (Discretionary)
      if (/zomato|swiggy|uber|ola|netflix|prime|movie|spa|salon|shop|amazon|flipkart|clothes|shoe|apple|gadget|bar|pub|party|trip|hotel/i.test(d)) 
        return { type: 'Wants', icon: CreditCard, color: 'text-purple-500', bg: 'bg-purple-500' };
      
      return { type: 'Wants', icon: CreditCard, color: 'text-gray-400', bg: 'bg-gray-400' }; // Default to Wants if unknown (safer for budgeting)
    };

    // 2. DATA AGGREGATION
    const safeProcessed = processed || [];
    const credits = safeProcessed.filter(t => t.type === 'credit');
    const debits = safeProcessed.filter(t => t.type === 'debit');

    const totalIncome = credits.reduce((sum, t) => sum + t.amount, 0) || 1; // Avoid NaN
    
    let needs = 0, wants = 0, savings = 0;
    const itemized = { Needs: [], Wants: [], Savings: [] };

    debits.forEach(t => {
      const { type } = categorizeBudget(t.description);
      if (type === 'Needs') needs += t.amount;
      if (type === 'Wants') wants += t.amount;
      if (type === 'Savings') savings += t.amount;
      
      // Keep top 5 biggest expenses per category for drill-down
      itemized[type].push(t);
    });

    // Sort itemized lists
    Object.keys(itemized).forEach(k => itemized[k].sort((a,b) => b.amount - a.amount));

    // Calculate Percentages
    const needsPct = (needs / totalIncome) * 100;
    const wantsPct = (wants / totalIncome) * 100;
    const savingsPct = ((totalIncome - needs - wants) / totalIncome) * 100; // Real savings (Income - Spend)
    
    // 3. MONTHLY TREND ENGINE
    const monthlyTrend = {};
    debits.forEach(t => {
      if (!t.date) return;
      const d = new Date(t.date);
      const key = `${d.toLocaleString('default', { month: 'short' })}` ;
      if (!monthlyTrend[key]) monthlyTrend[key] = 0;
      monthlyTrend[key] += t.amount;
    });
    
    // Convert to array for graph
    const trendData = Object.entries(monthlyTrend).map(([m, val]) => ({ month: m, amount: val }));
    // Sort logic (rough assumption of chronological order based on input)
    const maxMonthSpend = Math.max(...trendData.map(d => d.amount)) || 1;

    return (
      <div className="space-y-8 pb-12">
        {/* HERO SECTION */}
        <div className="text-center mb-8">
          <h1 className="text-5xl font-black bg-gradient-to-r from-emerald-500 to-teal-600 bg-clip-text text-transparent mb-2">
            Budget Command Center
          </h1>
          <p className="text-gray-500 dark:text-gray-400">The 50/30/20 Gold Standard</p>
        </div>

        {/* 1. THE 50/30/20 DASHBOARD */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* NEEDS CARD */}
          <Card className="relative overflow-hidden border-none shadow-2xl bg-gradient-to-br from-blue-50 to-white dark:from-slate-800 dark:to-slate-900">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <Home className="w-32 h-32 text-blue-600" />
            </div>
            <div className="p-8 relative z-10">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-2xl font-bold text-blue-700 dark:text-blue-400">Needs</h3>
                <span className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-xs font-bold">Target: 50%</span>
              </div>
              <p className="text-5xl font-black text-slate-800 dark:text-white mb-2">
                {needsPct.toFixed(0)}%
              </p>
              <p className="text-slate-500 mb-6">₹{needs.toLocaleString()} spent</p>
              
              {/* Progress Bar */}
              <div className="w-full bg-blue-100 dark:bg-slate-700 h-4 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-1000 ${needsPct > 50 ? 'bg-red-500' : 'bg-blue-500'}`} 
                  style={{ width: `${Math.min(needsPct, 100)}%` }}
                />
              </div>
              <p className="text-xs mt-2 text-right font-bold text-slate-400">
                {needsPct > 50 ? '⚠️ Over Budget' : '✅ Within Limit'}
              </p>
            </div>
          </Card>

          {/* WANTS CARD */}
          <Card className="relative overflow-hidden border-none shadow-2xl bg-gradient-to-br from-purple-50 to-white dark:from-slate-800 dark:to-slate-900">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <CreditCard className="w-32 h-32 text-purple-600" />
            </div>
            <div className="p-8 relative z-10">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-2xl font-bold text-purple-700 dark:text-purple-400">Wants</h3>
                <span className="bg-purple-100 text-purple-700 px-3 py-1 rounded-full text-xs font-bold">Target: 30%</span>
              </div>
              <p className="text-5xl font-black text-slate-800 dark:text-white mb-2">
                {wantsPct.toFixed(0)}%
              </p>
              <p className="text-slate-500 mb-6">₹{wants.toLocaleString()} spent</p>
              
              <div className="w-full bg-purple-100 dark:bg-slate-700 h-4 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-1000 ${wantsPct > 30 ? 'bg-red-500' : 'bg-purple-500'}`} 
                  style={{ width: `${Math.min(wantsPct, 100)}%` }}
                />
              </div>
              <p className="text-xs mt-2 text-right font-bold text-slate-400">
                {wantsPct > 30 ? '⚠️ Stop Spending!' : '✅ Enjoy Life'}
              </p>
            </div>
          </Card>

          {/* SAVINGS CARD */}
          <Card className="relative overflow-hidden border-none shadow-2xl bg-gradient-to-br from-emerald-50 to-white dark:from-slate-800 dark:to-slate-900">
            <div className="absolute top-0 right-0 p-4 opacity-10">
              <PiggyBank className="w-32 h-32 text-emerald-600" />
            </div>
            <div className="p-8 relative z-10">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">Savings</h3>
                <span className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold">Target: 20%</span>
              </div>
              <p className={`text-5xl font-black mb-2 ${savingsPct < 20 ? 'text-red-500' : 'text-emerald-600'}`}>
                {savingsPct.toFixed(0)}%
              </p>
              <p className="text-slate-500 mb-6">₹{Math.max(0, totalIncome - needs - wants).toLocaleString()} retained</p>
              
              <div className="w-full bg-emerald-100 dark:bg-slate-700 h-4 rounded-full overflow-hidden">
                <div 
                  className={`h-full rounded-full transition-all duration-1000 ${savingsPct < 20 ? 'bg-red-500' : 'bg-emerald-500'}`} 
                  style={{ width: `${Math.min(Math.max(savingsPct, 0), 100)}%` }}
                />
              </div>
              <p className="text-xs mt-2 text-right font-bold text-slate-400">
                {savingsPct < 20 ? '⚠️ Save More!' : '✅ Wealth Building'}
              </p>
            </div>
          </Card>
        </div>

        {/* 2. TREND GRAPH & VERDICT */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* MONTHLY TREND GRAPH */}
          <Card className="p-8 bg-slate-900 text-white shadow-2xl border border-slate-700">
            <h3 className="text-2xl font-bold mb-6 flex items-center gap-2">
              <TrendingDown className="w-6 h-6 text-cyan-400" /> Spending Trend
            </h3>
            
            <div className="flex items-end justify-between h-48 gap-4 px-2">
              {trendData.slice(-6).map((d, i) => {
                 const height = (d.amount / maxMonthSpend) * 100;
                 return (
                   <div key={i} className="flex-1 flex flex-col items-center group">
                     <div className="w-full bg-slate-800 rounded-t-lg relative overflow-hidden transition-all duration-500 hover:bg-slate-700" style={{ height: `${height}%` }}>
                        <div className="absolute bottom-0 w-full bg-cyan-500/20 h-full group-hover:bg-cyan-500/40 transition-colors"></div>
                        <div className="absolute top-0 w-full h-1 bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.8)]"></div>
                     </div>
                     <p className="text-xs mt-3 text-slate-400 font-bold">{d.month}</p>
                     <p className="text-[10px] text-slate-500">₹{(d.amount/1000).toFixed(0)}k</p>
                   </div>
                 )
              })}
            </div>
          </Card>

          {/* AI VERDICT */}
          <Card className="p-8 bg-white dark:bg-gray-800 flex flex-col justify-center">
            <h3 className="text-2xl font-bold text-slate-800 dark:text-white mb-6">AI Verdict</h3>
            
            <div className="space-y-6">
              {savingsPct >= 20 ? (
                <div className="flex gap-4 items-start">
                  <div className="bg-emerald-100 p-3 rounded-full">
                    <Check className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div>
                    <h4 className="font-bold text-lg text-emerald-700 dark:text-emerald-400">Excellent Discipline</h4>
                    <p className="text-slate-600 dark:text-slate-300">You are saving <strong>{savingsPct.toFixed(1)}%</strong> of your income. Keep this up and you will hit your goals early.</p>
                  </div>
                </div>
              ) : (
                 <div className="flex gap-4 items-start">
                  <div className="bg-red-100 p-3 rounded-full">
                    <AlertOctagon className="w-6 h-6 text-red-600" />
                  </div>
                  <div>
                    <h4 className="font-bold text-lg text-red-700 dark:text-red-400">Budget Breach</h4>
                    <p className="text-slate-600 dark:text-slate-300">Your savings are too low ({savingsPct.toFixed(1)}%). Try to cut <strong>₹{Math.round((20 - savingsPct)/100 * totalIncome).toLocaleString()}</strong> from your 'Wants' category.</p>
                  </div>
                </div>
              )}

              <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                <p className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-2">Top Budget Leaks (Wants)</p>
                {itemized.Wants.slice(0, 3).map((t, i) => (
                  <div key={i} className="flex justify-between items-center py-2 border-b border-slate-200 dark:border-slate-700 last:border-0">
                    <span className="text-slate-700 dark:text-slate-300 truncate w-32">{t.description}</span>
                    <span className="font-bold text-red-500">₹{t.amount.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  };
 const InsightsView = () => {
    // ────────────── LOGIC ENGINES ──────────────

    // 1. CATEGORIZATION
    const categorize = (desc) => {
      if (!desc) return 'General 📦'; 
      const d = desc.toLowerCase();
      if (/zomato|swiggy|kfc|mcdonald|pizza|burger|coffee|starbucks|cafe|restaurant|dining|food/i.test(d)) return 'Dining 🍔';
      if (/uber|ola|rapido|fuel|petrol|shell|bpcl|hpcl|parking|toll|metro|train|flight|bus/i.test(d)) return 'Travel 🚖';
      if (/dmart|bigbasket|blinkit|zepto|grofers|milk|dairy|kirana|market|store|fresh/i.test(d)) return 'Groceries 🥦';
      if (/amazon|flipkart|myntra|ajio|zara|h&m|nike|shopping|clothes|fashion/i.test(d)) return 'Shopping 🛍️';
      if (/netflix|spotify|prime|hotstar|youtube|movie|cinema|bookmyshow|game|steam/i.test(d)) return 'Entertainment 🎬';
      if (/hospital|pharmacy|medplus|apollo|doctor|clinic|health|gym|cult|fit/i.test(d)) return 'Health 🏥';
      if (/rent|electricity|bescom|water|gas|broadband|jio|airtel|vi|bill/i.test(d)) return 'Bills 💡';
      if (/zerodha|groww|sip|mutual|stock|invest/i.test(d)) return 'Investments 📈';
      return 'General 📦';
    };

    // 2. WEEKDAY ANALYSIS (Safe & Scaled)
    const getWeekdayStats = () => {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const stats = new Array(7).fill(0);
      
      // Safety check for empty data
      const safeProcessed = processed || [];
      
      safeProcessed.filter(t => t.type === 'debit').forEach(t => {
        if (!t.date) return;
        const d = new Date(t.date);
        if (!isNaN(d)) {
           const dayIndex = d.getDay();
           stats[dayIndex] += t.amount;
        }
      });
      return days.map((day, i) => ({ day, amount: stats[i] }));
    };

    // 3. SUBSCRIPTION FINDER
    const findRecurring = () => {
      const merchantMap = {};
      const safeProcessed = processed || [];
      safeProcessed.filter(t => t.type === 'debit' && t.description).forEach(t => {
        let cleanName = (t.description || "").replace(/\d|\/|-/g, '').trim().toUpperCase();
        if (cleanName.length < 3) cleanName = t.description.toUpperCase();
        if (!merchantMap[cleanName]) merchantMap[cleanName] = [];
        merchantMap[cleanName].push(t);
      });

      const subs = [];
      Object.entries(merchantMap).forEach(([name, txs]) => {
        if (txs.length >= 2) {
          const amounts = txs.map(t => t.amount);
          const avg = amounts.reduce((a, b) => a + b) / amounts.length;
          const isStable = amounts.every(a => Math.abs(a - avg) < 10);
          const isKnown = /NETFLIX|SPOTIFY|APPLE|GOOGLE|PRIME|HOTSTAR|GYM|AIRTEL|JIO/i.test(name);
          if (isStable || isKnown) subs.push({ name, amount: avg, count: txs.length });
        }
      });
      return subs.sort((a, b) => b.amount - a.amount);
    };

    // ────────────── DATA PREP ──────────────
    const safeProcessed = processed || [];
    const debits = safeProcessed.filter(t => t.type === 'debit');
    const totalSpent = debits.reduce((sum, t) => sum + t.amount, 0) || 1;

    // Categorization Logic
    const catTotals = {};
    debits.forEach(t => {
      const c = categorize(t.description);
      catTotals[c] = (catTotals[c] || 0) + t.amount;
    });
    const sortedCats = Object.entries(catTotals).sort(([,a], [,b]) => b - a).slice(0, 5);

    // Heatmap Logic
    const weekdayStats = getWeekdayStats();
    const maxDaySpend = Math.max(...weekdayStats.map(d => d.amount)) || 1; // Prevent div by zero
    const busiestDayObj = [...weekdayStats].sort((a, b) => b.amount - a.amount)[0];

    // Personality Logic
    const topCatName = sortedCats[0]?.[0] || 'General';
    const personality = 
      topCatName.includes('Invest') ? { title: 'The Wealth Builder', desc: 'Prioritizing the future.', color: 'from-green-400 to-emerald-600' } :
      topCatName.includes('Dining') ? { title: 'The Foodie', desc: 'Taste buds over bank balance.', color: 'from-orange-400 to-red-600' } :
      topCatName.includes('Shop')   ? { title: 'The Shopaholic', desc: 'Retail therapy expert.', color: 'from-pink-400 to-rose-600' } :
      topCatName.includes('Travel') ? { title: 'The Explorer', desc: 'Collecting memories.', color: 'from-blue-400 to-cyan-600' } :
      { title: 'The Balanced Spender', desc: 'Keeping it steady.', color: 'from-gray-400 to-slate-600' };

    const subscriptions = findRecurring();

    return (
      <div className="space-y-8 pb-12">
        {/* HEADER */}
        <div className="text-center mb-10">
          <h1 className="text-5xl font-black bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent mb-2">
            Financial DNA
          </h1>
          <p className="text-gray-500">AI analysis of {safeProcessed.length} transactions</p>
        </div>

        {/* 1. PERSONALITY HEADER */}
        <Card className={`p-1 text-white border-none shadow-2xl bg-gradient-to-r ${personality.color}`}>
          <div className="bg-black/20 backdrop-blur-sm p-8 rounded-xl flex items-center gap-6">
            <div className="p-4 bg-white/20 rounded-full shadow-inner">
              <Award className="w-12 h-12 text-white" />
            </div>
            <div>
              <p className="uppercase text-xs font-bold tracking-widest opacity-80">Your Persona</p>
              <h2 className="text-4xl font-black">{personality.title}</h2>
              <p className="text-lg opacity-90">{personality.desc}</p>
            </div>
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          
          {/* 2. SPENDING BREAKDOWN (Enhanced Visibility) */}
          <Card className="p-8 bg-white dark:bg-gray-800 shadow-xl">
             <div className="flex justify-between items-end mb-6">
                <h3 className="text-2xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
                  <PieChart className="w-6 h-6 text-indigo-500" /> Spending Mix
                </h3>
             </div>
             
             <div className="space-y-6">
                {sortedCats.length === 0 ? (
                  <p className="text-gray-500 text-center py-4">No spending data found.</p>
                ) : (
                  sortedCats.map(([cat, amount], i) => {
                    const percent = ((amount / totalSpent) * 100);
                    // Icons for categories
                    const Icon = cat.includes('Dining') ? '🍔' : cat.includes('Travel') ? '🚖' : cat.includes('Shop') ? '🛍️' : '📦';
                    
                    return (
                      <div key={i} className="group cursor-pointer">
                        <div className="flex justify-between text-sm font-bold mb-2 text-gray-700 dark:text-gray-200">
                          <div className="flex items-center gap-3">
                            <span className="bg-indigo-50 dark:bg-indigo-900/30 p-2 rounded-lg text-lg">{Icon}</span>
                            <span>{cat.split(' ')[0]}</span>
                          </div>
                          <div className="text-right">
                            <span className="block">₹{amount.toLocaleString()}</span>
                            <span className="text-xs text-gray-400 font-normal">{percent.toFixed(1)}%</span>
                          </div>
                        </div>
                        {/* Progress Bar with Glow */}
                        <div className="w-full bg-gray-100 dark:bg-gray-700 h-3 rounded-full overflow-hidden shadow-inner">
                          <div 
                            className={`h-full rounded-full transition-all duration-1000 ease-out shadow-lg ${
                              i === 0 ? 'bg-gradient-to-r from-blue-500 to-indigo-600 shadow-indigo-500/50' : 
                              i === 1 ? 'bg-gradient-to-r from-purple-500 to-pink-600 shadow-pink-500/50' : 
                              'bg-gradient-to-r from-gray-400 to-gray-500'
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
             </div>
          </Card>

          {/* 3. GOD-LEVEL HEATMAP */}
          <Card className="p-8 bg-slate-900 text-white shadow-2xl border border-slate-700 relative overflow-hidden">
            {/* Background Glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-32 bg-indigo-500/20 blur-3xl rounded-full pointer-events-none"></div>

            <div className="flex justify-between items-center mb-8 relative z-10">
              <h3 className="text-2xl font-bold flex items-center gap-2">
                <Calendar className="w-6 h-6 text-indigo-400" /> 
                <span className="bg-gradient-to-r from-indigo-200 to-white bg-clip-text text-transparent">Weekly Rhythm</span>
              </h3>
              <div className="text-right">
                <p className="text-xs text-slate-400 uppercase tracking-wider">Peak Day</p>
                <p className="text-xl font-black text-indigo-300">{busiestDayObj?.day || 'None'}</p>
              </div>
            </div>

            {/* The Graph */}
            <div className="flex items-end justify-between h-56 gap-3 relative z-10">
              {weekdayStats.map((stat, i) => {
                // Determine height (ensure at least 5% so it shows something)
                const heightPercent = maxDaySpend > 0 ? (stat.amount / maxDaySpend) * 100 : 0;
                const isMax = stat.amount === maxDaySpend && maxDaySpend > 0;

                return (
                  <div key={i} className="flex-1 flex flex-col items-center group relative h-full justify-end">
                    
                    {/* Tooltip (Hover) */}
                    <div className="absolute -top-12 opacity-0 group-hover:opacity-100 transition-all duration-300 bg-white text-slate-900 text-xs font-bold px-2 py-1 rounded shadow-lg -translate-y-2 group-hover:translate-y-0 pointer-events-none whitespace-nowrap z-20">
                      ₹{stat.amount.toLocaleString()}
                    </div>

                    {/* Crown for Top Day */}
                    {isMax && (
                      <div className="mb-2 animate-bounce">
                        <span className="text-xl">👑</span>
                      </div>
                    )}

                    {/* The Bar */}
                    <div 
                      className={`w-full rounded-t-lg transition-all duration-700 ease-out group-hover:brightness-125 ${
                        isMax 
                          ? 'bg-gradient-to-t from-indigo-600 via-purple-500 to-orange-400 shadow-[0_0_20px_rgba(168,85,247,0.5)]' 
                          : 'bg-gradient-to-t from-slate-800 to-slate-600 hover:to-slate-500'
                      }`}
                      style={{ 
                        height: `${Math.max(heightPercent, 2)}%`, // Min height 2%
                        minHeight: '4px'
                      }}
                    ></div>

                    {/* Day Label */}
                    <p className={`text-xs mt-3 font-medium transition-colors ${isMax ? 'text-indigo-300' : 'text-slate-500 group-hover:text-white'}`}>
                      {stat.day}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
        
        {/* 4. VAMPIRE SUBSCRIPTIONS ROW */}
        <Card className="p-8 border-l-4 border-red-500 bg-white dark:bg-gray-800 shadow-lg">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-4">
              <div className="bg-red-100 dark:bg-red-900/30 p-4 rounded-full">
                <Zap className="w-8 h-8 text-red-600" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-800 dark:text-white">Recurring Costs</h3>
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                  {subscriptions.length} subscriptions detected
                </p>
              </div>
            </div>
            
            <div className="flex gap-4 overflow-x-auto pb-2 w-full md:w-auto">
              {subscriptions.length === 0 ? (
                <span className="text-gray-400 italic">No subscriptions found.</span>
              ) : (
                subscriptions.map((sub, i) => (
                  <div key={i} className="flex-shrink-0 bg-gray-50 dark:bg-gray-700 px-5 py-3 rounded-xl border border-gray-100 dark:border-gray-600">
                    <p className="font-bold text-gray-700 dark:text-white text-sm">{sub.name}</p>
                    <p className="font-black text-red-500">₹{Math.round(sub.amount)}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </Card>
      </div>
    );
  };
  // ─────────────────────────────────────────────────────────────
  // 🧠 FINGPT GOD MODE: NATURAL LANGUAGE ENGINE (PEAK VERSION)
  // ─────────────────────────────────────────────────────────────
  const FinGPTView = () => {
    const [input, setInput] = useState("");
    const [messages, setMessages] = useState([
      { role: 'bot', text: "I am FinAI Ultra 🧠. I can analyze everything.\n\nTry:\n• \"What is my last transaction?\"\n• \"How many times was money credited?\"\n• \"What did I spend the most on?\"\n• \"Highest spend last month?\"" }
    ]);
    const [isTyping, setIsTyping] = useState(false);
    const msgsRef = useRef(null);

    useEffect(() => msgsRef.current?.scrollIntoView({ behavior: "smooth" }), [messages, isTyping]);

    // --- 1. HELPER: DATE PARSER ---
    const filterByDate = (data, query) => {
      const now = new Date();
      const q = query.toLowerCase();
      
      if (q.includes('last month')) {
        const lastMonth = new Date();
        lastMonth.setMonth(now.getMonth() - 1);
        return data.filter(t => {
          const d = new Date(t.date);
          return d.getMonth() === lastMonth.getMonth() && d.getFullYear() === lastMonth.getFullYear();
        });
      }
      if (q.includes('this month')) {
        return data.filter(t => {
          const d = new Date(t.date);
          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        });
      }
      if (q.includes('last 7 days') || q.includes('last week')) {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(now.getDate() - 7);
        return data.filter(t => new Date(t.date) >= sevenDaysAgo);
      }
      return data; 
    };

    // --- 2. MAIN LOGIC ENGINE ---
    const generateResponse = (query) => {
      const q = query.toLowerCase();
      let data = processed || [];
      
      // A. DETECT CONTEXT (Income vs Expense)
      const isCreditQuery = q.includes('credit') || q.includes('income') || q.includes('received') || q.includes('deposit');
      const baseData = data.filter(t => isCreditQuery ? t.type === 'credit' : t.type === 'debit');

      // B. APPLY DATE FILTER
      const filteredData = filterByDate(baseData, q);

      if (filteredData.length === 0) return "No transactions found for this criteria.";

      // C. INTENT: "WHAT DID I SPEND MOST ON?" (Aggregation)
      if (q.includes('most on') || q.includes('top category') || q.includes('where did i spend')) {
        // Group by Category
        const groups = {};
        filteredData.forEach(t => {
          const key = t.category || "General";
          groups[key] = (groups[key] || 0) + t.amount;
        });
        
        // Sort to find top
        const sortedGroups = Object.entries(groups).sort(([,a], [,b]) => b - a);
        const [topName, topAmount] = sortedGroups[0];
        
        return `🏆 **Top Spending Category:**\nYou spent the most on **${topName}** (${sortedGroups.length} categories found).\n\n💰 Amount: **₹${topAmount.toLocaleString()}**`;
      }

      // D. INTENT: "HIGHEST / LARGEST TRANSACTION"
      if (q.includes('high') || q.includes('big') || q.includes('largest') || q.includes('max')) {
        const max = [...filteredData].sort((a,b) => b.amount - a.amount)[0];
        return `📈 **Highest ${isCreditQuery ? 'Credit' : 'Expense'}:**\n${max.description}\n**₹${max.amount.toLocaleString()}** on ${max.date}`;
      }

      // E. INTENT: "MOST RECENT / LAST"
      if (q.includes('recent') || q.includes('last') || q.includes('latest')) {
         const last = filteredData[0]; // Already sorted by date
         return `🕒 **Last ${isCreditQuery ? 'Credit' : 'Transaction'}:**\n${last.description}\n**₹${last.amount.toLocaleString()}** on ${last.date}`;
      }

      // F. INTENT: "COUNT / HOW MANY TIMES"
      if (q.includes('many') || q.includes('times') || q.includes('count')) {
        return `🔢 **Frequency:**\nMoney was ${isCreditQuery ? 'credited' : 'debited'} **${filteredData.length} times** in this period.`;
      }

      // G. INTENT: SPECIFIC SEARCH (e.g. "Swiggy")
      const stopWords = ['how', 'much', 'did', 'i', 'spend', 'spent', 'on', 'the', 'a', 'in', 'at', 'for', 'is', 'my', 'total', 'average', 'count', 'many', 'times', 'was', 'last', 'month', 'week', 'year', 'days', 'credited', 'money'];
      const words = q.replace(/[?.,]/g, '').split(' ');
      const searchTerms = words.filter(w => !stopWords.includes(w) && w.length > 2);

      if (searchTerms.length > 0) {
        const term = searchTerms[searchTerms.length - 1];
        const matches = filteredData.filter(t => 
          t.description.toLowerCase().includes(term) || 
          t.category.toLowerCase().includes(term)
        );
        
        if (matches.length > 0) {
          const total = matches.reduce((a, b) => a + b.amount, 0);
          return `🔎 Found **${matches.length}** transactions for "**${term}**":\n\n💰 Total: **₹${total.toLocaleString()}**`;
        } else {
           return `I couldn't find any ${isCreditQuery ? 'credits' : 'spending'} related to "${term}".`;
        }
      }

      // H. DEFAULT: TOTAL SUM
      const total = filteredData.reduce((a, b) => a + b.amount, 0);
      return `💰 **Total ${isCreditQuery ? 'Income' : 'Spending'}:**\n**₹${total.toLocaleString()}** across ${filteredData.length} transactions.`;
    };

    const handleSend = (textOverride = null) => {
      const userText = textOverride || input;
      if (!userText.trim()) return;

      setMessages(prev => [...prev, { role: 'user', text: userText }]);
      setInput("");
      setIsTyping(true);

      setTimeout(() => {
        const response = generateResponse(userText);
        setMessages(prev => [...prev, { role: 'bot', text: response }]);
        setIsTyping(false);
      }, 800);
    };

    return (
      <div className="h-[600px] flex flex-col relative">
        <div className="text-center mb-6">
          <h1 className="text-5xl font-black bg-gradient-to-r from-fuchsia-600 to-purple-600 bg-clip-text text-transparent mb-2">
            FinAI Ultra
          </h1>
          <p className="text-gray-500">Ask about credits, debits, or spending habits.</p>
        </div>

        <Card className="flex-1 flex flex-col bg-white dark:bg-gray-900 shadow-2xl overflow-hidden border border-gray-200 dark:border-gray-800">
          
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50 dark:bg-black/20 scroll-smooth">
            {messages.map((m, i) => (
              <div key={i} className={`flex gap-4 ${m.role === 'user' ? 'flex-row-reverse' : ''} animate-in slide-in-from-bottom-2 duration-300`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 shadow-lg ${m.role === 'bot' ? 'bg-gradient-to-br from-fuchsia-600 to-purple-600 text-white' : 'bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-200'}`}>
                  {m.role === 'bot' ? <Sparkles className="w-5 h-5" /> : <User className="w-5 h-5" />}
                </div>
                <div className={`max-w-[85%] p-4 rounded-2xl shadow-sm whitespace-pre-wrap leading-relaxed ${m.role === 'user' ? 'bg-gray-800 text-white rounded-tr-none' : 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 rounded-tl-none border border-gray-100 dark:border-gray-700'}`}>
                  {m.text.split('**').map((part, index) => index % 2 === 1 ? <strong key={index} className="text-indigo-600 dark:text-indigo-400">{part}</strong> : part)}
                </div>
              </div>
            ))}
            {isTyping && <div className="text-gray-400 text-sm animate-pulse ml-14">Thinking...</div>}
            <div ref={msgsRef} />
          </div>

          <div className="p-4 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800">
            {/* Quick Chips */}
            <div className="flex gap-2 mb-4 overflow-x-auto pb-2 scrollbar-hide">
              {[
                { label: "Top Spend 🏆", query: "What did I spend the most on?" },
                { label: "Credits Count 🔢", query: "How many times money credited?" },
                { label: "Highest Debit 📉", query: "What is my highest expense?" },
                { label: "Recent 🕒", query: "What is my last transaction?" },
              ].map((chip, i) => (
                <button key={i} onClick={() => handleSend(chip.query)} className="whitespace-nowrap px-4 py-2 bg-gray-100 dark:bg-gray-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 text-gray-600 dark:text-gray-300 hover:text-indigo-600 rounded-full text-xs font-bold transition-all border border-transparent hover:border-indigo-200">
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="flex gap-4 items-center bg-gray-50 dark:bg-gray-800 p-2 rounded-2xl border border-gray-200 dark:border-gray-700 focus-within:border-fuchsia-500 focus-within:ring-2 focus-within:ring-fuchsia-500/20 transition-all shadow-inner">
              <input className="flex-1 bg-transparent border-none focus:ring-0 px-4 py-3 text-gray-800 dark:text-white placeholder-gray-400 outline-none font-medium" placeholder="Ask FinAI..." value={input} onChange={(e) => setInput(e.target.value)} onKeyPress={(e) => e.key === 'Enter' && handleSend()} />
              <button onClick={() => handleSend()} disabled={!input.trim()} className="p-3 bg-gradient-to-r from-fuchsia-600 to-purple-600 hover:scale-105 disabled:opacity-50 disabled:hover:scale-100 text-white rounded-xl transition-all shadow-lg shadow-fuchsia-500/30">
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </Card>
      </div>
    );
  };
// Paste your full TaxView, PortfolioView, BudgetView functions here (unchanged)
  // I’m keeping them short here for space, but you know what to do

  // ... (keep all your existing useEffects, view functions like DashboardView, TaxView, etc. above this)

  // REPLACE YOUR ENTIRE RETURN STATEMENT WITH THIS:
  return (
    <div className={`min-h-screen transition-all duration-500 ${
      darkMode 
        ? 'dark bg-gray-950 text-white' 
        : user 
          ? 'bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50' 
          : 'bg-[#0A0F1E]' // Dark Navy for Login
    }`}>
      
      {/* 1. IF USER IS LOGGED IN -> SHOW DASHBOARD */}
      {user ? (
        <div className={darkMode ? 'dark' : ''}>
          
          {/* 💎 GLASSMORPHISM NAVBAR */}
          <nav className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-md shadow-2xl sticky top-0 z-50 border-b border-gray-200 dark:border-gray-800 transition-all">
            <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
              
              {/* LEFT — LOGO */}
              <div className="flex items-center gap-4 hover:scale-105 transition-transform cursor-pointer">
                <div className="bg-gradient-to-br from-blue-600 to-purple-600 p-3 rounded-xl shadow-lg shadow-blue-500/20">
                  <Shield className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-black bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                    FinAI
                  </h1>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 font-bold uppercase tracking-widest">
                    Private • Offline • Secure
                  </p>
                </div>
              </div>

              {/* RIGHT — CONTROLS */}
              <div className="flex items-center gap-4">
                
                {/* Health Score Badge */}
                {health.score > 0 && (
                  <div className={`hidden md:flex items-center gap-2 px-4 py-2 rounded-full font-bold text-white shadow-lg transform hover:scale-105 transition-all ${
                    health.score >= 80 ? 'bg-gradient-to-r from-emerald-500 to-green-600' :
                    health.score >= 50 ? 'bg-gradient-to-r from-yellow-500 to-orange-600' :
                    'bg-gradient-to-r from-red-500 to-pink-600'
                  }`}>
                    <Activity className="w-5 h-5" />
                    <span>Score: {health.score}</span>
                  </div>
                )}

                {/* USER PROFILE */}
                <div className="hidden sm:flex items-center gap-3 bg-gray-50 dark:bg-gray-800 pl-2 pr-4 py-2 rounded-full border border-gray-200 dark:border-gray-700">
                  {user.photoURL ? (
                    <img 
                      src={user.photoURL} 
                      alt="User" 
                      className="w-8 h-8 rounded-full ring-2 ring-purple-500"
                    />
                  ) : (
                    <div className="w-8 h-8 bg-purple-600 rounded-full flex items-center justify-center text-white font-bold">
                      {user.displayName?.[0]}
                    </div>
                  )}
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-gray-700 dark:text-white leading-none">
                      {user.displayName?.split(' ')[0]}
                    </span>
                    <button 
                      onClick={handleLogout}
                      className="text-[10px] text-red-500 hover:text-red-600 font-bold text-left leading-none mt-1"
                    >
                      LOGOUT
                    </button>
                  </div>
                </div>

                <div className="h-8 w-[1px] bg-gray-300 dark:bg-gray-700 mx-2"></div>
                {/* 🗑️ RESET DATA BUTTON */}
              <button 
                onClick={async () => {
                  if(!window.confirm("⚠️ This will WIPE ALL DATA. Are you sure?")) return;
                  
                  // 1. Clear Local State
                  setTransactions([]); 
                  
                  // 2. Clear Firebase (If logged in)
                  if (user) {
                      try {
                        const { setDoc, doc } = await import('firebase/firestore'); 
                        await setDoc(doc(db, "users", user.uid), { transactions: [] }, { merge: true });
                      } catch(e) { console.error("Could not clear firebase", e); }
                  }
                  alert("Data reset! Now upload your file again.");
                }}
                className="p-3 bg-red-100 dark:bg-red-900/20 rounded-xl hover:bg-red-200 dark:hover:bg-red-900/40 text-red-600 dark:text-red-400 transition-all"
                title="Reset All Data"
              >
                <Trash2 className="w-5 h-5" />
              </button>

                {/* 📥 EXPORT PDF */}
                <button 
                  onClick={exportToPDF} 
                  className="p-3 bg-gray-100 dark:bg-gray-800 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-900/30 text-gray-600 dark:text-gray-300 hover:text-blue-600 transition-all"
                  title="Export Report"
                >
                  <Download className="w-5 h-5" />
                </button>

                {/* 👁️ PRIVACY MODE */}
                <button 
                  onClick={() => setPrivacyMode(!privacyMode)} 
                  className={`p-3 rounded-xl transition-all shadow-sm ${
                    privacyMode 
                    ? 'bg-indigo-600 text-white shadow-indigo-500/30 hover:bg-indigo-700' 
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-indigo-50 dark:hover:bg-gray-700'
                  }`}
                  title={privacyMode ? "Show Balances" : "Hide Balances"}
                >
                  {privacyMode ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>

                {/* 🌙 DARK MODE */}
                <button 
                  onClick={() => setDarkMode(!darkMode)} 
                  className="p-3 bg-gray-100 dark:bg-yellow-400/20 rounded-xl hover:bg-gray-200 dark:hover:bg-yellow-400/30 text-gray-600 dark:text-yellow-400 transition-all"
                >
                  {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </nav>

          {/* MAIN CONTENT */}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
            
            {/* 📱 TAB NAVIGATION */}
            <div className="flex overflow-x-auto pb-4 mb-6 gap-2 scrollbar-hide">
              {[
                { id: 'dashboard', label: 'Dashboard', icon: Home },
                { id: 'upload',    label: 'Upload',    icon: Upload },
                { id: 'fraud',     label: 'Fraud',     icon: ShieldAlert },
                { id: 'tax',       label: 'Tax',       icon: Calculator },
                { id: 'portfolio', label: 'Wealth',    icon: PieChart },
                { id: 'budget',    label: 'Budget',    icon: Wallet },
                { id: 'insights',  label: 'Insights',  icon: Zap },
                { id: 'gpt',       label: 'FinGPT',    icon: Sparkles },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm whitespace-nowrap transition-all duration-300 ${
                    activeTab === tab.id
                      ? 'bg-gray-900 dark:bg-white text-white dark:text-gray-900 shadow-xl scale-105'
                      : 'bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  <tab.icon className={`w-4 h-4 ${activeTab === tab.id ? 'animate-bounce' : ''}`} />
                  {tab.label}
                </button>
              ))}
            </div>

            {/* 🖥️ VIEW RENDERING */}
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              {activeTab === 'dashboard' && <DashboardView />}
              {activeTab === 'upload' && <UploadView />}
              {activeTab === 'fraud' && <FraudView />}
              {activeTab === 'tax' && <TaxView />}
              {activeTab === 'portfolio' && <PortfolioView />}
              {activeTab === 'budget' && <BudgetView />}
              {activeTab === 'insights' && <InsightsView />}
              {activeTab === 'gpt' && <FinGPTView />}
            </div>
          </div>
        </div>
      ) : (
        /* ─────────────────────────────────────────────────────────────
           2. MODERN 3D LOGIN PAGE (Matches Reference Image)
           ───────────────────────────────────────────────────────────── */
        <div className="min-h-screen flex items-center justify-center px-6 relative overflow-hidden bg-[#0A0F1E]">
          
          {/* 🌌 BACKGROUND EFFECTS */}
          <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0">
             <div className="absolute top-[-20%] right-[-10%] w-[800px] h-[800px] bg-blue-600/20 rounded-full blur-[120px] animate-pulse"></div>
             <div className="absolute bottom-[-10%] left-[-10%] w-[600px] h-[600px] bg-purple-600/10 rounded-full blur-[100px]"></div>
             <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:100px_100px] opacity-20"></div>
          </div>

          <div className="max-w-6xl w-full grid grid-cols-1 lg:grid-cols-2 gap-16 relative z-10 items-center">
            
            {/* LEFT COLUMN: Text & Login */}
            <div className="space-y-8 text-left animate-in slide-in-from-left duration-1000">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-900/30 border border-blue-500/30 text-blue-400 text-sm font-bold backdrop-blur-md">
                <Sparkles className="w-4 h-4" />
                <span>AI-Powered Financial Freedom</span>
              </div>

              <h1 className="text-6xl md:text-7xl font-black text-white leading-tight tracking-tight">
                Master Your <br/>
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-purple-400 to-indigo-400">
                  Money Matrix.
                </span>
              </h1>
              
              <p className="text-lg text-blue-200/60 max-w-lg leading-relaxed">
                Stop guessing. Start knowing. FinAI turns your messy bank statements into clear, actionable wealth strategies. 100% Private.
              </p>

              <div className="flex flex-col sm:flex-row gap-4 pt-4">
                <button
                  onClick={handleGoogleLogin}
                  className="group relative flex items-center justify-center gap-3 px-8 py-4 bg-white text-slate-900 rounded-2xl shadow-[0_0_40px_-10px_rgba(255,255,255,0.3)] text-lg font-bold hover:scale-105 transition-all duration-300"
                >
                  <img src="https://www.google.com/favicon.ico" alt="G" className="w-6 h-6" />
                  <span>Start with Google</span>
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </button>
                
                <button className="px-8 py-4 rounded-2xl border border-white/10 text-white font-bold hover:bg-white/5 transition-all flex items-center gap-2">
                  <Lock className="w-4 h-4" /> Local & Secure
                </button>
              </div>

              <div className="flex items-center gap-8 pt-8 border-t border-white/5">
                <div>
                  <p className="text-3xl font-black text-white">100%</p>
                  <p className="text-sm text-blue-300/50 uppercase tracking-widest">Offline</p>
                </div>
                <div>
                  <p className="text-3xl font-black text-white">0s</p>
                  <p className="text-sm text-blue-300/50 uppercase tracking-widest">Latency</p>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: 3D Visuals & Floating Bubbles */}
            <div className="relative hidden lg:block h-[600px]">
              
              {/* CSS Art Machine */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px]">
                 <div className="absolute inset-0 border border-blue-500/20 rounded-full animate-[spin_10s_linear_infinite]"></div>
                 <div className="absolute inset-12 border border-purple-500/20 rounded-full animate-[spin_15s_linear_infinite_reverse]"></div>
                 <div className="absolute inset-24 border border-indigo-500/20 rounded-full animate-[spin_20s_linear_infinite]"></div>
                 <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-gradient-to-br from-blue-600 to-purple-600 rounded-full blur-2xl animate-pulse"></div>
              </div>

              {/* BUBBLE 1 */}
              <div className="absolute top-20 right-0 animate-float-slow">
                <div className="bg-white/10 backdrop-blur-xl border border-white/20 p-4 rounded-2xl rounded-tr-none shadow-2xl max-w-[200px]">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-green-500/20 rounded-lg"><TrendingUp className="w-4 h-4 text-green-400" /></div>
                    <span className="text-green-400 font-bold text-xs">INSIGHT</span>
                  </div>
                  <p className="text-white text-sm font-medium">You saved ₹12k more this month!</p>
                </div>
                <div className="absolute -bottom-10 right-8 w-[2px] h-10 bg-gradient-to-b from-white/20 to-transparent"></div>
              </div>

              {/* BUBBLE 2 */}
              <div className="absolute top-64 left-10 animate-float-delayed">
                <div className="bg-white/10 backdrop-blur-xl border border-white/20 p-4 rounded-2xl rounded-tl-none shadow-2xl max-w-[220px]">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-red-500/20 rounded-lg"><ShieldAlert className="w-4 h-4 text-red-400" /></div>
                    <span className="text-red-400 font-bold text-xs">ALERT</span>
                  </div>
                  <p className="text-white text-sm font-medium">Duplicate transaction detected: Netflix (₹649)</p>
                </div>
                <div className="absolute -top-10 left-8 w-[2px] h-10 bg-gradient-to-t from-white/20 to-transparent"></div>
              </div>

              {/* BUBBLE 3 */}
              <div className="absolute bottom-32 right-10 animate-float-slow" style={{ animationDelay: '2s' }}>
                 <div className="bg-white/10 backdrop-blur-xl border border-white/20 p-4 rounded-2xl rounded-br-none shadow-2xl max-w-[180px]">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-blue-500/20 rounded-lg"><Bot className="w-4 h-4 text-blue-400" /></div>
                    <span className="text-blue-400 font-bold text-xs">FINGPT</span>
                  </div>
                  <p className="text-white text-sm font-medium">Your runway is 45 days. Reduce dining out?</p>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}