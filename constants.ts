// --- CẤU HÌNH LIÊN KẾT SERVER (BACKEND) ---
// Bạn dán link App Script (đuôi /exec) vào đây. 
// Khi nào muốn Test thì thay link Test vào, khi nào chạy thật thì thay link Thật vào.
export const GOOGLE_APPS_SCRIPT_URL = import.meta.env.VITE_GOOGLE_APPS_SCRIPT_URL || 'https://script.google.com/macros/s/AKfycbzM2E5Ef0P79-fRhBXqNKRg4Qv_RA8nAlpQHO1U0zZq0QaSBAUXzyoDrWFdkdM7UaC8DA/exec';

import backdropImg from './src/assets/images/digital_school_backdrop_1796523615991.jpg';
import bannerImg from './src/assets/images/digital_club_banner_1796523615493.jpg';

// ---------------------------------------------------------
// DỮ LIỆU KHỞI TẠO MẶC ĐỊNH
export const INITIAL_CLUBS = [
    { id: '1', name: 'Tin tức - Sự kiện', description: 'Cập nhật tin tức mới nhất', icon: 'Flag', coverImage: bannerImg },
    { id: '2', name: 'Nhiệm vụ', description: 'Giáo viên giao nhiệm vụ', icon: 'Rocket', coverImage: backdropImg },
    { id: '3', name: 'Góc truyền cảm hứng', description: 'Học sinh chia sẻ thông tin', icon: 'Heart', coverImage: bannerImg },
    { id: '4', name: 'Góc đồng đội', description: 'Sản phẩm nhóm', icon: 'Star', coverImage: backdropImg },
    { id: '5', name: 'Học liệu dùng chung', description: 'Học liệu dùng chung', icon: 'BookOpen', coverImage: bannerImg },
    { id: '6', name: 'Sản phẩm cá nhân', description: 'Sản phẩm cá nhân', icon: 'Palette', coverImage: backdropImg }
];

export const INITIAL_SUBCATEGORIES = [];
export const INITIAL_POSTS = [];
export const INITIAL_SUB_CATEGORIES = [];
