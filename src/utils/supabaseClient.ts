import { createClient } from '@supabase/supabase-js';
import { Student, Exam, Supervisor, AppSettings } from '../types';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  isEnabled: boolean;
}

const CONFIG_KEY = 'cbt_supabase_config';

// Load initial config from localStorage or env
export function getSupabaseConfig(): SupabaseConfig {
  const stored = localStorage.getItem(CONFIG_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch (e) {
      // Ignore
    }
  }

  // Fallback to VITE_ env variables if present
  const envUrl = (import.meta as any).env?.VITE_SUPABASE_URL || '';
  const envKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';
  
  return {
    url: envUrl,
    anonKey: envKey,
    isEnabled: !!(envUrl && envKey),
  };
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

// Get initialized Supabase client if configured
export function getSupabaseClient() {
  const config = getSupabaseConfig();
  if (!config.isEnabled || !config.url || !config.anonKey) {
    return null;
  }
  try {
    return createClient(config.url, config.anonKey);
  } catch (e) {
    console.error('Failed to initialize Supabase client:', e);
    return null;
  }
}

// Check database connection and verify table structures
export async function testSupabaseConnection(): Promise<{ success: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, message: 'Supabase URL atau API Key belum dikonfigurasi.' };
  }

  try {
    // Try to query a simple table or settings
    const { error } = await client.from('settings').select('*').limit(1);
    if (error) {
      if (error.code === '42P01') {
        return { 
          success: true, 
          message: 'Koneksi ke Supabase berhasil! Namun, tabel database belum dibuat. Silakan jalankan script SQL Schema di Supabase SQL Editor.' 
        };
      }
      return { success: false, message: `Error Koneksi: ${error.message} (Code: ${error.code})` };
    }
    return { success: true, message: 'Koneksi ke database Supabase berhasil dan semua tabel siap digunakan!' };
  } catch (e: any) {
    return { success: false, message: e?.message || 'Gagal terhubung ke Supabase. Cek koneksi internet Anda.' };
  }
}

// --- DATABASE OPERATIONS ---

// 1. Settings
export async function fetchSupabaseSettings(): Promise<AppSettings | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.from('settings').select('value').eq('key', 'general_settings').single();
    if (error) {
      console.warn('Gagal memuat pengaturan dari Supabase:', error.message);
      return null;
    }
    return data?.value as AppSettings;
  } catch (e) {
    return null;
  }
}

export async function saveSupabaseSettings(settings: AppSettings): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { error } = await client.from('settings').upsert({
      key: 'general_settings',
      value: settings,
      updated_at: new Date().toISOString()
    });
    if (error) throw error;
    return true;
  } catch (e) {
    console.error('Gagal menyimpan pengaturan ke Supabase:', e);
    return false;
  }
}

// 2. Students
export async function fetchSupabaseStudents(): Promise<Student[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.from('students').select('*').order('nama', { ascending: true });
    if (error) {
      console.warn('Gagal memuat siswa dari Supabase:', error.message);
      return null;
    }
    return data as Student[];
  } catch (e) {
    return null;
  }
}

export async function saveSupabaseStudents(students: Student[]): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    // Delete all and insert new, or upsert. Since id is present, we can upsert.
    // For a robust implementation, we will upsert.
    if (students.length === 0) {
      // If empty, delete all rows
      const { error } = await client.from('students').delete().neq('id', 'placeholder_never_match');
      if (error) throw error;
      return true;
    }

    const { error } = await client.from('students').upsert(
      students.map(s => ({
        id: s.id,
        nisn: s.nisn,
        nama: s.nama,
        tingkat: s.tingkat,
        kelas: s.kelas,
        status: s.status,
        updated_at: new Date().toISOString()
      }))
    );
    if (error) throw error;
    return true;
  } catch (e) {
    console.error('Gagal menyimpan siswa ke Supabase:', e);
    return false;
  }
}

export async function updateSupabaseStudentStatus(studentId: string, status: any): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { error } = await client.from('students').update({ status }).eq('id', studentId);
    if (error) throw error;
    return true;
  } catch (e) {
    console.error('Gagal mengupdate status siswa di Supabase:', e);
    return false;
  }
}

// 3. Exams
export async function fetchSupabaseExams(): Promise<Exam[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.from('exams').select('*');
    if (error) {
      console.warn('Gagal memuat ujian dari Supabase:', error.message);
      return null;
    }
    return data as Exam[];
  } catch (e) {
    return null;
  }
}

export async function saveSupabaseExams(exams: Exam[]): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    if (exams.length === 0) {
      const { error } = await client.from('exams').delete().neq('id', 'placeholder_never_match');
      if (error) throw error;
      return true;
    }

    const { error } = await client.from('exams').upsert(
      exams.map(e => ({
        id: e.id,
        tingkat: e.tingkat,
        mata: e.mata,
        link: e.link,
        token: e.token,
        waktu: e.waktu,
        mulai: e.mulai,
        selesai: e.selesai,
        updated_at: new Date().toISOString()
      }))
    );
    if (error) throw error;
    return true;
  } catch (e) {
    console.error('Gagal menyimpan ujian ke Supabase:', e);
    return false;
  }
}

// 4. Supervisors
export async function fetchSupabaseSupervisors(): Promise<Supervisor[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.from('supervisors').select('*');
    if (error) {
      console.warn('Gagal memuat pengawas dari Supabase:', error.message);
      return null;
    }
    return data as Supervisor[];
  } catch (e) {
    return null;
  }
}

export async function saveSupabaseSupervisors(supervisors: Supervisor[]): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    if (supervisors.length === 0) {
      const { error } = await client.from('supervisors').delete().neq('id', 'placeholder_never_match');
      if (error) throw error;
      return true;
    }

    const { error } = await client.from('supervisors').upsert(
      supervisors.map(s => ({
        id: s.id,
        user: s.user,
        pass: s.pass,
        nama: s.nama,
        role: s.role,
        updated_at: new Date().toISOString()
      }))
    );
    if (error) throw error;
    return true;
  } catch (e) {
    console.error('Gagal menyimpan pengawas ke Supabase:', e);
    return false;
  }
}

// --- FULL SYNC WRAPPER FUNCTIONS ---

export async function syncLocalToSupabase(
  localStudents: Student[],
  localExams: Exam[],
  localSupervisors: Supervisor[],
  localSettings: AppSettings
): Promise<{ success: boolean; message: string }> {
  const isSettingsSaved = await saveSupabaseSettings(localSettings);
  const isStudentsSaved = await saveSupabaseStudents(localStudents);
  const isExamsSaved = await saveSupabaseExams(localExams);
  const isSupervisorsSaved = await saveSupabaseSupervisors(localSupervisors);

  if (isSettingsSaved && isStudentsSaved && isExamsSaved && isSupervisorsSaved) {
    return { success: true, message: 'Berhasil mengunggah dan menyinkronkan seluruh data lokal ke database Supabase Cloud!' };
  } else {
    return { success: false, message: 'Beberapa tabel gagal disinkronkan. Pastikan tabel di Supabase sudah dibuat.' };
  }
}
