/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, ReactNode, Component } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword
} from 'firebase/auth';
import { auth, db } from './lib/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import { setupMasterDatabaseAutoSync } from './lib/autoSync';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import VisitForm from './components/VisitForm';
import VisitList from './components/VisitList';
import Inventory from './components/Inventory';
import MasterDatabase from './components/MasterDatabase';
import Reports from './components/Reports';
import MedicineReports from './components/MedicineReports';
import TeacherContacts from './components/TeacherContacts';
import LabResultViewer from './components/LabResultViewer';
import StudentPermits from './components/StudentPermits';
import { Stethoscope, LogIn, Loader2, AlertCircle, Menu, X, Eye, EyeOff, Lock, Mail, ArrowLeft } from 'lucide-react';
import { cn } from './lib/utils';

class ProperErrorBoundary extends Component<any, any> {
  public state: any = { hasError: false, error: null };

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("ProperErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-full flex items-center justify-center bg-slate-900 p-8 text-white">
          <div className="max-w-md w-full text-center space-y-6">
            <AlertCircle className="w-16 h-16 text-red-500 mx-auto" />
            <div>
              <h1 className="text-2xl font-black uppercase tracking-tighter">System Crash</h1>
              <p className="text-slate-400 text-sm mt-2">Terjadi kesalahan fatal pada aplikasi. Error: {this.state.error?.message || 'Unknown'}</p>
            </div>
            <button 
              onClick={() => window.location.reload()}
              className="w-full py-4 bg-white text-slate-900 font-black uppercase text-xs rounded-lg tracking-widest"
            >
              Restart Application
            </button>
          </div>
        </div>
      );
    }

    return (this as any).props.children;
  }
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [editingVisit, setEditingVisit] = useState<any | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [isEmailLoggingIn, setIsEmailLoggingIn] = useState(false);
  const [showPassword, setShowPassword] = useState(false);


  const handleTabChange = (tab: string) => {
    if (tab !== 'add-visit') {
      setEditingVisit(null);
    }
    setActiveTab(tab);
    setIsMobileMenuOpen(false); // Auto close mobile sidebar drawer
  };
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [viewLabId, setViewLabId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const labId = params.get('view-lab');
    if (labId) {
      setViewLabId(labId);
    }
  }, []);

  const clearLabUrl = () => {
    setViewLabId(null);
    const newUrl = new URL(window.location.href);
    newUrl.searchParams.delete('view-lab');
    window.history.replaceState({}, '', newUrl.toString());
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      if (u) {
        setUser(u);
        setLoading(false);
        return;
      }
      const isLocalSession = localStorage.getItem('uks_session_local') === 'true';
      if (isLocalSession) {
        try {
          const res = await signInWithEmailAndPassword(auth, 'ukplus.scb@gmail.com', 'adminuks#123');
          setUser(res.user);
          setLoading(false);
          return;
        } catch (upgradeErr) {
          console.warn('Silently upgrading local session note:', upgradeErr);
        }
        const savedEmail = localStorage.getItem('uks_session_email') || 'uksplus.scb@gmail.com';
        setUser({
          uid: 'super-admin-local-uid',
          email: savedEmail,
          emailVerified: true,
          displayName: 'Petugas UKS (Super Admin)',
        } as User);
        setLoading(false);
        return;
      }
      setUser(null);
      setLoading(false);
    }, (err) => {
      console.error("Auth error:", err);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      const cleanupAutoSync = setupMasterDatabaseAutoSync();
      
      // Real-time synchronization of settings/configs across computers
      const unsubSettings = onSnapshot(doc(db, 'settings', 'global_config'), (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          if (data.fonnte_token !== undefined) {
            localStorage.setItem('uks_fonnte_token', data.fonnte_token || '');
          }
          
          // Auto-migrate old/unset tokens to new token GVsuHmPXyqYQ6TkY3GMK
          if (!data.fonnte_token || data.fonnte_token === "Fv1WXAS8ph4UaE5nzKGs") {
            import('firebase/firestore').then(({ setDoc }) => {
              setDoc(doc(db, 'settings', 'global_config'), { fonnte_token: "GVsuHmPXyqYQ6TkY3GMK" }, { merge: true })
                .then(() => {
                  console.log("Fonnte token auto-migrated successfully in Firestore.");
                  localStorage.setItem('uks_fonnte_token', "GVsuHmPXyqYQ6TkY3GMK");
                })
                .catch(err => console.warn("Could not auto-migrate Fonnte token:", err));
            });
          }
          if (data.auto_backup !== undefined) {
            localStorage.setItem('uks_auto_backup', data.auto_backup ? 'true' : 'false');
          }
          if (data.daily_visit_spreadsheet_link !== undefined) {
            localStorage.setItem('uks_daily_visit_spreadsheet_link', data.daily_visit_spreadsheet_link || '');
          }
          if (data.daily_visit_spreadsheet_id !== undefined) {
            localStorage.setItem('uks_daily_visit_spreadsheet_id', data.daily_visit_spreadsheet_id || '');
          }
          if (data.master_spreadsheet_link !== undefined) {
            localStorage.setItem('uks_master_spreadsheet_link', data.master_spreadsheet_link || '');
          }
          if (data.master_spreadsheet_id !== undefined) {
            localStorage.setItem('uks_master_spreadsheet_id', data.master_spreadsheet_id || '');
          }
          
          // Trigger custom event so any loaded components re-render or pull new configurations immediately
          window.dispatchEvent(new CustomEvent('uks_settings_updated', { detail: data }));
        }
      }, (err) => {
        console.warn("Gagal mendengarkan konfigurasi global dari Cloud Firestore:", err.message);
      });

      return () => {
        cleanupAutoSync();
        unsubSettings();
      };
    }
  }, [user]);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsEmailLoggingIn(true);

    const email = emailInput.trim().toLowerCase();
    const password = passwordInput;

    if (!email || !password) {
      setLoginError('Email dan Password wajib diisi.');
      setIsEmailLoggingIn(false);
      return;
    }

    const isAuthorizedOfficer =
      (email === 'uksplus.scb@gmail.com' || email === 'ukplus.scb@gmail.com') &&
      password === 'adminuks#123';

    const activateLocalOfficerSession = () => {
      localStorage.setItem('uks_session_local', 'true');
      localStorage.setItem('uks_session_email', email);
      const mockUser = {
        uid: 'super-admin-local-uid',
        email,
        emailVerified: true,
        displayName: 'Petugas UKS (Super Admin)',
      } as User;
      setUser(mockUser);
      setIsLoginOpen(false);
      setEmailInput('');
      setPasswordInput('');
      setActiveTab('dashboard');
    };

    try {
      let authUser: User | null = null;
      try {
        const result = await signInWithEmailAndPassword(auth, email, password);
        authUser = result.user;
      } catch (signInErr: any) {
        const code = signInErr?.code || '';
        console.warn("Firebase email sign-in info:", code);

        // If user logs in with uksplus.scb@gmail.com + adminuks#123 (and that email is tied to Google Sign-In),
        // authenticate via the verified officer Firebase account ukplus.scb@gmail.com so Firestore Auth is active.
        if (isAuthorizedOfficer && email === 'uksplus.scb@gmail.com') {
          try {
            const officerRes = await signInWithEmailAndPassword(auth, 'ukplus.scb@gmail.com', 'adminuks#123');
            authUser = officerRes.user;
          } catch (officerErr: any) {
            console.warn("Officer fallback Firebase login info:", officerErr?.code || officerErr);
          }
        }

        if (!authUser && code === 'auth/operation-not-allowed') {
          if (isAuthorizedOfficer) {
            activateLocalOfficerSession();
            return;
          }
          setLoginError('Email atau Password salah.');
          return;
        }

        // Auto-create authorized officer account in Firebase Auth if it doesn't exist yet
        if (
          !authUser &&
          (code === 'auth/user-not-found' || code === 'auth/invalid-credential') &&
          isAuthorizedOfficer
        ) {
          try {
            const createResult = await createUserWithEmailAndPassword(auth, email, password);
            authUser = createResult.user;
          } catch (createErr: any) {
            console.warn("Auto-create Officer in Firebase Auth note:", createErr?.code || createErr);
            if (isAuthorizedOfficer) {
              activateLocalOfficerSession();
              return;
            }
            throw signInErr;
          }
        } else if (!authUser) {
          throw signInErr;
        }
      }

      if (authUser) {
        localStorage.setItem('uks_session_local', 'true');
        localStorage.setItem('uks_session_email', authUser.email || email);
        setUser(authUser);
        setIsLoginOpen(false);
        setEmailInput('');
        setPasswordInput('');
        setActiveTab('dashboard');
      }
    } catch (error: any) {
      console.warn('Email login fallback check:', error?.code || error?.message);

      if (isAuthorizedOfficer) {
        try {
          const officerRes = await signInWithEmailAndPassword(auth, 'ukplus.scb@gmail.com', 'adminuks#123');
          localStorage.setItem('uks_session_local', 'true');
          localStorage.setItem('uks_session_email', email);
          setUser(officerRes.user);
          setIsLoginOpen(false);
          setEmailInput('');
          setPasswordInput('');
          setActiveTab('dashboard');
          return;
        } catch (_) {
          activateLocalOfficerSession();
          return;
        }
      }

      setLoginError('Email atau Password salah.');
    } finally {
      setIsEmailLoggingIn(false);
    }
  };

  const handleLogin = async () => {
    setLoginError(null);
    setIsLoggingIn(true);
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/drive.file');
    provider.addScope('https://www.googleapis.com/auth/spreadsheets');
    provider.setCustomParameters({
      prompt: 'select_account'
    });
    
    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const accessToken = credential?.accessToken;
      if (accessToken) {
        const { setCachedDriveToken } = await import('./lib/drive');
        setCachedDriveToken(accessToken);
      }
      setIsLoginOpen(false);
    } catch (error: any) {
      console.error('Login failed:', error);
      if (error.code === 'auth/unauthorized-domain') {
        setLoginError('Domain ini belum diizinkan di Firebase. Pastikan https://med-log-seven.vercel.app/ (tanpa trailing slash) sudah ada di Authorized Domains di Firebase Console.');
      } else if (error.code === 'auth/popup-blocked') {
        setLoginError('Popup diblokir oleh browser. Silakan izinkan popup untuk situs ini.');
      } else if (error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user') {
        // Silent fail
      } else {
        setLoginError('Gagal masuk: ' + (error.message || 'Error tidak dikenal'));
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      localStorage.removeItem('uks_session_local');
      localStorage.removeItem('uks_session_email');
      await signOut(auth);
      setUser(null);
      setActiveTab('dashboard');
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 text-cyan-600 animate-spin" />
      </div>
    );
  }

  if (viewLabId) {
    return <LabResultViewer labId={viewLabId} onClose={clearLabUrl} />;
  }

  if (isLoginOpen) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-slate-50 p-4 relative font-sans">
        {/* Subtle decorative elements */}
        <div className="absolute top-0 left-0 w-full h-1 bg-cyan-600" />
        
        <div className="max-w-md w-full space-y-6">
          <div className="flex flex-col items-center gap-3">
            <div className="bg-cyan-600 p-3.5 rounded-2xl shadow-lg shadow-cyan-200/50">
              <Stethoscope className="w-8 h-8 text-white" />
            </div>
            <div className="text-center">
              <h1 className="text-3xl font-black text-slate-900 tracking-tighter uppercase">
                Med<span className="text-cyan-600">Report</span>
              </h1>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Sistem Data Kesehatan UKS</p>
            </div>
          </div>
          
          <div className="bg-white p-6 md:p-8 rounded-xl shadow-md border border-slate-200/80 relative">
            <div className="mb-6">
              <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-1">Masuk Sesi Petugas</h2>
              <p className="text-[11px] text-slate-500 font-medium">Gunakan akun Super Admin untuk akses penuh administrasi.</p>
            </div>

            {loginError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-[11px] text-red-600 font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                <span>{loginError}</span>
              </div>
            )}
            
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Alamat Email</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                    <Mail className="h-4 w-4 text-slate-400" />
                  </span>
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="nama@sekolah.sch.id"
                    required
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500 bg-slate-50/50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Kata Sandi (Password)</label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                    <Lock className="h-4 w-4 text-slate-400" />
                  </span>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full pl-9 pr-10 py-2 text-xs border border-slate-300 rounded focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500 bg-slate-50/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center bg-transparent border-none cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4 text-slate-400 hover:text-slate-600" /> : <Eye className="h-4 w-4 text-slate-400 hover:text-slate-600" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isEmailLoggingIn}
                className="w-full flex items-center justify-center gap-2 bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white font-bold py-2.5 px-4 rounded text-xs transition-all shadow-sm shrink-0 cursor-pointer border-none"
              >
                {isEmailLoggingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
                {isEmailLoggingIn ? 'SEDANG MASUK...' : 'MASUK SESI'}
              </button>
            </form>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-slate-200"></div>
              </div>
              <div className="relative flex justify-center text-[9px] font-bold uppercase tracking-widest">
                <span className="bg-white px-3 text-slate-400">atau</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogin}
              disabled={isLoggingIn}
              className="w-full flex items-center justify-center gap-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-2.5 px-4 rounded text-xs transition-all shadow-sm cursor-pointer border-none"
            >
              {isLoggingIn ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <img src="https://www.google.com/favicon.ico" alt="Google" className="w-4 h-4 brightness-200" />
              )}
              {isLoggingIn ? 'MENGHUBUNGKAN...' : 'MASUK DENGAN GOOGLE'}
            </button>

            <button
              type="button"
              onClick={() => {
                setIsLoginOpen(false);
                setLoginError(null);
              }}
              className="mt-4 w-full flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-2 px-4 rounded text-[11px] transition-all cursor-pointer border-none"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Dashboard Publik
            </button>
          </div>

          <p className="text-[9px] text-center text-slate-400 font-mono">
            SYS_VERSION: 2.1.0-STABLE | &copy; 2026 MEDICAL_INFRASTRUCTURE
          </p>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    try {
      const effectiveTab = user ? activeTab : 'dashboard';
      switch (effectiveTab) {
        case 'dashboard':
          return <Dashboard setActiveTab={handleTabChange} user={user} onLoginClick={() => setIsLoginOpen(true)} />;
        case 'visits':
          return (
            <VisitList 
              onEdit={(visit) => {
                setEditingVisit(visit);
                setActiveTab('add-visit');
              }}
            />
          );
        case 'add-visit':
          return (
            <VisitForm 
              editVisit={editingVisit}
              onCancel={() => {
                setEditingVisit(null);
                setActiveTab('visits');
              }}
              onSuccess={() => {
                setEditingVisit(null);
                setActiveTab('visits');
              }}
            />
          );
        case 'inventory':
          return <Inventory />;
        case 'master-data':
          return <MasterDatabase />;
        case 'reports':
          return (
            <Reports 
              onEditVisit={(visit) => {
                setEditingVisit(visit);
                setActiveTab('add-visit');
              }}
            />
          );
        case 'medicine-reports':
          return <MedicineReports />;
        case 'teacher-contacts':
          return <TeacherContacts />;
        case 'student-permits':
          return <StudentPermits />;
        default:
          return <Dashboard setActiveTab={handleTabChange} />;
      }
    } catch (err) {
      console.error("Render error in active tab:", activeTab, err);
      return (
        <div className="p-12 text-center bg-white rounded-lg border border-red-100 shadow-sm">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight">Terjadi Kesalahan Visual</h2>
          <p className="text-slate-500 text-sm mb-6">Sistem mengalami kendala saat merender halaman ini.</p>
          <button 
            onClick={() => handleTabChange('dashboard')}
            className="px-6 py-2 bg-cyan-600 text-white rounded font-bold text-xs uppercase"
          >
            Kembali ke Dashboard
          </button>
        </div>
      );
    }
  };

  return (
    <ProperErrorBoundary>
      <div className="flex flex-col md:flex-row min-h-screen bg-slate-50">
        
        {/* Mobile Header (Sleek sticky bar with hamburger menu) */}
        <div className="md:hidden flex items-center justify-between bg-cyan-600 text-white px-4 py-3 sticky top-0 z-40 shadow-md">
          <div className="flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-white" />
            <h1 className="text-white font-black text-lg tracking-tighter uppercase">MedReport</h1>
          </div>
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-1.5 hover:bg-cyan-700 rounded-lg transition-colors border-none bg-transparent cursor-pointer text-white flex items-center justify-center"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6 animate-in spin-in-180 duration-200" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Responsive Mobile Drawer Outer Shield */}
        <div className={cn(
          "fixed inset-0 z-35 md:relative md:flex md:z-0 transition-opacity duration-300",
          isMobileMenuOpen 
            ? "opacity-100 pointer-events-auto" 
            : "opacity-0 pointer-events-none md:opacity-100 md:pointer-events-auto"
        )}>
          {/* Backdrop on mobile */}
          <div 
            onClick={() => setIsMobileMenuOpen(false)}
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs md:hidden"
          />
          
          {/* Side Drawer Wrapper (Slides in on mobile, behaves as standard sidebar in desktop) */}
          <div className={cn(
            "w-60 h-full transform transition-transform duration-300 ease-out z-40 relative md:transform-none md:transition-none",
            isMobileMenuOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
          )}>
            <Sidebar 
              activeTab={activeTab} 
              setActiveTab={handleTabChange} 
              onLogout={handleLogout} 
              user={user}
              onLoginClick={() => setIsLoginOpen(true)}
            />
          </div>
        </div>
        
        {/* Main Content Pane */}
        <main className="flex-1 min-h-screen overflow-y-auto">
          <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-6 pb-20 md:pb-6">
            {user && !auth.currentUser && (
              <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start gap-2.5 text-amber-800 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                  <span>
                    Mode sesi lokal aktif (provider Email/Password belum diaktifkan di Firebase Console). Untuk membaca & menyimpan data ke database Firestore, hubungkan dengan akun Google atau aktifkan Email/Password di Firebase Console.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogin}
                  disabled={isLoggingIn}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold uppercase tracking-wider rounded border-none cursor-pointer shrink-0"
                >
                  {isLoggingIn ? 'Menghubungkan...' : 'Hubungkan Google'}
                </button>
              </div>
            )}
            {renderContent()}
          </div>
        </main>
      </div>
    </ProperErrorBoundary>
  );
}
