import * as XLSX from 'xlsx';
import { Student } from '../types';

/**
 * Downloads a sample XLSX template for student import
 */
export function downloadXlsxTemplate(schoolName: string = "SMK") {
  // Create sample data matching required template
  const data = [
    {
      'NISN': '00123411',
      'Nama Lengkap': 'Andi Pratama',
      'Tingkat': 'XII',
      'Kelas': 'XII RPL 1'
    },
    {
      'NISN': '00123412',
      'Nama Lengkap': 'Siti Rahmawati',
      'Tingkat': 'XI',
      'Kelas': 'XI TKJ'
    },
    {
      'NISN': '00123413',
      'Nama Lengkap': 'Rian Hidayat',
      'Tingkat': 'X',
      'Kelas': 'X MM 2'
    }
  ];

  // Create worksheet
  const worksheet = XLSX.utils.json_to_sheet(data);
  
  // Set column widths
  worksheet['!cols'] = [
    { wch: 15 }, // NISN
    { wch: 30 }, // Nama Lengkap
    { wch: 10 }, // Tingkat
    { wch: 15 }  // Kelas
  ];

  // Create workbook and append worksheet
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Template Siswa');

  // Generate buffer and trigger download
  XLSX.writeFile(workbook, `Template_Import_Siswa_${schoolName.replace(/\s+/g, '_')}.xlsx`);
}

/**
 * Parses an uploaded XLSX file and returns list of Student candidates
 */
export function parseXlsxStudents(file: File): Promise<Omit<Student, 'id' | 'status'>[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        if (!data) {
          reject(new Error('Gagal membaca file'));
          return;
        }

        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        
        // Parse raw rows as array of objects
        const jsonRows: any[] = XLSX.utils.sheet_to_json(worksheet);

        if (jsonRows.length === 0) {
          reject(new Error('File Excel kosong atau tidak terbaca'));
          return;
        }

        const parsed: Omit<Student, 'id' | 'status'>[] = [];

        for (let i = 0; i < jsonRows.length; i++) {
          const row = jsonRows[i];
          
          // Match columns supporting both exact template and case-insensitive
          const rawNisn = row['NISN'] || row['nisn'] || row['Nisn'];
          const rawNama = row['Nama Lengkap'] || row['nama lengkap'] || row['Nama'] || row['nama'];
          const rawTingkat = row['Tingkat'] || row['tingkat'] || row['Kelas_Tingkat'];
          const rawKelas = row['Kelas'] || row['kelas'] || row['Rombel'];

          if (!rawNisn || !rawNama) {
            continue; // Skip invalid rows but keep going
          }

          parsed.push({
            nisn: String(rawNisn).trim(),
            nama: String(rawNama).trim(),
            tingkat: String(rawTingkat || 'XII').trim(),
            kelas: String(rawKelas || 'Umum').trim(),
          });
        }

        if (parsed.length === 0) {
          reject(new Error('Tidak ditemukan kolom "NISN" dan "Nama Lengkap" yang valid di baris data.'));
        } else {
          resolve(parsed);
        }
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = () => {
      reject(new Error('Error membaca file'));
    };

    reader.readAsBinaryString(file);
  });
}
