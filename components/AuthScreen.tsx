import React, { useState } from 'react';
import { loginWithSchoolAccount, saveScriptUrl, getScriptUrl } from '../services/storage';
import { User } from '../types';
import { School, LogIn, User as UserIcon, Mail, Shield, GraduationCap, Settings, X, Save } from 'lucide-react';
import backdropImg from '../src/assets/images/digital_school_backdrop_1796523615991.jpg';

interface AuthScreenProps {
    onLogin: (user: User) => void;
}

const AuthScreen: React.FC<AuthScreenProps> = ({ onLogin }) => {
    const [isLoading, setIsLoading] = useState(false);
    const [email, setEmail] = useState('');
    const [name, setName] = useState('');
    const [error, setError] = useState('');
    const [bgError, setBgError] = useState(false);
    const [logoError, setLogoError] = useState(false);

    // Settings Modal State
    const [showSettings, setShowSettings] = useState(false);
    const [scriptUrl, setScriptUrl] = useState('');

    const handleSubmit = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        setIsLoading(true);
        setError('');

        if (!email.trim() || !name.trim()) {
            setError('Vui lòng nhập đầy đủ thông tin.');
            setIsLoading(false);
            return;
        }

        try {
            const user = await loginWithSchoolAccount(email, name);
            onLogin(user);
        } catch (err: any) {
            setError('Đăng nhập thất bại: ' + err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSaveSettings = () => {
        saveScriptUrl(scriptUrl);
        setShowSettings(false);
        setError('');
    };

    const quickFill = (role: 'ADMIN' | 'TEACHER') => {
        if (role === 'ADMIN') {
            setName('Ban Quản Trị');
            setEmail('admin@tdn.edu.vn');
        } else {
            setName('Cô Nguyễn Thị Lan');
            setEmail('gv.lan@tdn.edu.vn');
        }
        setError('');
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-sky-100 via-cyan-50 to-amber-50 flex items-center justify-center p-4 relative overflow-hidden">
            {!bgError && (
                <img
                    src={backdropImg}
                    alt="Minh họa công nghệ số học đường tươi sáng"
                    referrerPolicy="no-referrer"
                    onError={() => setBgError(true)}
                    className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none"
                />
            )}
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-sky-50/75 via-white/50 to-amber-50/70 backdrop-blur-[2px]" />

            {/* Settings Button (Top Right) */}
            <button
                onClick={() => { setScriptUrl(getScriptUrl()); setShowSettings(true); }}
                className="absolute top-4 right-4 p-2.5 bg-white/90 hover:bg-white rounded-full text-slate-600 hover:text-sky-600 shadow-sm border border-sky-200 transition-colors z-20"
                title="Cấu hình Kết nối Database"
            >
                <Settings size={20} />
            </button>

            <div className="bg-white/95 backdrop-blur-xl border border-sky-200/80 p-8 rounded-3xl w-full max-w-md shadow-2xl shadow-sky-900/15 relative z-10 animate-fade-in">
                <div className="text-center mb-7">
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
                            <School size={32} className="text-white" />
                        </div>
                    )}
                    <h1 className="font-display text-2xl font-extrabold text-slate-900 leading-snug text-balance mb-1">
                        CLB ĐẠI SỨ SỐ HỌC ĐƯỜNG
                    </h1>
                    <p className="text-sky-700 font-semibold text-sm">Trường Tiểu học Trần Đại Nghĩa</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-700 ml-1">Họ và tên</label>
                        <div className="relative">
                            <UserIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={name}
                                onChange={e => setName(e.target.value)}
                                placeholder="Nhập họ tên..."
                                className="w-full bg-sky-50/60 border border-sky-200 rounded-xl pl-10 pr-4 py-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white placeholder:text-slate-400"
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-700 ml-1">Nhập Gmail</label>
                        <div className="relative">
                            <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="email"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                placeholder="vidu: example@gmail.com"
                                className="w-full bg-sky-50/60 border border-sky-200 rounded-xl pl-10 pr-4 py-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white placeholder:text-slate-400"
                            />
                        </div>
                    </div>

                    {error && (
                        <div className="bg-rose-50 border border-rose-200 rounded-lg p-3">
                            <p className="text-rose-600 text-xs text-center font-medium">
                                {error}
                            </p>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-sky-600/25 flex items-center justify-center gap-2 mt-4"
                    >
                        {isLoading ? (
                            <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                            <>
                                <LogIn size={18} />
                                Đăng nhập
                            </>
                        )}
                    </button>
                </form>

                {/* Quick Login for Demo/Testing */}
                <div className="mt-6">
                    <div className="relative flex py-2 items-center">
                        <div className="flex-grow border-t border-slate-200"></div>
                        <span className="flex-shrink-0 mx-4 text-slate-400 text-xs font-medium">Demo nhanh</span>
                        <div className="flex-grow border-t border-slate-200"></div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 mt-2">
                        <button
                            type="button"
                            onClick={() => quickFill('ADMIN')}
                            className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl p-2.5 flex flex-col items-center gap-1 transition-colors group"
                        >
                            <Shield size={20} className="text-emerald-600 group-hover:scale-110 transition-transform" />
                            <span className="text-xs font-medium text-emerald-900">Quản trị viên</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => quickFill('TEACHER')}
                            className="bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl p-2.5 flex flex-col items-center gap-1 transition-colors group"
                        >
                            <GraduationCap size={20} className="text-sky-600 group-hover:scale-110 transition-transform" />
                            <span className="text-xs font-medium text-sky-900">Giáo viên</span>
                        </button>
                    </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-100 text-center">
                    <p className="text-xs text-slate-500">
                        {getScriptUrl()
                            ? <span className="text-emerald-600 font-medium">Đã kết nối Database</span>
                            : "Chế độ Local (Dữ liệu không đồng bộ)"}
                    </p>
                </div>
            </div>

            {/* --- SETTINGS MODAL --- */}
            {showSettings && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
                     <div className="bg-white w-full max-w-lg rounded-2xl border border-sky-100 shadow-2xl p-6 text-slate-900">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold flex items-center gap-2">
                                <Settings size={22} className="text-sky-600"/>
                                Kết nối Database
                            </h3>
                            <button onClick={() => setShowSettings(false)} className="hover:bg-slate-100 p-2 rounded-full text-slate-500"><X size={20}/></button>
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-2">
                                <label className="block text-sm font-medium text-slate-700">URL Google Apps Script</label>
                                <input
                                    value={scriptUrl}
                                    onChange={e => setScriptUrl(e.target.value)}
                                    placeholder="https://script.google.com/macros/s/..."
                                    className="w-full bg-sky-50/50 border border-sky-200 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-sky-500"
                                />
                                <div className="text-xs text-slate-600 bg-sky-50 p-3 rounded-lg leading-relaxed">
                                    Để đăng nhập bằng danh sách Google Sheet và lưu trữ dữ liệu chung cho toàn trường, hãy dán link Web App vào đây.
                                </div>
                            </div>

                            <button
                                onClick={handleSaveSettings}
                                className="w-full bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2"
                            >
                                <Save size={18} /> Lưu cấu hình
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AuthScreen;