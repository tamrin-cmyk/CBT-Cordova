import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAppTheme } from './ThemeContext';
import { Student, Exam, Supervisor } from '../types';
import { getStudents, getExams, getSupervisors } from '../utils/storage';
import { LogIn, GraduationCap, ShieldCheck, IdCard, Layers, DoorOpen, BookOpen, AtSign, Asterisk, Server } from 'lucide-react';

interface LoginViewProps {
  onStudentLogin: (student: Student, exam: Exam) => void;
  onAdminLogin: (supervisor: Supervisor) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onStudentLogin, onAdminLogin }) => {
  const { settings, themeClasses } = useAppTheme();
  
  const [activeTab, setActiveTab] = useState<'siswa' | 'admin'>('siswa');
  const [timeStr, setTimeStr] = useState<string>('');

  // Student Form State
  const [nisn, setNisn] = useState('');
  const [selectedTingkat, setSelectedTingkat] = useState('');
  const [selectedKelas, setSelectedKelas] = useState('');
  const [selectedMapelId, setSelectedMapelId] = useState('');

  // Admin Form State
  const [adminUser, setAdminUser] = useState('');
  const [adminPass, setAdminPass] = useState('');

  // Loaded DB data
  const [students, setStudents] = useState<Student[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);

  // Derived options
  const [tingkatOptions, setTingkatOptions] = useState<string[]>([]);
  const [kelasOptions, setKelasOptions] = useState<string[]>([]);
  const [mapelOptions, setMapelOptions] = useState<Exam[]>([]);

  // Load database once and periodic updates
  useEffect(() => {
    setStudents(getStudents());
    const ex = getExams();
    const sortedEx = [...ex].sort((a, b) => {
      if (!a.mulai) return 1;
      if (!b.mulai) return -1;
      return new Date(a.mulai).getTime() - new Date(b.mulai).getTime();
    });
    setExams(sortedEx);
    setSupervisors(getSupervisors());

    const updateTime = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB');
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Update lists based on students and exams
  useEffect(() => {
    // Unique Tingkat options
    const tingkats = Array.from(new Set(students.map(s => s.tingkat))).sort();
    setTingkatOptions(tingkats);
  }, [students]);

  // Update Kelas and Mapel based on selectedTingkat
  useEffect(() => {
    if (!selectedTingkat) {
      setKelasOptions([]);
      setMapelOptions([]);
      setSelectedKelas('');
      setSelectedMapelId('');
      return;
    }

    // Filter Kelas based on selectedTingkat
    const classes = Array.from(
      new Set(students.filter(s => s.tingkat === selectedTingkat).map(s => s.kelas))
    ).sort();
    setKelasOptions(classes);

    // Filter active exams for this tingkat based on current schedule
    const now = new Date();
    const activeExams = exams.filter(exam => {
      if (exam.tingkat !== selectedTingkat) return false;
      
      // Schedule check
      if (exam.mulai) {
        const startDate = new Date(exam.mulai);
        if (now < startDate) return false; // Not started yet
      }
      if (exam.selesai) {
        const endDate = new Date(exam.selesai);
        if (now > endDate) return false; // Already closed
      }
      return true;
    });
    setMapelOptions(activeExams);

    // Reset subordinate selections
    setSelectedKelas('');
    setSelectedMapelId('');
  }, [selectedTingkat, students, exams]);

  // Handle Student Login submit
  const handleStudentLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nisn || !selectedTingkat || !selectedKelas || !selectedMapelId) {
      alert('Mohon isi semua formulir ujian!');
      return;
    }

    // Match student in simulated database
    const dbStudents = getStudents();
    const foundStudent = dbStudents.find(
      s => s.nisn === nisn.trim() && s.tingkat === selectedTingkat && s.kelas === selectedKelas
    );

    if (!foundStudent) {
      alert('Data NISN, Tingkat, dan Kelas tidak cocok atau tidak terdaftar!');
      return;
    }

    if (foundStudent.status === 'Selesai') {
      alert('Anda sudah menyelesaikan ujian ini (Batas Ujian 1x).');
      return;
    }

    if (foundStudent.status.includes('Dikunci') || foundStudent.status.includes('Pelanggaran')) {
      alert('AKUN DIKUNCI! Terdeteksi pelanggaran. Lapor ke Pengawas untuk membuka akses.');
      return;
    }

    // Find exam details
    const selectedExam = exams.find(ex => ex.id === selectedMapelId);
    if (!selectedExam) {
      alert('Jadwal ujian mata pelajaran tidak ditemukan!');
      return;
    }

    onStudentLogin(foundStudent, selectedExam);
  };

  // Handle Admin Login submit
  const handleAdminLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser || !adminPass) {
      alert('Mohon isi Username dan Password!');
      return;
    }

    const dbSupervisors = getSupervisors();
    const matched = dbSupervisors.find(
      sv => sv.user === adminUser.trim() && sv.pass === adminPass
    );

    if (matched) {
      onAdminLogin(matched);
    } else {
      alert('Username atau Password admin/pengawas salah!');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative z-10 font-sans">
      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-4xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-2xl rounded-3xl overflow-hidden flex flex-col md:flex-row"
      >
        {/* Left branding panel */}
        <div className={`md:w-5/12 bg-gradient-to-br ${themeClasses.gradient} p-8 md:p-12 text-white flex flex-col justify-between items-center text-center relative overflow-hidden min-h-[300px] md:min-h-full`}>
          {/* Subtle background overlay circles */}
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-xl"></div>
          <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-white/10 rounded-full blur-xl"></div>

          <div></div>

          <div className="flex flex-col items-center">
            <motion.div
              whileHover={{ scale: 1.05 }}
              transition={{ type: 'spring', stiffness: 300 }}
              className="w-28 h-28 bg-white/10 p-3 rounded-2xl backdrop-blur-sm border border-white/20 shadow-lg flex items-center justify-center mb-6"
            >
              <img 
                src={settings.logoUrl} 
                alt="Logo Sekolah" 
                className="max-h-full max-w-full object-contain filter drop-shadow-md"
                onError={(e) => {
                  // Fallback logo in case of network issue
                  (e.target as HTMLImageElement).src = 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhD7mKvCj7XMXoZ3EGkFZ37RhLV42t8f6JOJRx8NZo5ehsSV0sM7eoErGMorImGx194-IuxEj6HHIVf-NsLeZaXdzumArgilOAr3AF6VpaQhCytLdDatqSz_mJ5W0MYvlih7ODJWklWHGkClRIsVr0fiwpbF4AEaxR2mEUWajlCrOCwv4WgLnNCRhhzqJg/w1200-h630-p-k-no-nu/logo%20smk%20kordova.png';
                }}
              />
            </motion.div>
            <h2 className="text-2xl font-black tracking-tight leading-tight mb-2">
              SISTEM CBT ONLINE
            </h2>
            <div className="h-1 w-12 bg-white/30 rounded-full mb-3"></div>
            <h4 className="text-sm font-semibold tracking-wide text-white/80 uppercase">
              {settings.schoolName}
            </h4>
          </div>

          <div className="text-xs font-mono text-white/60 flex items-center gap-2 mt-8">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            {timeStr || 'SINKRON...'}
          </div>
        </div>

        {/* Right form panel */}
        <div className="md:w-7/12 p-8 md:p-10 flex flex-col justify-center">
          {/* Tab Selector */}
          <div className="flex bg-slate-100 p-1.5 rounded-2xl mb-8">
            <button
              onClick={() => setActiveTab('siswa')}
              className={`flex-1 py-3 px-4 rounded-xl font-bold text-sm transition-all duration-300 flex items-center justify-center gap-2 ${
                activeTab === 'siswa' 
                  ? `${themeClasses.primary} text-white shadow-md` 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <GraduationCap size={18} />
              <span>Ruang Siswa</span>
            </button>
            <button
              onClick={() => setActiveTab('admin')}
              className={`flex-1 py-3 px-4 rounded-xl font-bold text-sm transition-all duration-300 flex items-center justify-center gap-2 ${
                activeTab === 'admin' 
                  ? 'bg-slate-800 text-white shadow-md' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ShieldCheck size={18} />
              <span>Portal Admin</span>
            </button>
          </div>

          {/* Form Content */}
          <AnimatePresence mode="wait">
            {activeTab === 'siswa' ? (
              <motion.form
                key="siswa-form"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleStudentLoginSubmit}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                    NISN Identitas
                  </label>
                  <div className="relative flex items-center border border-slate-200 bg-slate-50 rounded-xl focus-within:bg-white focus-within:border-slate-300 transition-all focus-within:ring-4 focus-within:ring-slate-100">
                    <div className="pl-4 text-slate-400"><IdCard size={18} /></div>
                    <input
                      type="text"
                      value={nisn}
                      onChange={(e) => setNisn(e.target.value)}
                      placeholder="Masukkan NISN anda"
                      className="w-full py-3.5 pl-3 pr-4 bg-transparent outline-none text-sm font-semibold text-slate-800"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                    Tingkat Kelas
                  </label>
                  <div className="relative flex items-center border border-slate-200 bg-slate-50 rounded-xl focus-within:bg-white focus-within:border-slate-300 transition-all focus-within:ring-4 focus-within:ring-slate-100">
                    <div className="pl-4 text-slate-400"><Layers size={18} /></div>
                    <select
                      value={selectedTingkat}
                      onChange={(e) => setSelectedTingkat(e.target.value)}
                      className="w-full py-3.5 pl-3 pr-4 bg-transparent outline-none text-sm font-semibold text-slate-800 cursor-pointer"
                      required
                    >
                      <option value="">-- Pilih Tingkat Kelas --</option>
                      {tingkatOptions.map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Rombel / Kelas
                    </label>
                    <div className="relative flex items-center border border-slate-200 bg-slate-50 rounded-xl focus-within:bg-white focus-within:border-slate-300 transition-all focus-within:ring-4 focus-within:ring-slate-100">
                      <div className="pl-4 text-slate-400"><DoorOpen size={18} /></div>
                      <select
                        value={selectedKelas}
                        onChange={(e) => setSelectedKelas(e.target.value)}
                        disabled={!selectedTingkat}
                        className="w-full py-3.5 pl-3 pr-4 bg-transparent outline-none text-sm font-semibold text-slate-800 cursor-pointer disabled:opacity-50"
                        required
                      >
                        <option value="">-- Pilih Kelas --</option>
                        {kelasOptions.map(k => (
                          <option key={k} value={k}>{k}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Mata Pelajaran Ujian
                    </label>
                    <div className="relative flex items-center border border-slate-200 bg-slate-50 rounded-xl focus-within:bg-white focus-within:border-slate-300 transition-all focus-within:ring-4 focus-within:ring-slate-100">
                      <div className="pl-4 text-slate-400"><BookOpen size={18} /></div>
                      <select
                        value={selectedMapelId}
                        onChange={(e) => setSelectedMapelId(e.target.value)}
                        disabled={!selectedTingkat || mapelOptions.length === 0}
                        className="w-full py-3.5 pl-3 pr-4 bg-transparent outline-none text-sm font-semibold text-slate-800 cursor-pointer disabled:opacity-50"
                        required
                      >
                        <option value="">
                          {selectedTingkat 
                            ? (mapelOptions.length === 0 ? '-- Tidak Ada Ujian Aktif --' : '-- Pilih Mapel --')
                            : '-- Pilih Tingkat Dahulu --'}
                        </option>
                        {mapelOptions.map(m => (
                          <option key={m.id} value={m.id}>{m.mata}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  className={`w-full py-4 px-6 rounded-xl text-white font-bold text-sm tracking-wide shadow-lg ${themeClasses.primary} ${themeClasses.hover} transition-all duration-300 flex items-center justify-center gap-2 mt-6`}
                >
                  <LogIn size={18} />
                  MASUK RUANG UJIAN
                </motion.button>
              </motion.form>
            ) : (
              <motion.form
                key="admin-form"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.2 }}
                onSubmit={handleAdminLoginSubmit}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                    Username Admin / Pengawas
                  </label>
                  <div className="relative flex items-center border border-slate-200 bg-slate-50 rounded-xl focus-within:bg-white focus-within:border-slate-300 transition-all focus-within:ring-4 focus-within:ring-slate-100">
                    <div className="pl-4 text-slate-400"><AtSign size={18} /></div>
                    <input
                      type="text"
                      value={adminUser}
                      onChange={(e) => setAdminUser(e.target.value)}
                      placeholder="Masukkan username"
                      className="w-full py-3.5 pl-3 pr-4 bg-transparent outline-none text-sm font-semibold text-slate-800"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                    Password Keamanan
                  </label>
                  <div className="relative flex items-center border border-slate-200 bg-slate-50 rounded-xl focus-within:bg-white focus-within:border-slate-300 transition-all focus-within:ring-4 focus-within:ring-slate-100">
                    <div className="pl-4 text-slate-400"><Asterisk size={18} /></div>
                    <input
                      type="password"
                      value={adminPass}
                      onChange={(e) => setAdminPass(e.target.value)}
                      placeholder="Masukkan password"
                      className="w-full py-3.5 pl-3 pr-4 bg-transparent outline-none text-sm font-semibold text-slate-800"
                      required
                    />
                  </div>
                </div>

                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  className="w-full py-4 px-6 rounded-xl text-white font-bold text-sm tracking-wide shadow-lg bg-slate-800 hover:bg-slate-900 transition-all duration-300 flex items-center justify-center gap-2 mt-6"
                >
                  <Server size={18} />
                  OTENTIKASI SISTEM
                </motion.button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
};
