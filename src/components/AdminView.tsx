import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAppTheme } from './ThemeContext';
import { Student, Exam, Supervisor, ThemeColor, StudentStatus } from '../types';
import { 
  getStudents, saveStudents, 
  getExams, saveExams, 
  getSupervisors, saveSupervisors,
  pullSupabaseToLocal
} from '../utils/storage';
import { 
  getSupabaseConfig, saveSupabaseConfig, 
  testSupabaseConnection, syncLocalToSupabase 
} from '../utils/supabaseClient';
import { downloadXlsxTemplate, parseXlsxStudents } from '../utils/xlsxHelper';
import { 
  Activity, Users, FileText, UserCheck, ShieldAlert, 
  Plus, Edit2, Trash2, Unlock, LogOut, Settings, 
  UserX, Download, FileSpreadsheet, Upload, CheckCircle2,
  AlertCircle, LayoutGrid, Printer, RefreshCw, Eye,
  Database, Server, Cloud, Copy, Check
} from 'lucide-react';

interface AdminViewProps {
  supervisor: Supervisor;
  onLogout: () => void;
}

type AdminTab = 'dashboard' | 'peserta' | 'soal' | 'pengawas' | 'cards' | 'settings';

export const AdminView: React.FC<AdminViewProps> = ({ supervisor, onLogout }) => {
  const { settings, updateSettings, themeClasses } = useAppTheme();
  
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [isLiveSync, setIsLiveSync] = useState(true);

  // Custom Card settings for printing "Kartu Ujian"
  const [cardSettings, setCardSettings] = useState({
    cardHeight: 88,    // mm, standard height to fit exactly 3 rows in A4 (which is 297mm height)
    logoSize: 44,      // px
    fontSizeTitle: 12, // px
    fontSizeBody: 11,  // px
    marginSize: 8,     // mm, gap between cards
    showPhotoPlaceholder: true,
    showBarcode: true,
    customNote: '1. Membawa Kartu Ujian saat tes.\n2. HP & catatan dinonaktifkan.\n3. Hadir 15 menit sebelum mulai.',
    principalTitle: 'Kepala Sekolah',
    principalName: 'H. Muhammad, S.Pd., M.Si.',
    principalNip: '19740512 200501 1 002',
    showSignature: true,
  });

  // Lists state
  const [students, setStudents] = useState<Student[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);

  // Selection filters for "Kartu Ujian"
  const [cardClassFilter, setCardClassFilter] = useState('');
  const [cardSearch, setCardSearch] = useState('');

  // Dashboard Statistics
  const [totalStudents, setTotalStudents] = useState(0);
  const [activeStudents, setActiveStudents] = useState(0);
  const [finishedStudents, setFinishedStudents] = useState(0);

  // Import State
  const [importedStudents, setImportedStudents] = useState<Omit<Student, 'id' | 'status'>[]>([]);
  const [importError, setImportError] = useState('');
  const [dragActive, setDragActive] = useState(false);

  // Settings State
  const [inputSchoolName, setInputSchoolName] = useState(settings.schoolName);
  const [inputLogoUrl, setInputLogoUrl] = useState(settings.logoUrl);
  const [selectedThemeColor, setSelectedThemeColor] = useState<ThemeColor>(settings.themeColor);

  // Modal States
  const [showPesertaModal, setShowPesertaModal] = useState(false);
  const [editingPeserta, setEditingPeserta] = useState<Student | null>(null);
  const [pesertaForm, setPesertaForm] = useState({ nisn: '', nama: '', tingkat: '', kelas: '', status: 'Belum' as StudentStatus });

  const [showSoalModal, setShowSoalModal] = useState(false);
  const [editingSoal, setEditingSoal] = useState<Exam | null>(null);
  const [soalForm, setSoalForm] = useState({ tingkat: '', mata: '', link: '', token: '', waktu: 60, mulai: '', selesai: '' });

  const [showSupervisorModal, setShowSupervisorModal] = useState(false);
  const [editingSupervisor, setEditingSupervisor] = useState<Supervisor | null>(null);
  const [supervisorForm, setSupervisorForm] = useState({ user: '', pass: '', nama: '', role: 'Pengawas' as 'Super Admin' | 'Pengawas' });

  // Supabase states
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseAnonKey, setSupabaseAnonKey] = useState('');
  const [supabaseEnabled, setSupabaseEnabled] = useState(false);
  const [dbTestMessage, setDbTestMessage] = useState<{ success?: boolean; text: string } | null>(null);
  const [isTestingDb, setIsTestingDb] = useState(false);
  const [isSyncingDb, setIsSyncingDb] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  // Load Supabase config on mount
  useEffect(() => {
    const config = getSupabaseConfig();
    setSupabaseUrl(config.url || '');
    setSupabaseAnonKey(config.anonKey || '');
    setSupabaseEnabled(config.isEnabled || false);
  }, []);

  // Load state and run refresh loop
  useEffect(() => {
    refreshData();

    // Auto refresh live progress feed every 6 seconds to simulate standard client-side sync
    const timer = setInterval(() => {
      if (isLiveSync && activeTab === 'dashboard') {
        refreshData();
      }
    }, 6000);

    return () => clearInterval(timer);
  }, [activeTab, isLiveSync]);

  // Helper helper to sort exams by start date
  const sortExamsByDate = (examList: Exam[]) => {
    return [...examList].sort((a, b) => {
      if (!a.mulai) return 1;
      if (!b.mulai) return -1;
      return new Date(a.mulai).getTime() - new Date(b.mulai).getTime();
    });
  };

  const refreshData = () => {
    const s = getStudents();
    const ex = getExams();
    const sv = getSupervisors();

    setStudents(s);
    setExams(sortExamsByDate(ex));
    setSupervisors(sv);

    setTotalStudents(s.length);
    setActiveStudents(s.filter(item => item.status === 'Mengerjakan').length);
    setFinishedStudents(s.filter(item => item.status === 'Selesai').length);
  };

  const isReadOnly = supervisor.role !== 'Super Admin';

  // --- STUDENT HANDLERS ---
  const handleOpenPesertaModal = (studentItem: Student | null = null) => {
    if (isReadOnly) return;
    if (studentItem) {
      setEditingPeserta(studentItem);
      setPesertaForm({
        nisn: studentItem.nisn,
        nama: studentItem.nama,
        tingkat: studentItem.tingkat,
        kelas: studentItem.kelas,
        status: studentItem.status
      });
    } else {
      setEditingPeserta(null);
      setPesertaForm({ nisn: '', nama: '', tingkat: '', kelas: '', status: 'Belum' });
    }
    setShowPesertaModal(true);
  };

  const handleSavePeserta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pesertaForm.nisn || !pesertaForm.nama) {
      alert('NISN dan Nama lengkap wajib diisi!');
      return;
    }

    let updatedList = [...students];
    if (editingPeserta) {
      // Edit mode
      updatedList = updatedList.map(s => {
        if (s.id === editingPeserta.id) {
          return { ...s, ...pesertaForm };
        }
        return s;
      });
    } else {
      // Add mode
      // Check duplicate
      if (updatedList.some(s => s.nisn === pesertaForm.nisn.trim())) {
        alert('NISN ini sudah terdaftar!');
        return;
      }
      updatedList.push({
        id: 's_' + Date.now(),
        nisn: pesertaForm.nisn.trim(),
        nama: pesertaForm.nama.trim(),
        tingkat: pesertaForm.tingkat.trim() || 'XII',
        kelas: pesertaForm.kelas.trim() || 'Umum',
        status: 'Belum'
      });
    }

    saveStudents(updatedList);
    setStudents(updatedList);
    setShowPesertaModal(false);
    refreshData();
  };

  const handleDeletePeserta = (id: string) => {
    if (isReadOnly) return;
    const confirm = window.confirm('Apakah Anda yakin ingin menghapus peserta ini?');
    if (!confirm) return;

    const updated = students.filter(s => s.id !== id);
    saveStudents(updated);
    setStudents(updated);
    refreshData();
  };

  const handleUnlockPeserta = (id: string) => {
    // Unlocking is permitted for Pengawas too, as requested!
    const confirm = window.confirm('Apakah Anda yakin ingin membuka kunci akun ini agar siswa dapat login kembali?');
    if (!confirm) return;

    const updated = students.map(s => {
      if (s.id === id) {
        return { ...s, status: 'Belum' as const };
      }
      return s;
    });

    saveStudents(updated);
    setStudents(updated);
    refreshData();
    alert('Akun siswa berhasil diaktifkan kembali!');
  };

  // --- SOAL / EXAM HANDLERS ---
  const handleOpenSoalModal = (examItem: Exam | null = null) => {
    if (isReadOnly) return;
    if (examItem) {
      setEditingSoal(examItem);
      setSoalForm({
        tingkat: examItem.tingkat,
        mata: examItem.mata,
        link: examItem.link,
        token: examItem.token,
        waktu: examItem.waktu,
        mulai: examItem.mulai ? new Date(examItem.mulai).toISOString().substring(0, 16) : '',
        selesai: examItem.selesai ? new Date(examItem.selesai).toISOString().substring(0, 16) : '',
      });
    } else {
      setEditingSoal(null);
      setSoalForm({ tingkat: '', mata: '', link: '', token: '', waktu: 60, mulai: '', selesai: '' });
    }
    setShowSoalModal(true);
  };

  const handleSaveSoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!soalForm.tingkat || !soalForm.mata || !soalForm.link || !soalForm.token) {
      alert('Mohon lengkapi data Tingkat, Mapel, Link Soal, dan Token!');
      return;
    }

    let updatedList = [...exams];
    const formattedMulai = soalForm.mulai ? new Date(soalForm.mulai).toISOString() : '';
    const formattedSelesai = soalForm.selesai ? new Date(soalForm.selesai).toISOString() : '';

    if (editingSoal) {
      updatedList = updatedList.map(ex => {
        if (ex.id === editingSoal.id) {
          return {
            ...ex,
            tingkat: soalForm.tingkat.trim(),
            mata: soalForm.mata.trim(),
            link: soalForm.link.trim(),
            token: soalForm.token.trim(),
            waktu: Number(soalForm.waktu) || 60,
            mulai: formattedMulai,
            selesai: formattedSelesai
          };
        }
        return ex;
      });
    } else {
      updatedList.push({
        id: 'ex_' + Date.now(),
        tingkat: soalForm.tingkat.trim(),
        mata: soalForm.mata.trim(),
        link: soalForm.link.trim(),
        token: soalForm.token.trim(),
        waktu: Number(soalForm.waktu) || 60,
        mulai: formattedMulai,
        selesai: formattedSelesai
      });
    }

    saveExams(updatedList);
    setExams(sortExamsByDate(updatedList));
    setShowSoalModal(false);
  };

  const handleDeleteSoal = (id: string) => {
    if (isReadOnly) return;
    const confirm = window.confirm('Apakah Anda yakin ingin menghapus bank soal/penjadwalan ini?');
    if (!confirm) return;

    const updated = exams.filter(ex => ex.id !== id);
    saveExams(updated);
    setExams(sortExamsByDate(updated));
  };

  // --- SUPERVISOR HANDLERS ---
  const handleOpenSupervisorModal = (svItem: Supervisor | null = null) => {
    if (isReadOnly) return;
    if (svItem) {
      setEditingSupervisor(svItem);
      setSupervisorForm({ user: svItem.user, pass: svItem.pass, nama: svItem.nama, role: svItem.role });
    } else {
      setEditingSupervisor(null);
      setSupervisorForm({ user: '', pass: '', nama: '', role: 'Pengawas' });
    }
    setShowSupervisorModal(true);
  };

  const handleSaveSupervisor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supervisorForm.user || !supervisorForm.pass || !supervisorForm.nama) {
      alert('Mohon lengkapi semua kolom formulir pengawas!');
      return;
    }

    let updatedList = [...supervisors];
    if (editingSupervisor) {
      updatedList = updatedList.map(sv => {
        if (sv.id === editingSupervisor.id) {
          return { ...sv, ...supervisorForm };
        }
        return sv;
      });
    } else {
      if (updatedList.some(sv => sv.user === supervisorForm.user.trim())) {
        alert('Username ini sudah digunakan!');
        return;
      }
      updatedList.push({
        id: 'sv_' + Date.now(),
        user: supervisorForm.user.trim(),
        pass: supervisorForm.pass,
        nama: supervisorForm.nama.trim(),
        role: supervisorForm.role
      });
    }

    saveSupervisors(updatedList);
    setSupervisors(updatedList);
    setShowSupervisorModal(false);
  };

  const handleDeleteSupervisor = (id: string) => {
    if (isReadOnly) return;
    if (id === supervisor.id || id === '1') {
      alert('Anda tidak bisa menghapus akun Superadmin atau akun Anda sendiri!');
      return;
    }
    const confirm = window.confirm('Apakah Anda yakin ingin menghapus pengawas ini?');
    if (!confirm) return;

    const updated = supervisors.filter(sv => sv.id !== id);
    saveSupervisors(updated);
    setSupervisors(updated);
  };

  // --- XLSX IMPORT HANDLERS ---
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    setImportError('');

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = (file: File) => {
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      setImportError('File harus bertipe Excel (.xlsx atau .xls)');
      return;
    }

    parseXlsxStudents(file)
      .then(results => {
        setImportedStudents(results);
      })
      .catch(err => {
        setImportError(err.message || 'Gagal membaca atau mem-parse file Excel.');
      });
  };

  const handleSaveImported = () => {
    if (importedStudents.length === 0) return;

    const currentList = [...students];
    let insertedCount = 0;
    let duplicateCount = 0;

    importedStudents.forEach(cand => {
      // Check duplicate by NISN
      if (currentList.some(s => s.nisn === cand.nisn)) {
        duplicateCount++;
      } else {
        currentList.push({
          id: 's_imported_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
          nisn: cand.nisn,
          nama: cand.nama,
          tingkat: cand.tingkat,
          kelas: cand.kelas,
          status: 'Belum'
        });
        insertedCount++;
      }
    });

    saveStudents(currentList);
    setStudents(currentList);
    setImportedStudents([]);
    refreshData();

    alert(`Berhasil mengimpor siswa!\n- Ditambahkan: ${insertedCount} siswa\n- Dilewati (Sudah ada): ${duplicateCount} siswa`);
  };

  // --- SETTINGS HANDLERS ---
  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputSchoolName.trim()) {
      alert('Nama sekolah tidak boleh kosong!');
      return;
    }

    updateSettings({
      schoolName: inputSchoolName.trim(),
      logoUrl: inputLogoUrl.trim() || 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhD7mKvCj7XMXoZ3EGkFZ37RhLV42t8f6JOJRx8NZo5ehsSV0sM7eoErGMorImGx194-IuxEj6HHIVf-NsLeZaXdzumArgilOAr3AF6VpaQhCytLdDatqSz_mJ5W0MYvlih7ODJWklWHGkClRIsVr0fiwpbF4AEaxR2mEUWajlCrOCwv4WgLnNCRhhzqJg/w1200-h630-p-k-no-nu/logo%20smk%20kordova.png',
      themeColor: selectedThemeColor,
    });

    alert('Pengaturan sekolah, logo, dan tema warna berhasil disimpan!');
  };

  const handleSaveSupabaseConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const config = {
      url: supabaseUrl.trim(),
      anonKey: supabaseAnonKey.trim(),
      isEnabled: supabaseEnabled,
    };
    saveSupabaseConfig(config);
    setDbTestMessage({ text: 'Konfigurasi disimpan. Mengetes koneksi...', success: true });
    
    setIsTestingDb(true);
    const result = await testSupabaseConnection();
    setIsTestingDb(false);
    
    if (result.success) {
      setDbTestMessage({ success: true, text: result.message });
    } else {
      setDbTestMessage({ success: false, text: result.message });
    }
  };

  const handleTestConnection = async () => {
    setIsTestingDb(true);
    const result = await testSupabaseConnection();
    setIsTestingDb(false);
    if (result.success) {
      setDbTestMessage({ success: true, text: result.message });
    } else {
      setDbTestMessage({ success: false, text: result.message });
    }
  };

  const handleSyncToCloud = async () => {
    if (!confirm('Apakah Anda yakin ingin MENIMPA data di Supabase Cloud dengan data lokal saat ini? Semua data di database online akan diganti.')) return;
    setIsSyncingDb(true);
    const result = await syncLocalToSupabase(students, exams, supervisors, settings);
    setIsSyncingDb(false);
    alert(result.message);
  };

  const handlePullFromCloud = async () => {
    if (!confirm('Apakah Anda yakin ingin MENGUNDUH data dari Supabase Cloud? Ini akan menimpa seluruh data lokal di perangkat ini.')) return;
    setIsSyncingDb(true);
    const result = await pullSupabaseToLocal();
    setIsSyncingDb(false);
    alert(result.message);
    if (result.success) {
      refreshData();
    }
  };

  // Helper date formatter
  const formatDateTimeLocal = (isoStr: string) => {
    if (!isoStr) return <span className="text-slate-400 font-semibold italic text-xs">Tidak Diatur</span>;
    try {
      const d = new Date(isoStr);
      return (
        <div className="leading-tight">
          <div className="text-slate-700 font-bold text-xs">{d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}</div>
          <div className="text-slate-500 font-bold text-[10px] uppercase mt-0.5">{d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB</div>
        </div>
      );
    } catch {
      return <span className="text-slate-400">Error Format</span>;
    }
  };

  // Filter Kartu Ujian list
  const classesList = Array.from(new Set(students.map(s => s.kelas))).sort();
  
  const filteredStudentsForCards = students.filter(s => {
    if (cardClassFilter && s.kelas !== cardClassFilter) return false;
    if (cardSearch) {
      const q = cardSearch.toLowerCase();
      return s.nama.toLowerCase().includes(q) || s.nisn.includes(q);
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans print:bg-white">
      {/* Top Header Panel */}
      <header className="bg-white border-b border-slate-200 py-4 px-6 md:px-12 flex justify-between items-center relative z-20 print:hidden">
        <div className="flex items-center gap-3">
          <img src={settings.logoUrl} alt="Logo" className="w-10 h-10 object-contain" />
          <div>
            <h4 className="font-black text-slate-800 tracking-tight text-base md:text-lg">Administrator CBT</h4>
            <div className="flex items-center gap-2 mt-0.5">
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${themeClasses.badge}`}>
                {supervisor.role}
              </span>
              <span className="text-slate-400 font-bold text-xs">&middot; {settings.schoolName}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-slate-50 border border-slate-200 px-4 py-2 rounded-full text-xs font-bold text-slate-600 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>{supervisor.nama}</span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex-1 flex flex-col p-6 md:p-10 max-w-7xl w-full mx-auto print:p-0">
        {/* Navigation Tabs - Hidden on Print */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mb-8 print:hidden">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`py-3.5 px-4 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all duration-300 flex flex-col items-center justify-center gap-2 ${
              activeTab === 'dashboard' 
                ? `${themeClasses.primary} text-white shadow-lg shadow-slate-300` 
                : 'bg-white text-slate-600 hover:text-slate-800 border border-slate-200 hover:border-slate-300'
            }`}
          >
            <Activity size={18} />
            <span className="text-[10px]">Monitoring Live</span>
          </button>
          
          <button
            onClick={() => setActiveTab('peserta')}
            className={`py-3.5 px-4 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all duration-300 flex flex-col items-center justify-center gap-2 ${
              activeTab === 'peserta' 
                ? `${themeClasses.primary} text-white shadow-lg shadow-slate-300` 
                : 'bg-white text-slate-600 hover:text-slate-800 border border-slate-200 hover:border-slate-300'
            }`}
          >
            <Users size={18} />
            <span className="text-[10px]">Data Peserta</span>
          </button>

          <button
            onClick={() => setActiveTab('soal')}
            className={`py-3.5 px-4 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all duration-300 flex flex-col items-center justify-center gap-2 ${
              activeTab === 'soal' 
                ? `${themeClasses.primary} text-white shadow-lg shadow-slate-300` 
                : 'bg-white text-slate-600 hover:text-slate-800 border border-slate-200 hover:border-slate-300'
            }`}
          >
            <FileText size={18} />
            <span className="text-[10px]">Bank Soal</span>
          </button>

          <button
            onClick={() => setActiveTab('pengawas')}
            className={`py-3.5 px-4 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all duration-300 flex flex-col items-center justify-center gap-2 ${
              activeTab === 'pengawas' 
                ? `${themeClasses.primary} text-white shadow-lg shadow-slate-300` 
                : 'bg-white text-slate-600 hover:text-slate-800 border border-slate-200 hover:border-slate-300'
            }`}
          >
            <UserCheck size={18} />
            <span className="text-[10px]">Pengawas</span>
          </button>

          <button
            onClick={() => setActiveTab('cards')}
            className={`py-3.5 px-4 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all duration-300 flex flex-col items-center justify-center gap-2 ${
              activeTab === 'cards' 
                ? `${themeClasses.primary} text-white shadow-lg shadow-slate-300` 
                : 'bg-white text-slate-600 hover:text-slate-800 border border-slate-200 hover:border-slate-300'
            }`}
          >
            <LayoutGrid size={18} />
            <span className="text-[10px]">Kartu Ujian</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`py-3.5 px-4 rounded-2xl font-bold text-xs uppercase tracking-wider transition-all duration-300 flex flex-col items-center justify-center gap-2 ${
              activeTab === 'settings' 
                ? `${themeClasses.primary} text-white shadow-lg shadow-slate-300` 
                : 'bg-white text-slate-600 hover:text-slate-800 border border-slate-200 hover:border-slate-300'
            }`}
          >
            <Settings size={18} />
            <span className="text-[10px]">Pengaturan</span>
          </button>
        </div>

        {/* Dynamic Content Views */}
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div
              key="tab-dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6 print:hidden"
            >
              {/* Stats Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="bg-white border border-slate-200 rounded-3xl p-6 flex items-center shadow-sm">
                  <div className={`w-14 h-14 rounded-2xl ${themeClasses.primary} text-white flex items-center justify-center mr-5 shadow-md`}>
                    <Users size={24} />
                  </div>
                  <div>
                    <h6 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Total Peserta</h6>
                    <h3 className="text-3xl font-black text-slate-800">{totalStudents}</h3>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-3xl p-6 flex items-center shadow-sm">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-white flex items-center justify-center mr-5 shadow-md">
                    <Activity size={24} className="animate-pulse" />
                  </div>
                  <div>
                    <h6 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Aktif Ujian</h6>
                    <h3 className="text-3xl font-black text-slate-800">{activeStudents}</h3>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-3xl p-6 flex items-center shadow-sm">
                  <div className="w-14 h-14 rounded-2xl bg-slate-400 text-white flex items-center justify-center mr-5 shadow-md">
                    <CheckCircle2 size={24} />
                  </div>
                  <div>
                    <h6 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Sudah Selesai</h6>
                    <h3 className="text-3xl font-black text-slate-800">{finishedStudents}</h3>
                  </div>
                </div>
              </div>

              {/* Feed Progress Real-time */}
              <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <Activity size={20} className={themeClasses.text} />
                    <h5 className="font-black text-slate-800 text-base">Feed Progres Ujian Real-time</h5>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    <button
                      onClick={() => {
                        setIsLiveSync(!isLiveSync);
                      }}
                      className={`text-xs font-bold py-1.5 px-3 rounded-full flex items-center gap-1.5 transition-all ${
                        isLiveSync 
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' 
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      <RefreshCw size={12} className={isLiveSync ? 'animate-spin' : ''} />
                      {isLiveSync ? 'Live Sync Aktif' : 'Sync Dijeda'}
                    </button>
                    <button
                      onClick={refreshData}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1"
                    >
                      <RefreshCw size={12} />
                      Muat Ulang
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-100">
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest w-16">No</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">NISN</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Nama Lengkap</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Rombel / Kelas</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-12 text-center text-slate-400 font-bold text-sm">
                            Belum ada data peserta terdaftar.
                          </td>
                        </tr>
                      ) : (
                        students.map((stud, idx) => (
                          <tr key={stud.id} className="border-b border-slate-100 hover:bg-slate-50/50 transition-all font-semibold">
                            <td className="py-4.5 px-6 text-slate-400 text-sm">{idx + 1}</td>
                            <td className="py-4.5 px-6 text-slate-800 font-bold text-sm">{stud.nisn}</td>
                            <td className="py-4.5 px-6 text-slate-800 text-sm font-black">{stud.nama}</td>
                            <td className="py-4.5 px-6 text-slate-500 text-sm">{stud.kelas}</td>
                            <td className="py-4.5 px-6 text-center">
                              {stud.status === 'Belum' && (
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
                                  Belum Ujian
                                </span>
                              )}
                              {stud.status === 'Mengerjakan' && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                  Mengerjakan
                                </span>
                              )}
                              {stud.status === 'Selesai' && (
                                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                                  Selesai
                                </span>
                              )}
                              {stud.status.includes('Dikunci') && (
                                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 animate-pulse">
                                  <ShieldAlert size={12} />
                                  Kecurangan / Dikunci
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'peserta' && (
            <motion.div
              key="tab-peserta"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6 print:hidden"
            >
              {/* Import XLSX Section */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                  <div>
                    <h5 className="font-black text-slate-800 text-base flex items-center gap-2">
                      <FileSpreadsheet className="text-emerald-600" size={20} />
                      Import Siswa via XLSX
                    </h5>
                    <p className="text-xs font-semibold text-slate-400 mt-0.5">
                      Unggah template Excel berisi kolom NISN, Nama Lengkap, Tingkat, Kelas.
                    </p>
                  </div>

                  <button
                    onClick={() => downloadXlsxTemplate(settings.schoolName)}
                    className="text-xs font-bold py-2.5 px-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-all flex items-center gap-2 shadow-sm"
                  >
                    <Download size={14} />
                    Unduh Template XLSX
                  </button>
                </div>

                {/* Drag and Drop Zone */}
                <div
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer ${
                    dragActive 
                      ? 'border-emerald-500 bg-emerald-50/40' 
                      : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="file"
                    id="excel-file-upload"
                    className="hidden"
                    accept=".xlsx, .xls"
                    onChange={handleFileChange}
                  />
                  <label htmlFor="excel-file-upload" className="cursor-pointer flex flex-col items-center">
                    <Upload size={32} className="text-slate-400 mb-3" />
                    <span className="text-sm font-bold text-slate-700">Tarik & lepas file disini, atau <span className={themeClasses.text}>cari file Excel</span></span>
                    <span className="text-xs font-bold text-slate-400 mt-1">Hanya file berekstensi .xlsx atau .xls</span>
                  </label>
                </div>

                {importError && (
                  <div className="mt-4 p-4 rounded-xl bg-red-50 border border-red-100 text-xs font-bold text-red-700 flex items-center gap-2">
                    <AlertCircle size={14} />
                    {importError}
                  </div>
                )}

                {/* Imported Preview List */}
                {importedStudents.length > 0 && (
                  <div className="mt-6 border border-slate-200 rounded-2xl p-5 bg-slate-50/40">
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                        Pratinjau Hasil Import ({importedStudents.length} siswa)
                      </span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setImportedStudents([])}
                          className="text-xs font-bold text-slate-400 hover:text-slate-600 px-3 py-1.5"
                        >
                          Batal
                        </button>
                        <button
                          onClick={handleSaveImported}
                          className="text-xs font-bold py-1.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow transition-all"
                        >
                          Simpan Hasil Import
                        </button>
                      </div>
                    </div>

                    <div className="max-h-60 overflow-y-auto border border-slate-100 rounded-xl bg-white">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-100 sticky top-0">
                            <th className="p-3 font-black text-slate-400">NISN</th>
                            <th className="p-3 font-black text-slate-400">Nama Lengkap</th>
                            <th className="p-3 font-black text-slate-400">Tingkat</th>
                            <th className="p-3 font-black text-slate-400">Kelas</th>
                          </tr>
                        </thead>
                        <tbody>
                          {importedStudents.map((cand, i) => (
                            <tr key={i} className="border-b border-slate-100 hover:bg-slate-50">
                              <td className="p-3 font-bold text-slate-800">{cand.nisn}</td>
                              <td className="p-3 font-black text-slate-800">{cand.nama}</td>
                              <td className="p-3 font-semibold text-slate-500">{cand.tingkat}</td>
                              <td className="p-3 font-semibold text-slate-500">{cand.kelas}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* Students List Directory */}
              <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <Users size={20} className={themeClasses.text} />
                    <h5 className="font-black text-slate-800 text-base">Direktori Peserta Ujian</h5>
                  </div>

                  {!isReadOnly && (
                    <button
                      onClick={() => handleOpenPesertaModal()}
                      className={`text-xs font-bold py-2.5 px-4 rounded-xl text-white ${themeClasses.primary} ${themeClasses.hover} shadow-md shadow-slate-200 flex items-center gap-1.5`}
                    >
                      <Plus size={14} />
                      Tambah Peserta
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-100">
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest w-16">No</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">NISN</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Nama</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Tingkat</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Kelas</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Status</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest text-center w-40">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-slate-400 font-bold text-sm">
                            Tidak ada peserta terdaftar. Gunakan tombol diatas atau XLSX Import.
                          </td>
                        </tr>
                      ) : (
                        students.map((stud, idx) => {
                          const isLocked = stud.status.toLowerCase().includes('kunci') || stud.status.toLowerCase().includes('pelanggaran');
                          return (
                            <tr key={stud.id} className="border-b border-slate-100 hover:bg-slate-50/50 transition-all font-semibold">
                              <td className="py-4 px-6 text-slate-400 text-sm">{idx + 1}</td>
                              <td className="py-4 px-6 text-slate-800 text-sm font-bold">{stud.nisn}</td>
                              <td className="py-4 px-6 text-slate-800 text-sm font-black">{stud.nama}</td>
                              <td className="py-4 px-6 text-slate-500 text-sm">{stud.tingkat}</td>
                              <td className="py-4 px-6 text-slate-500 text-sm">{stud.kelas}</td>
                              <td className="py-4 px-6 text-sm">
                                {stud.status === 'Belum' && <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600">Belum Ujian</span>}
                                {stud.status === 'Mengerjakan' && <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">Mengerjakan</span>}
                                {stud.status === 'Selesai' && <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">Selesai</span>}
                                {isLocked && <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800">Dikunci</span>}
                              </td>
                              <td className="py-4 px-6">
                                <div className="flex items-center justify-center gap-1.5">
                                  {isLocked && (
                                    <button
                                      onClick={() => handleUnlockPeserta(stud.id)}
                                      className="p-1.5 text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg font-bold flex items-center gap-0.5"
                                      title="Buka Kunci Akun Siswa"
                                    >
                                      <Unlock size={12} />
                                      Buka Kunci
                                    </button>
                                  )}
                                  
                                  {!isReadOnly && (
                                    <>
                                      <button
                                        onClick={() => handleOpenPesertaModal(stud)}
                                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-all"
                                        title="Edit"
                                      >
                                        <Edit2 size={13} />
                                      </button>
                                      <button
                                        onClick={() => handleDeletePeserta(stud.id)}
                                        className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-slate-100 rounded-lg transition-all"
                                        title="Hapus"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'soal' && (
            <motion.div
              key="tab-soal"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6 print:hidden"
            >
              <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <FileText size={20} className={themeClasses.text} />
                    <h5 className="font-black text-slate-800 text-base">Database Bank Soal & Penjadwalan</h5>
                  </div>

                  {!isReadOnly && (
                    <button
                      onClick={() => handleOpenSoalModal()}
                      className={`text-xs font-bold py-2.5 px-4 rounded-xl text-white ${themeClasses.primary} ${themeClasses.hover} shadow-md shadow-slate-200 flex items-center gap-1.5`}
                    >
                      <Plus size={14} />
                      Buat Jadwal Soal
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-100">
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest w-16">No</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Tingkat / Mapel</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Token</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Durasi</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Jadwal Mulai</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Batas Akhir</th>
                        {!isReadOnly && <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest text-center w-28">Aksi</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {exams.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-slate-400 font-bold text-sm">
                            Tidak ada bank soal atau jadwal ujian tersedia.
                          </td>
                        </tr>
                      ) : (
                        exams.map((ex, idx) => (
                          <tr key={ex.id} className="border-b border-slate-100 hover:bg-slate-50/50 transition-all font-semibold">
                            <td className="py-4 px-6 text-slate-400 text-sm">{idx + 1}</td>
                            <td className="py-4 px-6 text-sm">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                {ex.tingkat}
                              </span>
                              <div className="text-slate-800 font-black mt-1 text-sm">{ex.mata}</div>
                            </td>
                            <td className="py-4 px-6 text-sm">
                              <span className="font-mono font-bold text-emerald-600 tracking-wider bg-emerald-50 px-2 py-1 rounded">
                                {ex.token}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-slate-700 text-sm font-bold">{ex.waktu} Menit</td>
                            <td className="py-4 px-6 text-sm">{formatDateTimeLocal(ex.mulai)}</td>
                            <td className="py-4 px-6 text-sm">{formatDateTimeLocal(ex.selesai)}</td>
                            
                            {!isReadOnly && (
                              <td className="py-4 px-6">
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    onClick={() => handleOpenSoalModal(ex)}
                                    className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-all"
                                    title="Edit"
                                  >
                                    <Edit2 size={13} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteSoal(ex.id)}
                                    className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-slate-100 rounded-lg transition-all"
                                    title="Hapus"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'pengawas' && (
            <motion.div
              key="tab-pengawas"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6 print:hidden"
            >
              <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <UserCheck size={20} className={themeClasses.text} />
                    <h5 className="font-black text-slate-800 text-base">Manajemen Pengawas / Admin</h5>
                  </div>

                  {!isReadOnly && (
                    <button
                      onClick={() => handleOpenSupervisorModal()}
                      className={`text-xs font-bold py-2.5 px-4 rounded-xl text-white ${themeClasses.primary} ${themeClasses.hover} shadow-md shadow-slate-200 flex items-center gap-1.5`}
                    >
                      <Plus size={14} />
                      Tambah Pengawas
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-100">
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest w-16">No</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Username</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Password</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Nama Lengkap</th>
                        <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest">Peran Akses</th>
                        {!isReadOnly && <th className="py-4 px-6 text-xs font-black text-slate-400 uppercase tracking-widest text-center w-28">Aksi</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {supervisors.map((sv, idx) => (
                        <tr key={sv.id} className="border-b border-slate-100 hover:bg-slate-50/50 transition-all font-semibold">
                          <td className="py-4 px-6 text-slate-400 text-sm">{idx + 1}</td>
                          <td className="py-4 px-6 text-slate-800 text-sm font-bold">{sv.user}</td>
                          <td className="py-4 px-6 text-sm">
                            <span className="font-mono bg-slate-100 px-2.5 py-1 text-slate-500 rounded border text-xs">
                              {sv.id === supervisor.id || supervisor.role === 'Super Admin' ? sv.pass : '********'}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-slate-800 text-sm font-black">{sv.nama}</td>
                          <td className="py-4 px-6 text-sm">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              sv.role === 'Super Admin' 
                                ? 'bg-indigo-100 text-indigo-800' 
                                : 'bg-slate-100 text-slate-700'
                            }`}>
                              {sv.role}
                            </span>
                          </td>
                          
                          {!isReadOnly && (
                            <td className="py-4 px-6">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  onClick={() => handleOpenSupervisorModal(sv)}
                                  className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-all"
                                  title="Edit"
                                >
                                  <Edit2 size={13} />
                                </button>
                                <button
                                  onClick={() => handleDeleteSupervisor(sv.id)}
                                  disabled={sv.id === '1' || sv.id === supervisor.id}
                                  className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-slate-100 rounded-lg transition-all disabled:opacity-30"
                                  title="Hapus"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'cards' && (
            <motion.div
              key="tab-cards"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              {/* Card Filter & Customize Controls - Hidden on Print */}
              <div className="space-y-6 print:hidden">
                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-5 mb-5">
                    <div>
                      <h5 className="font-black text-slate-800 text-base">Cetak Kartu Ujian Siswa (Layout A4 - 6 Kartu)</h5>
                      <p className="text-xs font-semibold text-slate-400 mt-0.5">
                        Gunakan panel di bawah ini untuk memfilter peserta dan menyesuaikan layout cetak kartu ujian di lapangan.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                      <button
                        onClick={() => window.print()}
                        className={`py-3 px-5 rounded-xl text-white ${themeClasses.primary} ${themeClasses.hover} text-xs font-bold flex items-center gap-2 shadow-md shadow-slate-200 w-full sm:w-auto justify-center`}
                      >
                        <Printer size={15} />
                        Cetak Sekarang (A4 - 6 Kartu)
                      </button>
                    </div>
                  </div>

                  {/* Filter & Live Custom Settings Panel */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Column 1: Filters */}
                    <div className="bg-slate-50 border border-slate-200/60 rounded-2xl p-4.5 space-y-4">
                      <h6 className="text-xs font-black text-slate-700 uppercase tracking-wider border-b pb-2">1. Filter Peserta</h6>
                      
                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Pilih Rombel / Kelas</label>
                        <select
                          value={cardClassFilter}
                          onChange={(e) => setCardClassFilter(e.target.value)}
                          className="w-full py-2 px-3 border border-slate-200 bg-white rounded-xl outline-none text-xs font-bold text-slate-700 cursor-pointer focus:border-slate-300"
                        >
                          <option value="">Semua Kelas</option>
                          {classesList.map(c => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Cari Nama / NISN</label>
                        <input
                          type="text"
                          value={cardSearch}
                          onChange={(e) => setCardSearch(e.target.value)}
                          placeholder="Ketik kata kunci pencarian..."
                          className="w-full py-2 px-3 border border-slate-200 bg-white rounded-xl outline-none text-xs font-bold text-slate-700 placeholder:text-slate-400 focus:border-slate-300"
                        />
                      </div>

                      <div className="text-[10px] font-bold text-slate-500 bg-white border border-slate-200/80 rounded-xl p-3 flex justify-between items-center">
                        <span>Total Terfilter:</span>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-black ${themeClasses.badge}`}>
                          {filteredStudentsForCards.length} Siswa
                        </span>
                      </div>
                    </div>

                    {/* Column 2: Dimensions & Layout */}
                    <div className="bg-slate-50 border border-slate-200/60 rounded-2xl p-4.5 space-y-4">
                      <h6 className="text-xs font-black text-slate-700 uppercase tracking-wider border-b pb-2">2. Desain & Dimensi Kartu</h6>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Tinggi Kartu (mm)</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="range"
                              min="75"
                              max="95"
                              value={cardSettings.cardHeight}
                              onChange={(e) => setCardSettings({ ...cardSettings, cardHeight: Number(e.target.value) })}
                              className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-slate-800"
                            />
                            <span className="text-[11px] font-black text-slate-700 min-w-[28px] text-right">{cardSettings.cardHeight}</span>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Gap Margin (mm)</label>
                          <div className="flex items-center gap-2">
                            <input
                              type="range"
                              min="2"
                              max="15"
                              value={cardSettings.marginSize}
                              onChange={(e) => setCardSettings({ ...cardSettings, marginSize: Number(e.target.value) })}
                              className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-slate-800"
                            />
                            <span className="text-[11px] font-black text-slate-700 min-w-[28px] text-right">{cardSettings.marginSize}</span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Logo (px)</label>
                          <input
                            type="number"
                            min="30"
                            max="70"
                            value={cardSettings.logoSize}
                            onChange={(e) => setCardSettings({ ...cardSettings, logoSize: Number(e.target.value) })}
                            className="w-full py-1 px-2 border border-slate-200 bg-white rounded-lg text-center text-xs font-bold text-slate-700"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Font Judul</label>
                          <input
                            type="number"
                            min="9"
                            max="16"
                            value={cardSettings.fontSizeTitle}
                            onChange={(e) => setCardSettings({ ...cardSettings, fontSizeTitle: Number(e.target.value) })}
                            className="w-full py-1 px-2 border border-slate-200 bg-white rounded-lg text-center text-xs font-bold text-slate-700"
                          />
                        </div>
                        <div>
                          <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Font Data</label>
                          <input
                            type="number"
                            min="9"
                            max="16"
                            value={cardSettings.fontSizeBody}
                            onChange={(e) => setCardSettings({ ...cardSettings, fontSizeBody: Number(e.target.value) })}
                            className="w-full py-1 px-2 border border-slate-200 bg-white rounded-lg text-center text-xs font-bold text-slate-700"
                          />
                        </div>
                      </div>

                      <div className="space-y-2 border-t pt-2.5">
                        <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-600 select-none">
                          <input
                            type="checkbox"
                            checked={cardSettings.showPhotoPlaceholder}
                            onChange={(e) => setCardSettings({ ...cardSettings, showPhotoPlaceholder: e.target.checked })}
                            className="rounded border-slate-300 text-slate-800 focus:ring-slate-500 cursor-pointer"
                          />
                          <span>Tampilkan Kotak Foto Siswa (3x4)</span>
                        </label>

                        <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-600 select-none">
                          <input
                            type="checkbox"
                            checked={cardSettings.showBarcode}
                            onChange={(e) => setCardSettings({ ...cardSettings, showBarcode: e.target.checked })}
                            className="rounded border-slate-300 text-slate-800 focus:ring-slate-500 cursor-pointer"
                          />
                          <span>Tampilkan Barcode Ujian</span>
                        </label>
                      </div>
                    </div>

                    {/* Column 3: Signatures & Notes */}
                    <div className="bg-slate-50 border border-slate-200/60 rounded-2xl p-4.5 space-y-3">
                      <h6 className="text-xs font-black text-slate-700 uppercase tracking-wider border-b pb-2 flex justify-between items-center">
                        <span>3. TTD & Tata Tertib</span>
                        <label className="flex items-center gap-1.5 cursor-pointer text-[10px] font-bold text-slate-500 lowercase select-none">
                          <input
                            type="checkbox"
                            checked={cardSettings.showSignature}
                            onChange={(e) => setCardSettings({ ...cardSettings, showSignature: e.target.checked })}
                            className="rounded border-slate-300 text-slate-800 focus:ring-slate-500 cursor-pointer"
                          />
                          <span>Aktif TTD</span>
                        </label>
                      </h6>

                      {cardSettings.showSignature && (
                        <div className="grid grid-cols-2 gap-2">
                          <div className="col-span-1">
                            <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Jabatan TTD</label>
                            <input
                              type="text"
                              value={cardSettings.principalTitle}
                              onChange={(e) => setCardSettings({ ...cardSettings, principalTitle: e.target.value })}
                              className="w-full py-1.5 px-2 border border-slate-200 bg-white rounded-lg text-xs font-bold text-slate-700"
                            />
                          </div>
                          <div className="col-span-1">
                            <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Nama Pejabat</label>
                            <input
                              type="text"
                              value={cardSettings.principalName}
                              onChange={(e) => setCardSettings({ ...cardSettings, principalName: e.target.value })}
                              className="w-full py-1.5 px-2 border border-slate-200 bg-white rounded-lg text-xs font-bold text-slate-700"
                            />
                          </div>
                          <div className="col-span-2">
                            <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Nomor Induk Pegawai (NIP)</label>
                            <input
                              type="text"
                              value={cardSettings.principalNip}
                              onChange={(e) => setCardSettings({ ...cardSettings, principalNip: e.target.value })}
                              className="w-full py-1.5 px-2 border border-slate-200 bg-white rounded-lg text-xs font-bold text-slate-700"
                              placeholder="Kosongkan jika tidak ada"
                            />
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">Tata Tertib / Catatan</label>
                        <textarea
                          value={cardSettings.customNote}
                          onChange={(e) => setCardSettings({ ...cardSettings, customNote: e.target.value })}
                          rows={2}
                          className="w-full py-1.5 px-2 border border-slate-200 bg-white rounded-lg text-xs font-semibold text-slate-600 outline-none leading-normal"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Printable Grid Cards & WYSIWYG Pagination Preview */}
              <div className="flex flex-col items-center gap-10 mt-6 print:mt-0 print:gap-0 print:p-0">
                <style>{`
                  @media print {
                    /* Dynamic print definitions using cardSettings state */
                    body * {
                      visibility: hidden;
                    }
                    #print-pages-container, #print-pages-container * {
                      visibility: visible;
                    }
                    #print-pages-container {
                      position: absolute;
                      left: 0;
                      top: 0;
                      width: 210mm !important;
                      margin: 0 !important;
                      padding: 0 !important;
                    }
                    .print-page {
                      width: 210mm !important;
                      height: 297mm !important;
                      padding: 10mm !important;
                      box-sizing: border-box !important;
                      page-break-after: always !important;
                      page-break-inside: avoid !important;
                      background: white !important;
                      display: grid !important;
                      grid-template-columns: 1fr 1fr !important;
                      grid-template-rows: 1fr 1fr 1fr !important;
                      gap: \${cardSettings.marginSize}mm !important;
                      box-shadow: none !important;
                      border: none !important;
                      border-radius: 0 !important;
                      margin: 0 !important;
                    }
                    .print-card {
                      height: \${cardSettings.cardHeight}mm !important;
                      box-sizing: border-box !important;
                      border: 1px solid #94a3b8 !important;
                      border-radius: 12px !important;
                      background: white !important;
                      page-break-inside: avoid !important;
                      -webkit-print-color-adjust: exact !important;
                      print-color-adjust: exact !important;
                    }
                    .print-header {
                      background: linear-gradient(135deg, \${settings.themeColor === 'emerald' ? '#059669, #065f46' : settings.themeColor === 'blue' ? '#2563eb, #1e40af' : settings.themeColor === 'purple' ? '#9333ea, #6b21a8' : settings.themeColor === 'orange' ? '#f97316, #c2410c' : settings.themeColor === 'rose' ? '#f43f5e, #be123c' : '#14b8a6, #0f766e'}) !important;
                      -webkit-print-color-adjust: exact !important;
                      print-color-adjust: exact !important;
                    }
                  }
                `}</style>

                {filteredStudentsForCards.length === 0 ? (
                  <div className="w-full text-center py-12 text-slate-400 font-bold text-sm bg-white rounded-3xl border border-slate-200 print:hidden">
                    Tidak ada data peserta untuk ditampilkan dengan filter ini.
                  </div>
                ) : (
                  <div id="print-pages-container" className="space-y-8 print:space-y-0 print:m-0 print:p-0 flex flex-col items-center w-full">
                    {(() => {
                      const chunks = [];
                      for (let i = 0; i < filteredStudentsForCards.length; i += 6) {
                        chunks.push(filteredStudentsForCards.slice(i, i + 6));
                      }
                      return chunks;
                    })().map((page, pageIdx) => (
                      <div 
                        key={pageIdx} 
                        className="print-page bg-white shadow-xl border border-slate-200/80 rounded-3xl p-[10mm] w-full max-w-[210mm] min-h-[297mm] box-border grid grid-cols-1 sm:grid-cols-2 gap-4 print:shadow-none print:border-none print:rounded-none relative"
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr',
                          gridTemplateRows: '1fr 1fr 1fr',
                          gap: `${cardSettings.marginSize}mm`,
                        }}
                      >
                        {/* Page numbering watermark inside the browser preview (hidden on print) */}
                        <div className="absolute top-2.5 right-4 text-[10px] font-black uppercase text-slate-300 tracking-wider select-none print:hidden">
                          Kertas A4 - Halaman {pageIdx + 1}
                        </div>

                        {page.map((stud) => (
                          <div 
                            key={stud.id} 
                            className="print-card border border-slate-200 rounded-2xl p-0 flex flex-col justify-between bg-white shadow-sm overflow-hidden hover:border-slate-300 transition-all"
                            style={{
                              height: `${cardSettings.cardHeight}mm`,
                            }}
                          >
                            {/* Card Header with Theme Colors */}
                            <div className={`px-4 py-2 bg-gradient-to-r ${themeClasses.gradient} print-header text-white flex items-center gap-3 border-b border-black/10`}>
                              <img 
                                src={settings.logoUrl} 
                                alt="Logo" 
                                style={{ width: `${cardSettings.logoSize}px`, height: `${cardSettings.logoSize}px` }} 
                                className="object-contain bg-white/95 p-1 rounded-lg shadow-sm"
                              />
                              <div className="flex-1 min-w-0">
                                <h6 
                                  style={{ fontSize: `${cardSettings.fontSizeTitle}px` }} 
                                  className="font-black tracking-wider uppercase text-white leading-tight drop-shadow-sm"
                                >
                                  KARTU PESERTA UJIAN
                                </h6>
                                <span className="text-[10px] font-bold text-white/90 uppercase block truncate leading-none mt-1">
                                  {settings.schoolName}
                                </span>
                              </div>
                            </div>

                            {/* Card Body & Footer inside Padded Container */}
                            <div className="flex-1 p-3.5 flex flex-col justify-between min-h-0">
                              {/* Card Content (Details & Photo) */}
                              <div className="flex gap-3 min-h-0 items-center">
                                {/* Left side: Photo Placeholder */}
                                {cardSettings.showPhotoPlaceholder && (
                                  <div className="w-[18mm] h-[25mm] border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50 flex flex-col items-center justify-center text-slate-400 shrink-0 self-center">
                                    <span className="text-[7px] font-black uppercase tracking-widest leading-none">Foto</span>
                                    <span className="text-[9px] font-black mt-0.5 text-slate-500">3 x 4</span>
                                  </div>
                                )}

                                {/* Right side: Table info */}
                                <div className="flex-1 min-w-0">
                                  <table className="w-full text-left border-collapse" style={{ fontSize: `${cardSettings.fontSizeBody}px` }}>
                                    <tbody>
                                      <tr className="border-b border-slate-100/50">
                                        <td className="py-0.5 text-slate-400 font-bold uppercase tracking-wider text-[8px] w-12 leading-none">NISN</td>
                                        <td className="py-0.5 font-bold text-slate-900 truncate leading-none">: {stud.nisn}</td>
                                      </tr>
                                      <tr className="border-b border-slate-100/50">
                                        <td className="py-1 text-slate-400 font-bold uppercase tracking-wider text-[8px] leading-none">Nama</td>
                                        <td className="py-1 font-black text-slate-900 truncate uppercase max-w-[150px] leading-none">: {stud.nama}</td>
                                      </tr>
                                      <tr className="border-b border-slate-100/50">
                                        <td className="py-1 text-slate-400 font-bold uppercase tracking-wider text-[8px] leading-none">Tingkat</td>
                                        <td className="py-1 font-bold text-slate-700 leading-none">: {stud.tingkat}</td>
                                      </tr>
                                      <tr className="border-b border-slate-100/50">
                                        <td className="py-1 text-slate-400 font-bold uppercase tracking-wider text-[8px] leading-none">Kelas</td>
                                        <td className="py-1 font-bold text-slate-700 leading-none">: {stud.kelas}</td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>
                              </div>

                              {/* Card Footer: Notes & Signature & Barcode */}
                              <div className="mt-2 pt-2 border-t border-slate-100 flex justify-between items-end gap-2">
                                {/* Note instructions on the card */}
                                <div className="flex-1 min-w-0">
                                  <span className="text-[6.5px] font-black text-slate-400 uppercase tracking-widest block mb-0.5">Tata Tertib & Info</span>
                                  <p className="text-[7.5px] leading-tight text-slate-500 font-medium whitespace-pre-line truncate max-h-[36px]">
                                    {cardSettings.customNote}
                                  </p>
                                  {cardSettings.showBarcode && (
                                    <div className="mt-1 flex flex-col items-start leading-none shrink-0">
                                      {/* Simulated barcode */}
                                      <div className="flex h-3 gap-[1px] items-stretch">
                                        <div className="w-[1px] bg-slate-900"></div>
                                        <div className="w-[2px] bg-slate-900"></div>
                                        <div className="w-[1px] bg-transparent"></div>
                                        <div className="w-[1px] bg-slate-900"></div>
                                        <div className="w-[3px] bg-slate-900"></div>
                                        <div className="w-[1px] bg-slate-900"></div>
                                        <div className="w-[2px] bg-transparent"></div>
                                        <div className="w-[2px] bg-slate-900"></div>
                                        <div className="w-[1px] bg-slate-900"></div>
                                        <div className="w-[3px] bg-slate-900"></div>
                                        <div className="w-[1px] bg-transparent"></div>
                                        <div className="w-[1px] bg-slate-900"></div>
                                      </div>
                                      <span className="text-[6px] font-mono tracking-wider text-slate-400 mt-0.5">*{stud.nisn}*</span>
                                    </div>
                                  )}
                                </div>

                                {/* Signature Placement */}
                                {cardSettings.showSignature && (
                                  <div className="text-right shrink-0 min-w-[100px] leading-tight flex flex-col items-end">
                                    <span className="text-[6.5px] text-slate-400 font-bold uppercase tracking-wider">{cardSettings.principalTitle},</span>
                                    <div className="h-5 w-full flex items-center justify-center relative">
                                      {/* Subtle stamp outline to make it super authentic */}
                                      <div className="absolute right-2 opacity-10 border border-emerald-500 text-emerald-500 text-[6px] font-bold rounded-full w-7 h-7 flex items-center justify-center rotate-12 uppercase">
                                        STAMP
                                      </div>
                                    </div>
                                    <span className="text-[8px] font-black text-slate-800 uppercase underline block leading-none">{cardSettings.principalName}</span>
                                    {cardSettings.principalNip && (
                                      <span className="text-[6px] text-slate-500 block leading-none mt-0.5">NIP: {cardSettings.principalNip}</span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'settings' && (
            <motion.div
              key="tab-settings"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6 print:hidden"
            >
              <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm max-w-2xl mx-auto">
                <div className="border-b border-slate-100 pb-5 mb-6">
                  <h5 className="font-black text-slate-800 text-base flex items-center gap-2">
                    <Settings className="text-slate-600" size={20} />
                    Pengaturan Identitas & Tema CBT
                  </h5>
                  <p className="text-xs font-semibold text-slate-400 mt-0.5">
                    Modifikasi logo sekolah, nama lembaga, dan warna aksen tema visual aplikasi secara real-time.
                  </p>
                </div>

                <form onSubmit={handleSaveSettings} className="space-y-5">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Nama Sekolah / Lembaga
                    </label>
                    <input
                      type="text"
                      value={inputSchoolName}
                      onChange={(e) => setInputSchoolName(e.target.value)}
                      placeholder="Contoh: SMKs Cordova Tebo"
                      className="w-full py-3 px-4 border border-slate-200 bg-slate-50 focus:bg-white focus:border-slate-300 rounded-xl outline-none text-sm font-bold text-slate-800 transition-all"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      URL Link Logo Sekolah
                    </label>
                    <input
                      type="url"
                      value={inputLogoUrl}
                      onChange={(e) => setInputLogoUrl(e.target.value)}
                      placeholder="Masukkan URL Logo (Format JPG/PNG)"
                      className="w-full py-3 px-4 border border-slate-200 bg-slate-50 focus:bg-white focus:border-slate-300 rounded-xl outline-none text-sm font-semibold text-slate-800 transition-all"
                    />
                    <span className="text-[10px] font-bold text-slate-400 mt-1 block">
                      Rekomendasi link gambar transparan (PNG). Anda dapat menggunakan logo default yang tersedia.
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
                      Pilihan Warna Tema Aplikasi
                    </label>
                    
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                      {(['emerald', 'blue', 'purple', 'orange', 'rose', 'teal'] as ThemeColor[]).map((col) => {
                        const bgColors: Record<ThemeColor, string> = {
                          emerald: 'bg-emerald-500',
                          blue: 'bg-blue-600',
                          purple: 'bg-purple-600',
                          orange: 'bg-orange-500',
                          rose: 'bg-rose-500',
                          teal: 'bg-teal-500'
                        };
                        return (
                          <button
                            key={col}
                            type="button"
                            onClick={() => setSelectedThemeColor(col)}
                            className={`p-3.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all ${
                              selectedThemeColor === col 
                                ? 'border-slate-800 bg-slate-50 scale-105 shadow-inner' 
                                : 'border-slate-200 hover:border-slate-300 bg-white'
                            }`}
                          >
                            <span className={`w-6 h-6 rounded-full ${bgColors[col]} shadow-md`}></span>
                            <span className="text-[9px] font-bold uppercase text-slate-600 tracking-wider">{col}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-5 flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setInputSchoolName(settings.schoolName);
                        setInputLogoUrl(settings.logoUrl);
                        setSelectedThemeColor(settings.themeColor);
                      }}
                      className="py-3 px-5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-sm rounded-xl transition-all"
                    >
                      Reset Ulang
                    </button>
                    <button
                      type="submit"
                      className={`py-3 px-6 text-white font-bold text-sm rounded-xl transition-all shadow-md ${themeClasses.primary} ${themeClasses.hover}`}
                    >
                      Simpan Konfigurasi
                    </button>
                  </div>
                </form>
              </div>

              {/* Supabase Cloud Sync Card */}
              <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-sm max-w-2xl mx-auto mt-6">
                <div className="border-b border-slate-100 pb-5 mb-6">
                  <h5 className="font-black text-slate-800 text-base flex items-center gap-2">
                    <Cloud className="text-blue-500 animate-pulse" size={20} />
                    Integrasi Database Cloud (Supabase)
                  </h5>
                  <p className="text-xs font-semibold text-slate-400 mt-0.5">
                    Aktifkan penyimpanan cloud untuk menyimpan data siswa, jadwal ujian, pengawas, dan pengaturan secara online dan aman.
                  </p>
                </div>

                <form onSubmit={handleSaveSupabaseConfig} className="space-y-5">
                  <div className="flex items-center gap-3 p-4 bg-slate-50 border border-slate-100 rounded-2xl">
                    <input
                      type="checkbox"
                      id="supabaseEnabled"
                      checked={supabaseEnabled}
                      onChange={(e) => setSupabaseEnabled(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 border-slate-300 rounded cursor-pointer"
                    />
                    <div>
                      <label htmlFor="supabaseEnabled" className="block text-xs font-black text-slate-700 uppercase tracking-wider cursor-pointer">
                        Aktifkan Integrasi Supabase Cloud
                      </label>
                      <p className="text-[10px] font-bold text-slate-400">
                        Jika diaktifkan, data akan otomatis disinkronkan ke server Supabase Anda.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Supabase Project URL
                    </label>
                    <input
                      type="url"
                      value={supabaseUrl}
                      onChange={(e) => setSupabaseUrl(e.target.value)}
                      placeholder="Contoh: https://yourproject.supabase.co"
                      className="w-full py-3 px-4 border border-slate-200 bg-slate-50 focus:bg-white focus:border-slate-300 rounded-xl outline-none text-sm font-semibold text-slate-800 transition-all"
                      required={supabaseEnabled}
                    />
                    <span className="text-[10px] font-bold text-slate-400 mt-1 block">
                      Dapatkan dari Dashboard Supabase &gt; Project Settings &gt; API
                    </span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Supabase Anon API Key (Public/Anon)
                    </label>
                    <input
                      type="text"
                      value={supabaseAnonKey}
                      onChange={(e) => setSupabaseAnonKey(e.target.value)}
                      placeholder="Masukkan anon key Supabase Anda"
                      className="w-full py-3 px-4 border border-slate-200 bg-slate-50 focus:bg-white focus:border-slate-300 rounded-xl outline-none text-xs font-mono text-slate-800 transition-all"
                      required={supabaseEnabled}
                    />
                  </div>

                  {dbTestMessage && (
                    <div className={`p-4 rounded-2xl flex items-start gap-3 border text-xs font-bold ${
                      dbTestMessage.success === true 
                        ? 'bg-emerald-50 border-emerald-100 text-emerald-800' 
                        : dbTestMessage.success === false
                          ? 'bg-red-50 border-red-100 text-red-800'
                          : 'bg-blue-50 border-blue-100 text-blue-800'
                    }`}>
                      {dbTestMessage.success === true ? (
                        <CheckCircle2 className="shrink-0 text-emerald-500 mt-0.5" size={16} />
                      ) : dbTestMessage.success === false ? (
                        <AlertCircle className="shrink-0 text-red-500 mt-0.5" size={16} />
                      ) : (
                        <RefreshCw className="shrink-0 text-blue-500 animate-spin mt-0.5" size={16} />
                      )}
                      <div>{dbTestMessage.text}</div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="submit"
                      disabled={isTestingDb}
                      className="py-3 px-5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm rounded-xl transition-all flex items-center gap-2 disabled:opacity-50"
                    >
                      {isTestingDb ? (
                        <RefreshCw className="animate-spin" size={15} />
                      ) : (
                        <Server size={15} />
                      )}
                      Simpan &amp; Test Koneksi
                    </button>

                    {supabaseEnabled && supabaseUrl && supabaseAnonKey && (
                      <>
                        <button
                          type="button"
                          onClick={handleSyncToCloud}
                          disabled={isSyncingDb}
                          className="py-3 px-5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl transition-all flex items-center gap-2 shadow-sm disabled:opacity-50"
                        >
                          {isSyncingDb ? (
                            <RefreshCw className="animate-spin" size={15} />
                          ) : (
                            <Upload size={15} />
                          )}
                          Kirim Data Lokal ke Cloud
                        </button>

                        <button
                          type="button"
                          onClick={handlePullFromCloud}
                          disabled={isSyncingDb}
                          className="py-3 px-5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm rounded-xl transition-all flex items-center gap-2 shadow-sm disabled:opacity-50"
                        >
                          {isSyncingDb ? (
                            <RefreshCw className="animate-spin" size={15} />
                          ) : (
                            <Download size={15} />
                          )}
                          Unduh Data Cloud ke Lokal
                        </button>
                      </>
                    )}
                  </div>
                </form>

                <div className="mt-8 border-t border-slate-100 pt-6">
                  <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100">
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center gap-2 text-xs font-black text-slate-800 uppercase tracking-wide">
                        <Database className="text-slate-500" size={16} />
                        Script Schema SQL (Jalankan di Supabase SQL Editor)
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const sql = `-- Create students table\ncreate table if not exists students (\n  id text primary key,\n  nisn text not null,\n  nama text not null,\n  tingkat text not null,\n  kelas text not null,\n  status text not null,\n  updated_at timestamp with time zone default timezone('utc'::text, now()) not null\n);\n\n-- Create exams table\ncreate table if not exists exams (\n  id text primary key,\n  tingkat text not null,\n  mata text not null,\n  link text not null,\n  token text not null,\n  waktu integer not null,\n  mulai text not null,\n  selesai text not null,\n  updated_at timestamp with time zone default timezone('utc'::text, now()) not null\n);\n\n-- Create supervisors table\ncreate table if not exists supervisors (\n  id text primary key,\n  "user" text not null unique,\n  pass text not null,\n  nama text not null,\n  role text not null,\n  updated_at timestamp with time zone default timezone('utc'::text, now()) not null\n);\n\n-- Create settings table\ncreate table if not exists settings (\n  key text primary key,\n  value jsonb not null,\n  updated_at timestamp with time zone default timezone('utc'::text, now()) not null\n);`;
                          navigator.clipboard.writeText(sql);
                          setCopiedSql(true);
                          setTimeout(() => setCopiedSql(false), 2000);
                        }}
                        className="text-[10px] bg-white border border-slate-200 py-1.5 px-3 rounded-lg font-bold text-slate-600 hover:text-slate-800 flex items-center gap-1.5 shadow-xs transition-all"
                      >
                        {copiedSql ? (
                          <>
                            <Check className="text-emerald-500" size={12} />
                            Tersalin!
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            Salin SQL Schema
                          </>
                        )}
                      </button>
                    </div>
                    <pre className="text-[10px] font-mono text-slate-500 bg-slate-900 text-slate-300 p-4 rounded-xl overflow-x-auto max-h-48 leading-relaxed">
{`-- 1. Create students table
create table if not exists students (
  id text primary key,
  nisn text not null,
  nama text not null,
  tingkat text not null,
  kelas text not null,
  status text not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Create exams table
create table if not exists exams (
  id text primary key,
  tingkat text not null,
  mata text not null,
  link text not null,
  token text not null,
  waktu integer not null,
  mulai text not null,
  selesai text not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Create supervisors table
create table if not exists supervisors (
  id text primary key,
  "user" text not null unique,
  pass text not null,
  nama text not null,
  role text not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Create settings table
create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);`}
                    </pre>
                    <p className="text-[10px] font-bold text-slate-400 mt-2">
                      * Catatan: Pastikan Anda menonaktifkan Row Level Security (RLS) pada tabel-tabel di atas atau mengatur policy public read/write agar aplikasi dapat mengakses data secara langsung tanpa otentikasi admin kustom.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Exit Logout Footer - Hidden on Print */}
        <div className="mt-8 pt-8 border-t border-slate-200 flex justify-between items-center print:hidden">
          <p className="text-xs font-bold text-slate-400">
            CBT Operator Panel &mdash; SMKs Cordova
          </p>
          <button
            onClick={onLogout}
            className="text-xs font-bold text-red-500 hover:text-red-700 flex items-center gap-1.5 py-2 px-4 rounded-xl hover:bg-red-50 transition-all border border-transparent hover:border-red-100"
          >
            <LogOut size={14} />
            Keluar Sistem Admin
          </button>
        </div>
      </div>

      {/* --- MODALS --- */}
      {/* Peserta Modal */}
      {showPesertaModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl border border-slate-200 max-w-md w-full overflow-hidden shadow-2xl"
          >
            <div className="p-6 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
              <h5 className="font-black text-slate-800 text-base">
                {editingPeserta ? 'Edit Peserta Ujian' : 'Tambah Peserta Baru'}
              </h5>
              <button onClick={() => setShowPesertaModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-black">&times;</button>
            </div>

            <form onSubmit={handleSavePeserta}>
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">NISN</label>
                  <input
                    type="text"
                    value={pesertaForm.nisn}
                    onChange={(e) => setPesertaForm({ ...pesertaForm, nisn: e.target.value })}
                    className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-bold text-slate-800"
                    placeholder="Contoh: 00123456"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Nama Lengkap</label>
                  <input
                    type="text"
                    value={pesertaForm.nama}
                    onChange={(e) => setPesertaForm({ ...pesertaForm, nama: e.target.value })}
                    className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-bold text-slate-800"
                    placeholder="Contoh: Ahmad Rafiq"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Tingkat Kelas</label>
                    <input
                      type="text"
                      value={pesertaForm.tingkat}
                      onChange={(e) => setPesertaForm({ ...pesertaForm, tingkat: e.target.value })}
                      className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-bold text-slate-800"
                      placeholder="Contoh: XII"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Rombel / Kelas</label>
                    <input
                      type="text"
                      value={pesertaForm.kelas}
                      onChange={(e) => setPesertaForm({ ...pesertaForm, kelas: e.target.value })}
                      className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-bold text-slate-800"
                      placeholder="Contoh: XII RPL 1"
                      required
                    />
                  </div>
                </div>

                {editingPeserta && (
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Status Akses Ujian</label>
                    <select
                      value={pesertaForm.status}
                      onChange={(e) => setPesertaForm({ ...pesertaForm, status: e.target.value as StudentStatus })}
                      className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-bold text-slate-800 cursor-pointer"
                    >
                      <option value="Belum">Belum Ujian (Buka Akses)</option>
                      <option value="Mengerjakan">Sedang Mengerjakan</option>
                      <option value="Selesai">Sudah Selesai</option>
                      <option value="Dikunci (Pelanggaran)">Dikunci (Pelanggaran)</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowPesertaModal(false)}
                  className="py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`py-2.5 px-5 text-white font-bold text-xs rounded-xl ${themeClasses.primary} ${themeClasses.hover}`}
                >
                  Simpan Data
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Soal Modal */}
      {showSoalModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full overflow-hidden shadow-2xl"
          >
            <div className="p-6 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
              <h5 className="font-black text-slate-800 text-base">
                {editingSoal ? 'Edit Jadwal Soal Ujian' : 'Tambah & Jadwalkan Soal Baru'}
              </h5>
              <button onClick={() => setShowSoalModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-black">&times;</button>
            </div>

            <form onSubmit={handleSaveSoal}>
              <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-1">
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Tingkat</label>
                    <input
                      type="text"
                      value={soalForm.tingkat}
                      onChange={(e) => setSoalForm({ ...soalForm, tingkat: e.target.value })}
                      className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-bold text-slate-800"
                      placeholder="cth: XII"
                      required
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Mata Pelajaran</label>
                    <input
                      type="text"
                      value={soalForm.mata}
                      onChange={(e) => setSoalForm({ ...soalForm, mata: e.target.value })}
                      className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-bold text-slate-800"
                      placeholder="cth: Matematika Peminatan"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Link Formulir Ujian (Google Form / dst)</label>
                  <input
                    type="url"
                    value={soalForm.link}
                    onChange={(e) => setSoalForm({ ...soalForm, link: e.target.value })}
                    className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-semibold text-slate-800"
                    placeholder="https://docs.google.com/forms/d/..."
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Token Akses Ujian</label>
                    <input
                      type="text"
                      value={soalForm.token}
                      onChange={(e) => setSoalForm({ ...soalForm, token: e.target.value })}
                      className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-bold text-slate-800 uppercase tracking-widest"
                      placeholder="cth: RAHASIA123"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Durasi (Menit)</label>
                    <input
                      type="number"
                      value={soalForm.waktu}
                      onChange={(e) => setSoalForm({ ...soalForm, waktu: Number(e.target.value) })}
                      className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-bold text-slate-800"
                      placeholder="90"
                      required
                    />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4 mt-2">
                  <h6 className="text-xs font-black text-orange-600 uppercase tracking-wider mb-3">Pengaturan Jadwal Rentang Ujian</h6>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Mulai Ujian</label>
                      <input
                        type="datetime-local"
                        value={soalForm.mulai}
                        onChange={(e) => setSoalForm({ ...soalForm, mulai: e.target.value })}
                        className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-semibold text-slate-700 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">Selesai Ujian / Tutup</label>
                      <input
                        type="datetime-local"
                        value={soalForm.selesai}
                        onChange={(e) => setSoalForm({ ...soalForm, selesai: e.target.value })}
                        className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-semibold text-slate-700 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowSoalModal(false)}
                  className="py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`py-2.5 px-5 text-white font-bold text-xs rounded-xl ${themeClasses.primary} ${themeClasses.hover}`}
                >
                  Simpan Konfigurasi
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Supervisor Modal */}
      {showSupervisorModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl border border-slate-200 max-w-md w-full overflow-hidden shadow-2xl"
          >
            <div className="p-6 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
              <h5 className="font-black text-slate-800 text-base">
                {editingSupervisor ? 'Edit Akun Pengawas' : 'Tambah Akun Pengawas Baru'}
              </h5>
              <button onClick={() => setShowSupervisorModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-black">&times;</button>
            </div>

            <form onSubmit={handleSaveSupervisor}>
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Nama Lengkap</label>
                  <input
                    type="text"
                    value={supervisorForm.nama}
                    onChange={(e) => setSupervisorForm({ ...supervisorForm, nama: e.target.value })}
                    className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-bold text-slate-800"
                    placeholder="Contoh: Bapak Pengawas"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Username</label>
                    <input
                      type="text"
                      value={supervisorForm.user}
                      onChange={(e) => setSupervisorForm({ ...supervisorForm, user: e.target.value })}
                      className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-bold text-slate-800"
                      placeholder="pengawas2"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Password</label>
                    <input
                      type="text"
                      value={supervisorForm.pass}
                      onChange={(e) => setSupervisorForm({ ...supervisorForm, pass: e.target.value })}
                      className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-bold text-slate-800"
                      placeholder="guru456"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Hak Akses Peran</label>
                  <select
                    value={supervisorForm.role}
                    onChange={(e) => setSupervisorForm({ ...supervisorForm, role: e.target.value as 'Super Admin' | 'Pengawas' })}
                    className="w-full py-2.5 px-3.5 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl outline-none text-sm font-bold text-slate-800 cursor-pointer"
                  >
                    <option value="Pengawas">Pengawas (Hanya Memantau)</option>
                    <option value="Super Admin">Super Admin (Kontrol Penuh)</option>
                  </select>
                </div>
              </div>

              <div className="p-6 border-t border-slate-100 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowSupervisorModal(false)}
                  className="py-2.5 px-4 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold text-xs rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`py-2.5 px-5 text-white font-bold text-xs rounded-xl ${themeClasses.primary} ${themeClasses.hover}`}
                >
                  Simpan Akun
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
};
