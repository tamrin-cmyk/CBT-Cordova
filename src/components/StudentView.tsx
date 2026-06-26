import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { useAppTheme } from './ThemeContext';
import { Student, Exam } from '../types';
import { getStudents, saveStudents } from '../utils/storage';
import { IdCard, ShieldAlert, KeyRound, ArrowLeft, Hourglass, CheckSquare, Lock, AlertTriangle } from 'lucide-react';

interface StudentViewProps {
  student: Student;
  exam: Exam;
  onLogout: () => void;
}

export const StudentView: React.FC<StudentViewProps> = ({ student, exam, onLogout }) => {
  const { settings, themeClasses } = useAppTheme();
  
  const [examStarted, setExamStarted] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(exam.waktu * 60);
  const [isCheatingLocked, setIsCheatingLocked] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [isTokenError, setIsTokenError] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Manage count down timer
  useEffect(() => {
    if (examStarted && !isCheatingLocked) {
      timerRef.current = setInterval(() => {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            handleExamFinishedForcefully();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [examStarted, isCheatingLocked]);

  // Anti-Cheat Event Listeners
  useEffect(() => {
    if (!examStarted || isCheatingLocked) return;

    const triggerCheatDetection = () => {
      // Check if focus went to the iframe - if yes, ignore it!
      if (document.activeElement === iframeRef.current) {
        return; 
      }
      
      // Otherwise, the student indeed left the tab/application
      lockStudentAccount();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerCheatDetection();
      }
    };

    const handleFullScreenChange = () => {
      if (!document.fullscreenElement) {
        triggerCheatDetection();
      }
    };

    const handleWindowBlur = () => {
      // Small timeout to allow activeElement to resolve
      setTimeout(() => {
        triggerCheatDetection();
      }, 200);
    };

    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('fullscreenchange', handleFullScreenChange);

    return () => {
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('fullscreenchange', handleFullScreenChange);
    };
  }, [examStarted, isCheatingLocked]);

  // Lock Student in DB
  const lockStudentAccount = () => {
    setIsCheatingLocked(true);
    
    // Save to local storage
    const currentStudents = getStudents();
    const updated = currentStudents.map(s => {
      if (s.id === student.id || s.nisn === student.nisn) {
        return { ...s, status: 'Dikunci (Pelanggaran)' as const };
      }
      return s;
    });
    saveStudents(updated);
    
    // Exit full screen
    exitFullScreen();
  };

  const exitFullScreen = () => {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      }
    } catch (err) {
      console.warn("Could not exit full screen: ", err);
    }
  };

  const requestFullScreen = () => {
    try {
      document.documentElement.requestFullscreen();
    } catch (err) {
      console.warn("Could not enter full screen: ", err);
    }
  };

  const handleStartExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (tokenInput.trim() !== exam.token) {
      setIsTokenError(true);
      alert('Token ujian salah! Silakan tanyakan ke pengawas.');
      return;
    }

    setIsTokenError(false);
    requestFullScreen();
    setExamStarted(true);

    // Update status to "Mengerjakan"
    const currentStudents = getStudents();
    const updated = currentStudents.map(s => {
      if (s.id === student.id || s.nisn === student.nisn) {
        return { ...s, status: 'Mengerjakan' as const };
      }
      return s;
    });
    saveStudents(updated);
  };

  const handleExamFinishedPrompt = () => {
    const confirm = window.confirm("Apakah anda yakin ingin menyelesaikan ujian? Pastikan anda sudah menekan tombol 'Submit/Kirim' di formulir soal.");
    if (confirm) {
      finalizeExam();
    }
  };

  const handleExamFinishedForcefully = () => {
    alert('Waktu ujian telah habis! Jawaban anda otomatis disimpan.');
    finalizeExam();
  };

  const finalizeExam = () => {
    // Update status to "Selesai"
    const currentStudents = getStudents();
    const updated = currentStudents.map(s => {
      if (s.id === student.id || s.nisn === student.nisn) {
        return { ...s, status: 'Selesai' as const };
      }
      return s;
    });
    saveStudents(updated);

    // Stop timer
    if (timerRef.current) clearInterval(timerRef.current);
    
    // Clean exit
    exitFullScreen();
    onLogout();
    alert('Ujian Anda Selesai! Terima kasih telah mengerjakan dengan jujur.');
  };

  // Format seconds to hh:mm:ss
  const formatTimer = (totalSec: number) => {
    const h = Math.floor(totalSec / 3600).toString().padStart(2, '0');
    const m = Math.floor((totalSec % 3600) / 60).toString().padStart(2, '0');
    const s = (totalSec % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  // Print card helper
  const handlePrintCard = () => {
    window.print();
  };

  // Cheat Lock Screen Overlay
  if (isCheatingLocked) {
    return (
      <div className="fixed inset-0 bg-slate-50 z-50 flex items-center justify-center p-4">
        <motion.div 
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="max-w-md w-full bg-red-50 border border-red-200 rounded-3xl p-8 text-center shadow-xl"
        >
          <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <Lock size={40} />
          </div>
          <h2 className="text-2xl font-black text-red-700 mb-2">AKUN UJIAN DIKUNCI!</h2>
          <p className="text-slate-600 text-sm font-medium mb-6">
            Sistem mendeteksi Anda keluar dari mode ujian layar penuh, berpindah tab, atau membuka aplikasi lain.
          </p>
          <div className="bg-red-600 text-white font-bold py-3.5 px-4 rounded-xl mb-6 shadow-md text-sm">
            Status: TERDETEKSI KECURANGAN
          </div>
          <p className="text-slate-500 text-xs mb-6">
            Silakan lapor kepada Pengawas atau Admin ujian di depan kelas untuk membuka kembali akses ujian Anda.
          </p>
          <button
            onClick={() => {
              exitFullScreen();
              onLogout();
            }}
            className="w-full py-3.5 px-6 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-sm transition-all shadow-md"
          >
            Kembali ke Beranda
          </button>
        </motion.div>
      </div>
    );
  }

  // Pre-Exam Card View
  if (!examStarted) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6 relative z-10 font-sans print:p-0 print:bg-white">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-xl w-full bg-white border border-slate-200 shadow-2xl rounded-3xl overflow-hidden print:shadow-none print:border-none"
        >
          {/* Header */}
          <div className={`p-6 bg-gradient-to-r ${themeClasses.gradient} text-white text-center flex flex-col items-center print:bg-none print:text-black`}>
            <img 
              src={settings.logoUrl} 
              alt="Logo" 
              className="w-14 h-14 object-contain filter drop-shadow-md mb-3"
            />
            <h4 className="text-lg font-black tracking-wide uppercase">KARTU PESERTA UJIAN</h4>
            <span className="text-xs font-semibold text-white/80 tracking-widest">{settings.schoolName}</span>
          </div>

          <div className="p-8 space-y-6">
            {/* Visual Exam Card Details */}
            <div className="border border-dashed border-slate-200 rounded-2xl p-6 bg-slate-50/50 space-y-4 print:border-solid print:bg-white">
              <div className="grid grid-cols-3 gap-y-3.5 text-sm font-semibold">
                <div className="text-slate-400 text-right pr-4 font-bold uppercase tracking-wider text-xs flex items-center justify-end">NISN :</div>
                <div className="col-span-2 text-slate-800 text-base font-bold">{student.nisn}</div>
                
                <div className="text-slate-400 text-right pr-4 font-bold uppercase tracking-wider text-xs flex items-center justify-end">Nama Siswa :</div>
                <div className="col-span-2 text-slate-800 text-base font-bold">{student.nama}</div>
                
                <div className="text-slate-400 text-right pr-4 font-bold uppercase tracking-wider text-xs flex items-center justify-end">Kelas :</div>
                <div className="col-span-2 text-slate-800 text-base font-bold">{student.kelas}</div>
                
                <div className="text-slate-400 text-right pr-4 font-bold uppercase tracking-wider text-xs flex items-center justify-end">Mata Ujian :</div>
                <div className="col-span-2 text-slate-800 text-base font-bold flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${themeClasses.badge}`}>
                    {exam.mata}
                  </span>
                </div>

                <div className="text-slate-400 text-right pr-4 font-bold uppercase tracking-wider text-xs flex items-center justify-end">Durasi :</div>
                <div className="col-span-2 text-slate-800 text-sm font-bold">{exam.waktu} Menit</div>
              </div>
            </div>

            {/* Warning and Form Area */}
            <div className="bg-yellow-50 border border-yellow-100 rounded-2xl p-4 flex gap-3 text-sm text-yellow-800 font-medium leading-relaxed print:hidden">
              <ShieldAlert className="shrink-0 text-yellow-600 mt-0.5" size={20} />
              <div>
                <span className="font-bold">Sistem Keamanan Aktif:</span> Anda wajib mengerjakan ujian dalam mode layar penuh. Keluar dari layar penuh atau berpindah tab akan mengunci akses ujian Anda seketika!
              </div>
            </div>

            <form onSubmit={handleStartExam} className="space-y-4 print:hidden">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Masukkan Token Ujian
                </label>
                <div className={`relative flex items-center border ${isTokenError ? 'border-red-300 bg-red-50/50' : 'border-slate-200 bg-slate-50'} rounded-xl focus-within:bg-white focus-within:border-slate-300 transition-all`}>
                  <div className="pl-4 text-slate-400"><KeyRound size={18} /></div>
                  <input
                    type="text"
                    value={tokenInput}
                    onChange={(e) => {
                      setTokenInput(e.target.value);
                      setIsTokenError(false);
                    }}
                    placeholder="Contoh: TOKENGURU"
                    className="w-full py-3.5 pl-3 pr-4 bg-transparent outline-none text-sm font-bold text-slate-800 tracking-widest placeholder:tracking-normal uppercase"
                    required
                  />
                </div>
              </div>

              <div className="flex gap-4 pt-2">
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex-1 py-3.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-sm rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  <ArrowLeft size={16} />
                  Kembali
                </button>
                <button
                  type="submit"
                  className={`flex-2 py-3.5 px-6 rounded-xl text-white font-bold text-sm tracking-wide shadow-lg ${themeClasses.primary} ${themeClasses.hover} transition-all duration-300 flex items-center justify-center gap-2`}
                >
                  <CheckSquare size={18} />
                  MULAI UJIAN SEKARANG
                </button>
              </div>
            </form>

            {/* Print button on screen (hidden on print) */}
            <div className="text-center print:hidden">
              <button 
                onClick={handlePrintCard}
                className="text-xs text-slate-400 hover:text-slate-600 font-bold underline transition-all"
              >
                Cetak Kartu Ujian Peserta
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  // Active Exam View with iframe and timer
  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      {/* Top sticky navigation bar */}
      <div className={`py-4 px-6 md:px-12 bg-gradient-to-r ${themeClasses.gradient} text-white flex justify-between items-center shadow-lg relative z-20`}>
        <div className="flex items-center gap-3">
          <img src={settings.logoUrl} alt="Logo" className="w-9 h-9 object-contain" />
          <div>
            <h5 className="m-0 font-black tracking-wide text-sm md:text-base">{exam.mata}</h5>
            <p className="text-xs text-white/70 font-semibold uppercase">{student.nama} ({student.kelas})</p>
          </div>
        </div>

        <div className="flex items-center gap-3 md:gap-5">
          <div className="bg-white/10 backdrop-blur-sm border border-white/20 text-white px-4 py-2 rounded-full font-mono font-bold text-sm md:text-base flex items-center gap-2 shadow-inner">
            <Hourglass size={16} className="text-yellow-300 animate-spin" />
            <span className="text-xs font-sans font-bold text-white/80 mr-1 hidden md:inline">Sisa Waktu:</span>
            <span>{formatTimer(remainingSeconds)}</span>
          </div>

          <button
            onClick={handleExamFinishedPrompt}
            className="bg-red-600 hover:bg-red-700 text-white px-5 py-2 rounded-full font-black text-xs md:text-sm shadow-md transition-all uppercase tracking-wider"
          >
            Selesai
          </button>
        </div>
      </div>

      {/* Embedded Iframe Container */}
      <div className="flex-1 p-4 md:p-6 flex justify-center">
        <div className="w-full max-w-7xl bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden flex flex-col h-[calc(100vh-100px)]">
          <iframe
            ref={iframeRef}
            id="soalIframe"
            src={exam.link}
            className="w-full h-full border-none"
            title="Lembar Soal Ujian"
            referrerPolicy="no-referrer"
          ></iframe>
        </div>
      </div>
    </div>
  );
};
