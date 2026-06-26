import React, { useState } from 'react';
import { ThemeProvider, useAppTheme } from './components/ThemeContext';
import { LoginView } from './components/LoginView';
import { StudentView } from './components/StudentView';
import { AdminView } from './components/AdminView';
import { Student, Exam, Supervisor } from './types';

// Inner App component that has access to useAppTheme context
const CBTAppContent: React.FC = () => {
  const { settings } = useAppTheme();
  
  // App state
  const [session, setSession] = useState<{
    type: 'student' | 'admin';
    studentData?: Student;
    examData?: Exam;
    supervisorData?: Supervisor;
  } | null>(null);

  const handleStudentLogin = (student: Student, exam: Exam) => {
    setSession({
      type: 'student',
      studentData: student,
      examData: exam
    });
  };

  const handleAdminLogin = (supervisor: Supervisor) => {
    setSession({
      type: 'admin',
      supervisorData: supervisor
    });
  };

  const handleLogout = () => {
    setSession(null);
  };

  return (
    <div className="min-h-screen relative overflow-x-hidden">
      {/* Floating Animated Logo Pattern Background */}
      <div className="fixed inset-0 pointer-events-none -z-10 bg-slate-50/70 overflow-hidden print:hidden">
        <div 
          className="absolute -top-1/2 -left-1/2 w-[200%] h-[200%] opacity-[0.025] animate-bg-slide"
          style={{
            backgroundImage: `url('${settings.logoUrl}')`,
            backgroundSize: '160px 160px',
            backgroundRepeat: 'repeat'
          }}
        />
      </div>

      {/* Main routing depending on session */}
      {!session ? (
        <LoginView 
          onStudentLogin={handleStudentLogin} 
          onAdminLogin={handleAdminLogin} 
        />
      ) : session.type === 'student' && session.studentData && session.examData ? (
        <StudentView 
          student={session.studentData} 
          exam={session.examData} 
          onLogout={handleLogout} 
        />
      ) : session.type === 'admin' && session.supervisorData ? (
        <AdminView 
          supervisor={session.supervisorData} 
          onLogout={handleLogout} 
        />
      ) : (
        <div className="flex h-screen items-center justify-center font-bold text-slate-500">
          Sesi Bermasalah. Silakan Muat Ulang.
        </div>
      )}

      {/* Copyright footer for login screen */}
      {!session && (
        <div className="text-center py-6 text-[11px] font-black tracking-wide text-slate-400 select-none pointer-events-none relative z-20">
          &copy; 2026 Hak Cipta Pengembang Tamrin, S.Pd
        </div>
      )}
    </div>
  );
};

// Root App that wraps with ThemeProvider
export default function App() {
  return (
    <ThemeProvider>
      <CBTAppContent />
    </ThemeProvider>
  );
}
