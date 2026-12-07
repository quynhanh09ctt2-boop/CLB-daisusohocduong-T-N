import React, { useState, useEffect } from 'react';
import Dashboard from './components/Dashboard';
import { User } from './types';
import { loginWithSchoolAccount, loginAsGuest, subscribeToAuth } from './services/storage';
import { LogIn, School, UserCircle2, Loader2, AlertTriangle } from 'lucide-react';
import backdropImg from './src/assets/images/digital_school_backdrop_1796523615991.jpg';

// --- PHẦN 1: ÁO GIÁP CHỐNG LỖI (ERROR BOUNDARY) ---
class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean, error: any}> {
  constructor(props: any) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error: any) { return { hasError: true, error }; }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-sky-50 text-slate-900 p-6 text-center">
          <AlertTriangle size={64} className="text-rose-500 mb-4" />
          <h1 className="text-2xl font-bold mb-2">Đã xảy ra lỗi hệ thống!</h1>
          <p className="mb-4 text-slate-600">Hãy chụp màn hình này gửi cho Admin hoặc thử Reset bên dưới:</p>
          <div className="bg-white p-4 rounded-xl border border-rose-200 text-left font-mono text-sm text-rose-700 w-full max-w-2xl overflow-auto mb-6 shadow-sm">
            {this.state.error?.toString()}
          </div>
          <button
            onClick={() => { localStorage.clear(); window.location.reload(); }}
            className="bg-sky-600 text-white px-6 py-3 rounded-xl hover:bg-sky-700 font-bold transition-all shadow-lg shadow-sky-500/25"
          >
            Xóa Cache & Tải lại trang (Fix Lỗi)
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- PHẦN 2: NỘI DUNG CHÍNH (APP CONTENT) ---
function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGuestLoading, setIsGuestLoading] = useState(false);
  const [bgError, setBgError] = useState(false);
  const [logoError, setLogoError] = useState(false);

  // State quan trọng: Chặn màn hình đăng nhập hiện ra khi đang kiểm tra bộ nhớ
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    // Lắng nghe trạng thái đăng nhập
    const unsubscribe = subscribeToAuth((u) => {
      setUser(u);
      // Khi đã lấy được kết quả (dù có user hay null), tắt màn hình chờ đi
      setIsCheckingAuth(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoginError('');
    setIsLoading(true);
    try {
      const loggedInUser = await loginWithSchoolAccount(email, name);
      setUser(loggedInUser);
    } catch (error: any) {
      setLoginError(error?.message || 'Đăng nhập thất bại. Vui lòng thử lại.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuestAccess = async () => {
    setLoginError('');
    setIsGuestLoading(true);
    try {
      const guestUser = await loginAsGuest();
      setUser(guestUser);
    } catch (error: any) {
      setLoginError("Lỗi truy cập khách: " + (error?.message || 'Không xác định'));
    } finally {
      setIsGuestLoading(false);
    }
  };

  // 1. Màn hình chờ (Loading) - Hiện ra khi mới vào web để tránh bị "chớp"
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-sky-50 flex items-center justify-center">
        <Loader2 className="animate-spin text-sky-600 w-10 h-10" />
      </div>
    );
  }

  // 2. Nếu đã đăng nhập -> Hiện Dashboard
  if (user) {
    return (
      <Dashboard
        user={user}
        onLogout={() => setUser(null)}
        onUserUpdate={(updatedUser) => setUser(updatedUser)}
      />
    );
  }

  // 3. Nếu chưa đăng nhập -> Hiện màn hình Login với nền công nghệ số tươi sáng
  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 sm:p-6 font-sans overflow-hidden bg-gradient-to-br from-sky-100 via-cyan-50 to-amber-50">
      {/* Ảnh nền công nghệ số tươi sáng */}
      {!bgError && (
        <img
          src={backdropImg}
          alt="Minh họa công nghệ số học đường tươi sáng"
          referrerPolicy="no-referrer"
          onError={() => setBgError(true)}
          className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
        />
      )}

      {/* Lớp phủ sáng nhẹ giữ độ tương phản cao cho thẻ đăng nhập */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-br from-sky-50/75 via-white/50 to-amber-50/70 backdrop-blur-[2px]"
      />

      <div className="relative z-10 bg-white/95 backdrop-blur-xl w-full max-w-md p-6 sm:p-8 rounded-3xl shadow-2xl shadow-sky-900/15 border border-sky-200/80 animate-fade-in">
        {/* Logo / Header */}
        <div className="text-center mb-6">
          {!logoError ? (
            <img
              src="/assets/aistudio/logo_dai_su_so_f07b8927.jpg"
              alt="Logo CLB Đại Sứ Số Học Đường - Trường Tiểu học Trần Đại Nghĩa"
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="w-24 h-24 rounded-full object-cover mx-auto mb-4 shadow-lg shadow-sky-500/20 border-2 border-sky-200 bg-white"
            />
          ) : (
            <div className="w-20 h-20 bg-gradient-to-br from-sky-500 to-cyan-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg shadow-sky-500/25">
              <School className="text-white w-10 h-10" />
            </div>
          )}
          <h1 className="font-display text-2xl sm:text-[26px] font-extrabold text-slate-900 leading-snug tracking-tight text-balance mb-1.5">
            CLB ĐẠI SỨ SỐ HỌC ĐƯỜNG
          </h1>
          <p className="text-sky-700 font-semibold text-sm">
            Trường Tiểu học Trần Đại Nghĩa
          </p>
        </div>

        {/* Form Đăng nhập Chính */}
        <form onSubmit={handleLogin} className="space-y-3.5">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Nhập Gmail</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-sky-50/60 border border-sky-200 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:bg-white focus:outline-none text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-all"
              placeholder="example@gmail.com"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">Họ và tên</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-sky-50/60 border border-sky-200 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:bg-white focus:outline-none text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-all"
              placeholder="Nhập họ và tên..."
            />
          </div>

          {loginError && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 text-xs text-rose-700 font-medium">
              {loginError}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading || isGuestLoading}
            className="w-full bg-sky-600 hover:bg-sky-700 text-white font-bold py-3.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-sky-600/25 disabled:opacity-70 disabled:cursor-not-allowed whitespace-nowrap"
          >
            {isLoading ? <Loader2 className="animate-spin" size={20} /> : <LogIn size={20} />}
            Đăng nhập thành viên
          </button>
        </form>

        {/* Dòng phân cách */}
        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200"></div></div>
          <div className="relative flex justify-center text-xs font-medium"><span className="px-3 bg-white text-slate-500">Hoặc</span></div>
        </div>

        {/* NÚT KHÁCH */}
        <button
          onClick={handleGuestAccess}
          disabled={isLoading || isGuestLoading}
          className="w-full bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold py-3.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 border border-amber-200 hover:border-amber-300 whitespace-nowrap"
        >
          {isGuestLoading ? <Loader2 className="animate-spin" size={20} /> : <UserCircle2 size={20} className="text-amber-600" />}
          Vào xem với tư cách Khách
        </button>

        <p className="text-center text-xs text-slate-500 mt-6">
          Chỉ tài khoản Gmail được Quản trị viên tạo trên trang tính mới có thể đăng nhập thành viên.
        </p>
      </div>
    </div>
  );
}

// --- PHẦN 3: BỌC ỨNG DỤNG TRONG ERROR BOUNDARY ---
export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
