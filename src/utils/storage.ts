import { Student, Exam, Supervisor, AppSettings } from '../types';
import { 
  saveSupabaseSettings, 
  saveSupabaseStudents, 
  saveSupabaseExams, 
  saveSupabaseSupervisors,
  fetchSupabaseSettings,
  fetchSupabaseStudents,
  fetchSupabaseExams,
  fetchSupabaseSupervisors
} from './supabaseClient';

const STORAGE_KEYS = {
  STUDENTS: 'cbt_students',
  EXAMS: 'cbt_exams',
  SUPERVISORS: 'cbt_supervisors',
  SETTINGS: 'cbt_settings',
};

const DEFAULT_SETTINGS: AppSettings = {
  schoolName: 'SMKs Cordova Tebo',
  logoUrl: 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhD7mKvCj7XMXoZ3EGkFZ37RhLV42t8f6JOJRx8NZo5ehsSV0sM7eoErGMorImGx194-IuxEj6HHIVf-NsLeZaXdzumArgilOAr3AF6VpaQhCytLdDatqSz_mJ5W0MYvlih7ODJWklWHGkClRIsVr0fiwpbF4AEaxR2mEUWajlCrOCwv4WgLnNCRhhzqJg/w1200-h630-p-k-no-nu/logo%20smk%20kordova.png',
  themeColor: 'emerald',
};

const DEFAULT_SUPERVISORS: Supervisor[] = [
  { id: '1', user: 'smks', pass: 'Cordova', nama: 'Super Administrator', role: 'Super Admin' },
  { id: '2', user: 'pengawas1', pass: 'guru123', nama: 'Bapak Pengawas', role: 'Pengawas' },
];

const DEFAULT_STUDENTS: Student[] = [
  { id: 's1', nisn: '00123456', nama: 'Ahmad Rafiq', tingkat: 'XII', kelas: 'XII RPL 1', status: 'Belum' },
  { id: 's2', nisn: '00123457', nama: 'Siti Aminah', tingkat: 'XII', kelas: 'XII RPL 1', status: 'Mengerjakan' },
  { id: 's3', nisn: '00123458', nama: 'Budi Santoso', tingkat: 'XII', kelas: 'XII TKJ 2', status: 'Selesai' },
  { id: 's4', nisn: '00123459', nama: 'Diana Lestari', tingkat: 'XI', kelas: 'XI RPL', status: 'Dikunci (Pelanggaran)' },
  { id: 's5', nisn: '00123460', nama: 'Eko Prasetyo', tingkat: 'X', kelas: 'X Multimedia', status: 'Belum' },
];

const DEFAULT_EXAMS: Exam[] = [
  {
    id: 'e1',
    tingkat: 'XII',
    mata: 'Matematika Peminatan',
    link: 'https://docs.google.com/forms/d/e/1FAIpQLSfD_H6pGf36gE9p_1gL6F24lS8e5e79-880-9X666v_f3rP_w/viewform?embedded=true',
    token: 'MATEMATIKA12',
    waktu: 90,
    mulai: new Date(Date.now() - 3600000).toISOString(), // started 1 hour ago
    selesai: new Date(Date.now() + 7200000).toISOString(), // ends in 2 hours
  },
  {
    id: 'e2',
    tingkat: 'XII',
    mata: 'Bahasa Inggris',
    link: 'https://docs.google.com/forms/d/e/1FAIpQLSfh8vYQGq-G_uY3eL42T-z37_g_Pz_D6V-E38-f94F5tL_Bw/viewform?embedded=true',
    token: 'ENGLISH12',
    waktu: 60,
    mulai: new Date(Date.now() + 86400000).toISOString(), // starts tomorrow
    selesai: new Date(Date.now() + 90000000).toISOString(),
  },
];

export function getSettings(): AppSettings {
  const data = localStorage.getItem(STORAGE_KEYS.SETTINGS);
  if (!data) {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(DEFAULT_SETTINGS));
    return DEFAULT_SETTINGS;
  }
  return JSON.parse(data);
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  // Background Sync
  saveSupabaseSettings(settings).catch(console.error);
}

export function getSupervisors(): Supervisor[] {
  const data = localStorage.getItem(STORAGE_KEYS.SUPERVISORS);
  if (!data) {
    localStorage.setItem(STORAGE_KEYS.SUPERVISORS, JSON.stringify(DEFAULT_SUPERVISORS));
    return DEFAULT_SUPERVISORS;
  }
  return JSON.parse(data);
}

export function saveSupervisors(supervisors: Supervisor[]): void {
  localStorage.setItem(STORAGE_KEYS.SUPERVISORS, JSON.stringify(supervisors));
  // Background Sync
  saveSupabaseSupervisors(supervisors).catch(console.error);
}

export function getStudents(): Student[] {
  const data = localStorage.getItem(STORAGE_KEYS.STUDENTS);
  if (!data) {
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(DEFAULT_STUDENTS));
    return DEFAULT_STUDENTS;
  }
  return JSON.parse(data);
}

export function saveStudents(students: Student[]): void {
  localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
  // Background Sync
  saveSupabaseStudents(students).catch(console.error);
}

export function getExams(): Exam[] {
  const data = localStorage.getItem(STORAGE_KEYS.EXAMS);
  if (!data) {
    localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify(DEFAULT_EXAMS));
    return DEFAULT_EXAMS;
  }
  return JSON.parse(data);
}

export function saveExams(exams: Exam[]): void {
  localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify(exams));
  // Background Sync
  saveSupabaseExams(exams).catch(console.error);
}

// Pull all data from Supabase cloud into local storage
export async function pullSupabaseToLocal(): Promise<{ success: boolean; message: string }> {
  try {
    const [settings, students, exams, supervisors] = await Promise.all([
      fetchSupabaseSettings(),
      fetchSupabaseStudents(),
      fetchSupabaseExams(),
      fetchSupabaseSupervisors(),
    ]);

    let loadedCount = 0;

    if (settings) {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
      loadedCount++;
    }
    if (students) {
      localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(students));
      loadedCount++;
    }
    if (exams) {
      localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify(exams));
      loadedCount++;
    }
    if (supervisors) {
      localStorage.setItem(STORAGE_KEYS.SUPERVISORS, JSON.stringify(supervisors));
      loadedCount++;
    }

    if (loadedCount > 0) {
      return { success: true, message: 'Berhasil mengunduh dan menerapkan seluruh data dari Supabase Cloud!' };
    } else {
      return { success: false, message: 'Tidak ada data yang ditemukan di database Supabase. Anda dapat mengunggah data lokal Anda terlebih dahulu.' };
    }
  } catch (e: any) {
    console.error('Gagal menarik data dari Supabase:', e);
    return { success: false, message: `Gagal menarik data: ${e?.message || 'Error tidak diketahui'}` };
  }
}

