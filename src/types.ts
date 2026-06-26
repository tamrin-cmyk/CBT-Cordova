export type StudentStatus = 'Belum' | 'Mengerjakan' | 'Selesai' | 'Dikunci (Pelanggaran)';

export interface Student {
  id: string;
  nisn: string;
  nama: string;
  tingkat: string;
  kelas: string;
  status: StudentStatus;
}

export interface Exam {
  id: string;
  tingkat: string;
  mata: string;
  link: string;
  token: string;
  waktu: number; // in minutes
  mulai: string; // ISO string or Empty
  selesai: string; // ISO string or Empty
}

export interface Supervisor {
  id: string;
  user: string;
  pass: string;
  nama: string;
  role: 'Super Admin' | 'Pengawas';
}

export type ThemeColor = 'emerald' | 'blue' | 'purple' | 'orange' | 'rose' | 'teal';

export interface AppSettings {
  schoolName: string;
  logoUrl: string;
  themeColor: ThemeColor;
}
