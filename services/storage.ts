import { Club, Post, User, SubCategory, MediaItem, Comment } from '../types';
import { INITIAL_CLUBS, INITIAL_POSTS, INITIAL_SUB_CATEGORIES, GOOGLE_APPS_SCRIPT_URL } from '../constants';

const STORAGE_KEYS = {
    USER: 'tvd_user',
    USER_PROFILES: 'tvd_user_profiles',
    POSTS: 'tvd_posts',
    COMMENTS: 'tvd_comments',
    CLUBS: 'tvd_clubs',
    SUB_CATEGORIES: 'tvd_sub_categories',
    SCRIPT_URL: 'tvd_script_url'
};

// --- 1. HÀM AN TOÀN ---
const getLocalData = <T>(key: string, initialData: T): T => {
    try {
        const data = localStorage.getItem(key);
        if (!data || data === "undefined" || data === "null") return initialData;
        return JSON.parse(data);
    } catch (e) {
        localStorage.removeItem(key);
        return initialData;
    }
};

const setLocalData = (key: string, data: any) => {
    try {
        localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
        if (key === STORAGE_KEYS.USER || key === STORAGE_KEYS.USER_PROFILES) {
            try {
                localStorage.removeItem(STORAGE_KEYS.POSTS);
                localStorage.setItem(key, JSON.stringify(data));
                return;
            } catch (retryErr) {
                console.error("Storage full even after cache clear:", retryErr);
            }
        }
        console.error("Full Disk?", e);
    }
};

export const getScriptUrl = (): string => GOOGLE_APPS_SCRIPT_URL;
export const saveScriptUrl = (url: string) => localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, url?.trim() || '');

// --- 2. API CALL ---
const callScriptApi = async (action: string, payload: any = {}) => {
    const scriptUrl = getScriptUrl();
    if (!scriptUrl) return null;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); 

    try {
        const response = await fetch(scriptUrl, {
            method: 'POST',
            redirect: "follow", 
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action, ...payload }),
            signal: controller.signal
        });
        clearTimeout(timeoutId);
        if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
        
        const text = await response.text();
        if (text.trim().startsWith("<")) throw new Error("Server Error: Trả về HTML lỗi.");
        
        let data;
        try { data = JSON.parse(text); } catch (e) { throw new Error("Server Error: JSON không hợp lệ."); }
        
        if (data.status === 'error') throw new Error(data.error);
        return data;
    } catch (e: any) {
        clearTimeout(timeoutId);
        console.error(`API Fail (${action}):`, e);
        throw e;
    }
};

// --- 3. BỘ LỌC DỮ LIỆU (ĐÃ CẬP NHẬT TYPE 'EMBED') ---
const normalizePost = (p: any): Post => {
    if (!p || typeof p !== 'object') {
        return { id: `err_${Math.random()}`, clubId: '1', title: 'Lỗi dữ liệu', content: '', userId: '', authorName: 'System', authorAvatar: '', createdAt: Date.now(), likes: 0, likedBy: [], commentCount: 0, type: 'IMAGE', mediaItems: [], mediaUrl: '' };
    }

    let mediaItems: MediaItem[] = [];
    if (Array.isArray(p.mediaItems)) {
        mediaItems = p.mediaItems.filter((i: any) => i && i.url);
    } else if (p.mediaUrl) {
        const fallbackType = p.type === 'VIDEO' ? 'VIDEO' : (p.type === 'EMBED' ? 'EMBED' : (p.type === 'DOCUMENT' ? 'DOCUMENT' : 'IMAGE'));
        mediaItems = [{ url: p.mediaUrl, type: fallbackType }];
    }

    const authorName = p.authorName || 'Người dùng ẩn danh';
    const rawPost: Post = {
        id: p.id ? String(p.id) : `unknown_${Date.now()}`,
        clubId: p.clubId ? String(p.clubId) : '1',
        subCategoryId: p.subCategoryId ? String(p.subCategoryId) : undefined,
        userId: p.userId ? String(p.userId) : 'unknown',
        authorName,
        authorAvatar: p.authorAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(authorName)}&background=0284c7&color=fff`,
        
        // CẬP NHẬT: Thêm 'EMBED' vào danh sách cho phép
        type: (['IMAGE', 'VIDEO', 'DOCUMENT', 'MIXED', 'EMBED'].includes(p.type)) ? p.type : 'IMAGE',
        
        title: p.title || '(Không có tiêu đề)',
        content: p.content || '',
        mediaUrl: p.mediaUrl || (mediaItems.length > 0 ? mediaItems[0].url : ''),
        mediaItems: mediaItems,
        likes: typeof p.likes === 'number' ? p.likes : 0,
        likedBy: Array.isArray(p.likedBy) ? p.likedBy : [],
        commentCount: typeof p.commentCount === 'number' ? p.commentCount : 0,
        createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now()
    };
    return applySavedAuthorProfile(rawPost);
};

const applySavedAuthorProfile = (post: Post): Post => {
    const savedUser = getLocalData<User | null>(STORAGE_KEYS.USER, null);
    if (savedUser && post.userId && post.userId === savedUser.id) {
        return {
            ...post,
            authorName: savedUser.name || post.authorName,
            authorAvatar: savedUser.avatar || post.authorAvatar,
        };
    }
    const profileMap = getLocalData<StoredProfileMap>(STORAGE_KEYS.USER_PROFILES, {});
    for (const [email, profile] of Object.entries(profileMap)) {
        const derivedId = email.toLowerCase().trim().replace(/[^a-zA-Z0-9]/g, '');
        if (derivedId && derivedId === post.userId) {
            return {
                ...post,
                authorName: profile.name || post.authorName,
                authorAvatar: profile.avatar || post.authorAvatar,
            };
        }
    }
    return post;
};

const normalizeClub = (c: any): Club => {
    if (!c || typeof c !== 'object') return INITIAL_CLUBS[0];
    return { id: c.id ? String(c.id) : `club_${Math.random()}`, name: c.name || 'Mục chưa đặt tên', description: c.description || '', icon: c.icon || 'Star', coverImage: c.coverImage || '' };
};

const normalizeSubCategory = (s: any): SubCategory => {
    if (!s || typeof s !== 'object') return { id: 'temp', clubId: '1', name: 'Mục con' };
    return { id: s.id ? String(s.id) : `sub_${Math.random()}`, clubId: s.clubId ? String(s.clubId) : '1', name: s.name || 'Mục con' };
};

// --- UPLOAD ---
const fileToBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => { 
    const reader = new FileReader(); reader.readAsDataURL(file); reader.onload = () => resolve(reader.result as string); reader.onerror = error => reject(error); 
});

const compressAvatarToDataUrl = (file: File, maxSize = 256): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            let { width, height } = img;
            if (width > height) {
                if (width > maxSize) {
                    height = Math.round((height * maxSize) / width);
                    width = maxSize;
                }
            } else {
                if (height > maxSize) {
                    width = Math.round((width * maxSize) / height);
                    height = maxSize;
                }
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                resolve(reader.result as string);
                return;
            }
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = () => reject(new Error('Không thể đọc định dạng ảnh này.'));
        img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Lỗi đọc file ảnh.'));
    reader.readAsDataURL(file);
});

export const uploadFileToStorage = async (file: File): Promise<string> => {
    if (file.size > 25 * 1024 * 1024) throw new Error("File quá lớn (>25MB).");
    try {
        const base64 = await fileToBase64(file);
        const result = await callScriptApi('UPLOAD', { filename: file.name, mimeType: file.type, base64: base64.split(',')[1] });
        if (!result || !result.url) throw new Error("Lỗi upload.");
        return result.url;
    } catch (error: any) { throw new Error(`Lỗi tải file: ${error.message}`); }
};

type StoredProfileMap = Record<string, Partial<User>>;

const getSavedProfileForEmail = (email: string): Partial<User> => {
    const map = getLocalData<StoredProfileMap>(STORAGE_KEYS.USER_PROFILES, {});
    return map[email.toLowerCase().trim()] || {};
};

const saveProfileForEmail = (email: string, profile: Partial<User>) => {
    const normalized = email.toLowerCase().trim();
    const map = getLocalData<StoredProfileMap>(STORAGE_KEYS.USER_PROFILES, {});
    map[normalized] = { ...(map[normalized] || {}), ...profile };
    setLocalData(STORAGE_KEYS.USER_PROFILES, map);
};

// --- AUTH ---
const BLOCKED_ROLES = new Set(['LOCKED', 'DISABLED', 'BLOCKED', 'BANNED', 'KHOA', 'KHÓA', 'INACTIVE', 'NONE', 'FALSE', '0']);

const parseAllowedRole = (role: unknown): 'ADMIN' | 'TEACHER' | 'MEMBER' | null => {
    const normalized = String(role || '').trim().toUpperCase();
    if (BLOCKED_ROLES.has(normalized)) return null;
    if (normalized === 'ADMIN' || normalized === 'QUẢN TRỊ' || normalized === 'QUẢN TRỊ VIÊN' || normalized === 'QUAN TRI' || normalized === 'SUPER ADMIN') {
        return 'ADMIN';
    }
    if (normalized === 'TEACHER' || normalized === 'GV' || normalized === 'GIÁO VIÊN' || normalized === 'GIAO VIEN') {
        return 'TEACHER';
    }
    return 'MEMBER';
};

const verifyAccountWithSheet = async (
    email: string,
    optionalName?: string,
    extraProfile?: { className?: string; birthDate?: string }
): Promise<User> => {
    const normalizedEmail = email.toLowerCase().replace(/[\s\u00A0]+/g, '');
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw new Error('Vui lòng nhập địa chỉ Gmail hợp lệ.');
    }

    const result = await callScriptApi('LOGIN', { email: normalizedEmail });
    if (!result || !result.user || !result.user.email) {
        throw new Error(`Email '${normalizedEmail}' chưa được Quản trị viên cấp quyền trên trang tính.`);
    }

    const verifiedRole = parseAllowedRole(result.user.role);
    if (!verifiedRole) {
        throw new Error(`Tài khoản '${normalizedEmail}' hiện đang bị khóa hoặc chưa được kích hoạt trên trang tính.`);
    }

    const savedProfile = getSavedProfileForEmail(normalizedEmail);
    const cleanedClass = extraProfile?.className?.trim();
    const cleanedBirthDate = extraProfile?.birthDate?.trim();
    const sheetName = result.user.name != null ? String(result.user.name).trim() : '';
    const resolvedName = sheetName || savedProfile.name || optionalName?.trim() || normalizedEmail.split('@')[0];
    const sheetAvatar = result.user.avatar != null ? String(result.user.avatar).trim() : '';
    const resolvedAvatar = sheetAvatar || savedProfile.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(resolvedName)}&background=0284c7&color=fff`;
    const sheetEmail = String(result.user.email).toLowerCase().replace(/[\s\u00A0]+/g, '');
    const sheetClass = result.user.className != null ? String(result.user.className).trim() : '';
    const sheetBirthDate = result.user.birthDate != null ? String(result.user.birthDate).trim() : '';

    const user: User = {
        id: sheetEmail.replace(/[^a-zA-Z0-9]/g, ''),
        email: sheetEmail,
        name: resolvedName,
        avatar: resolvedAvatar,
        role: verifiedRole,
        className: cleanedClass || sheetClass || savedProfile.className || '',
        birthDate: cleanedBirthDate || sheetBirthDate || savedProfile.birthDate || '',
    };

    saveProfileForEmail(user.email, {
        name: user.name,
        avatar: user.avatar,
        className: user.className,
        birthDate: user.birthDate,
    });
    setLocalData(STORAGE_KEYS.USER, user);
    return user;
};

export const loginWithSchoolAccount = async (
    email: string,
    name: string,
    extraProfile?: { className?: string; birthDate?: string }
): Promise<User> => {
    try {
        return await verifyAccountWithSheet(email, name, extraProfile);
    } catch (e: any) {
        if (e?.name === 'AbortError') {
            throw new Error('Kết nối kiểm tra tài khoản quá thời gian. Vui lòng thử lại.');
        }
        throw new Error(e?.message || 'Không thể xác thực tài khoản trên trang tính.');
    }
};

export const loginAsGuest = async (): Promise<User> => {
    const guestId = 'guest_' + Math.floor(Math.random() * 1000000);
    const user: User = { id: guestId, email: 'guest@anonymous', name: 'Khách tham quan', avatar: `https://ui-avatars.com/api/?name=Guest&background=0ea5e9&color=fff`, role: 'GUEST' };
    setLocalData(STORAGE_KEYS.USER, user);
    return user;
};

export const logoutUser = async () => { localStorage.removeItem(STORAGE_KEYS.USER); window.location.reload(); };

export const updateUserProfile = async (
    updates: {
        name?: string;
        className?: string;
        birthDate?: string;
        avatarFile?: File;
        avatarUrl?: string;
    },
    fallbackUser?: User
): Promise<User> => {
    const savedUser = getLocalData<User | null>(STORAGE_KEYS.USER, null) || fallbackUser || null;
    if (!savedUser) throw new Error("Chưa đăng nhập.");
    if (savedUser.role === 'GUEST') throw new Error("Tài khoản Khách không thể cập nhật hồ sơ cá nhân.");

    let nextAvatar = updates.avatarUrl !== undefined ? updates.avatarUrl : savedUser.avatar;

    if (updates.avatarFile) {
        if (updates.avatarFile.type && !updates.avatarFile.type.startsWith('image/')) {
            throw new Error("Vui lòng chọn tệp hình ảnh hợp lệ.");
        }
        nextAvatar = await compressAvatarToDataUrl(updates.avatarFile, 240);
    }

    const nextName = updates.name !== undefined && updates.name.trim() ? updates.name.trim() : savedUser.name;
    const nextClass = updates.className !== undefined ? updates.className.trim() : (savedUser.className || '');
    const nextBirthDate = updates.birthDate !== undefined ? updates.birthDate.trim() : (savedUser.birthDate || '');

    const updatedUser: User = {
        ...savedUser,
        name: nextName,
        avatar: nextAvatar,
        className: nextClass,
        birthDate: nextBirthDate,
    };

    setLocalData(STORAGE_KEYS.USER, updatedUser);
    saveProfileForEmail(updatedUser.email, {
        name: updatedUser.name,
        avatar: updatedUser.avatar,
        className: updatedUser.className,
        birthDate: updatedUser.birthDate,
    });

    // Đồng bộ tên và ảnh đại diện mới trên các bài đăng của chính người dùng trong bộ nhớ
    const posts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
    let postsChanged = false;
    const updatedPosts = posts.map(p => {
        if (p.userId === updatedUser.id) {
            postsChanged = true;
            return { ...p, authorName: updatedUser.name, authorAvatar: updatedUser.avatar };
        }
        return p;
    });
    if (postsChanged) {
        setLocalData(STORAGE_KEYS.POSTS, updatedPosts);
        notifyPostSubscribers();
    }

    // Đồng bộ ngầm lên Google Apps Script (không làm treo nút Lưu)
    callScriptApi('UPDATE_PROFILE', {
        email: updatedUser.email,
        name: updatedUser.name,
        avatarUrl: updatedUser.avatar,
        className: updatedUser.className,
        birthDate: updatedUser.birthDate,
    }).catch(() => {});

    return updatedUser;
};

export const changeUserAvatar = async (file: File): Promise<string> => {
    const updatedUser = await updateUserProfile({ avatarFile: file });
    return updatedUser.avatar;
};

export const subscribeToAuth = (callback: (user: User | null) => void) => {
    let cancelled = false;
    const cachedUser = getLocalData<User | null>(STORAGE_KEYS.USER, null);

    if (!cachedUser) {
        callback(null);
        return () => { cancelled = true; };
    }

    if (cachedUser.role === 'GUEST') {
        callback(cachedUser);
        return () => { cancelled = true; };
    }

    if (!cachedUser.email) {
        localStorage.removeItem(STORAGE_KEYS.USER);
        callback(null);
        return () => { cancelled = true; };
    }

    verifyAccountWithSheet(cachedUser.email)
        .then((verifiedUser) => {
            if (!cancelled) callback(verifiedUser);
        })
        .catch(() => {
            localStorage.removeItem(STORAGE_KEYS.USER);
            if (!cancelled) callback(null);
        });

    return () => {
        cancelled = true;
    };
};

// --- DATA MANAGERS ---
type CommentsMap = Record<string, Comment[]>;

const normalizeComment = (c: any): Comment => ({
    id: c?.id ? String(c.id) : `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    postId: c?.postId ? String(c.postId) : '',
    userId: c?.userId ? String(c.userId) : '',
    userName: c?.userName || 'Thành viên',
    userAvatar: c?.userAvatar || '',
    content: c?.content ? String(c.content) : '',
    createdAt: typeof c?.createdAt === 'number' ? c.createdAt : (Number(c?.createdAt) || Date.now()),
});

const getLocalCommentsForPost = (postId: string): Comment[] => {
    const map = getLocalData<CommentsMap>(STORAGE_KEYS.COMMENTS, {});
    const list = Array.isArray(map[postId]) ? map[postId].map(normalizeComment) : [];
    return list.sort((a, b) => b.createdAt - a.createdAt);
};

const saveLocalCommentsForPost = (postId: string, comments: Comment[]) => {
    const map = getLocalData<CommentsMap>(STORAGE_KEYS.COMMENTS, {});
    map[postId] = comments;
    setLocalData(STORAGE_KEYS.COMMENTS, map);
};

export interface SyncResult {
    synced: boolean;
    error?: string;
    commentCount?: number;
}

let postSubscribers: ((posts: Post[]) => void)[] = [];
const notifyPostSubscribers = () => {
    const posts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS).map(applySavedAuthorProfile);
    postSubscribers.forEach(cb => cb([...posts].sort((a, b) => b.createdAt - a.createdAt)));
};

let lastPostsFetchAt = 0;
export const refreshPosts = async (force = false): Promise<void> => {
    if (!getScriptUrl()) return;
    const now = Date.now();
    if (!force && now - lastPostsFetchAt < 5000) return;
    lastPostsFetchAt = now;
    try {
        const result = await callScriptApi('GET_POSTS');
        if (result && Array.isArray(result.posts)) {
            const normalizedPosts = result.posts.map((p: any) => normalizePost(p));
            setLocalData(STORAGE_KEYS.POSTS, normalizedPosts);
            notifyPostSubscribers();
        }
    } catch (err: any) {
        console.warn("Sync posts failed:", err?.message || err);
    }
};

export const getPosts = (): Post[] => getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
export const subscribeToPosts = (callback: (posts: Post[]) => void) => {
    const wrappedCallback = (allPosts: Post[]) => callback(allPosts);
    postSubscribers.push(wrappedCallback);
    const localPosts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS).map(applySavedAuthorProfile);
    wrappedCallback([...localPosts].sort((a, b) => b.createdAt - a.createdAt));

    refreshPosts(true);

    const handleVisibilityOrFocus = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        refreshPosts(false);
    };
    if (typeof window !== 'undefined') {
        window.addEventListener('focus', handleVisibilityOrFocus);
        document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    }

    return () => {
        postSubscribers = postSubscribers.filter(cb => cb !== wrappedCallback);
        if (typeof window !== 'undefined') {
            window.removeEventListener('focus', handleVisibilityOrFocus);
            document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
        }
    };
};

export const addPost = async (post: Post) => {
    const posts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
    posts.unshift(post);
    setLocalData(STORAGE_KEYS.POSTS, posts);
    notifyPostSubscribers();
    try {
        await callScriptApi('ADD_POST', { post });
    } catch (e: any) {
        throw new Error(`Lỗi lưu server: ${e.message}`);
    }
};

export const updatePost = async (updatedPost: Post): Promise<SyncResult> => {
    const posts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
    const index = posts.findIndex(p => p.id === updatedPost.id);
    if (index !== -1) {
        posts[index] = updatedPost;
    } else {
        posts.unshift(updatedPost);
    }
    setLocalData(STORAGE_KEYS.POSTS, posts);
    notifyPostSubscribers();
    try {
        await callScriptApi('UPDATE_POST', { post: updatedPost });
        return { synced: true };
    } catch (e: any) {
        console.warn("UPDATE_POST sync failed:", e?.message || e);
        return { synced: false, error: e?.message || 'Không thể đồng bộ lên server' };
    }
};

export const togglePostLike = async (post: Post, userId: string): Promise<{ post: Post; synced: boolean; error?: string }> => {
    const currentLikedBy = Array.isArray(post.likedBy) ? post.likedBy.map(String) : [];
    const uid = String(userId);
    const isLiked = currentLikedBy.includes(uid);
    const newLikedBy = isLiked ? currentLikedBy.filter(id => id !== uid) : [...currentLikedBy, uid];
    const newLikeCount = isLiked
        ? Math.max(0, (post.likes || currentLikedBy.length) - 1)
        : (post.likes || 0) + 1;

    const optimisticPost: Post = { ...post, likes: newLikeCount, likedBy: newLikedBy };

    const posts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
    const index = posts.findIndex(p => p.id === post.id);
    if (index !== -1) posts[index] = optimisticPost;
    else posts.unshift(optimisticPost);
    setLocalData(STORAGE_KEYS.POSTS, posts);
    notifyPostSubscribers();

    try {
        const res = await callScriptApi('TOGGLE_LIKE', { postId: post.id, userId: uid });
        if (res && res.post) {
            const serverPost = normalizePost(res.post);
            const latestPosts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
            const sIdx = latestPosts.findIndex(p => p.id === serverPost.id);
            if (sIdx !== -1) latestPosts[sIdx] = serverPost;
            else latestPosts.unshift(serverPost);
            setLocalData(STORAGE_KEYS.POSTS, latestPosts);
            notifyPostSubscribers();
            return { post: serverPost, synced: true };
        }
        return { post: optimisticPost, synced: true };
    } catch (err: any) {
        const fallback = await updatePost(optimisticPost);
        return {
            post: optimisticPost,
            synced: fallback.synced,
            error: fallback.synced ? undefined : (err?.message || fallback.error),
        };
    }
};

export const deletePost = async (postId: string) => {
    const posts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
    const newPosts = posts.filter(p => p.id !== postId);
    setLocalData(STORAGE_KEYS.POSTS, newPosts);
    notifyPostSubscribers();
    try {
        await callScriptApi('DELETE_POST', { postId });
    } catch (e: any) {
        console.warn("DELETE_POST sync failed:", e?.message || e);
    }
};

export const addComment = async (comment: Comment): Promise<SyncResult> => {
    const normalized = normalizeComment(comment);
    const existing = getLocalCommentsForPost(normalized.postId);
    const nextComments = [normalized, ...existing.filter(c => c.id !== normalized.id)];
    saveLocalCommentsForPost(normalized.postId, nextComments);

    // Cập nhật commentCount ngay trong bộ nhớ local
    const posts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
    const pIdx = posts.findIndex(p => p.id === normalized.postId);
    if (pIdx !== -1) {
        const nextCount = Math.max((posts[pIdx].commentCount || 0) + 1, nextComments.length);
        posts[pIdx] = { ...posts[pIdx], commentCount: nextCount };
        setLocalData(STORAGE_KEYS.POSTS, posts);
        notifyPostSubscribers();
    }

    try {
        const result = await callScriptApi('ADD_COMMENT', { comment: normalized });
        const serverCount = typeof result?.commentCount === 'number' ? result.commentCount : nextComments.length;
        if (pIdx !== -1) {
            const latestPosts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
            const idx = latestPosts.findIndex(p => p.id === normalized.postId);
            if (idx !== -1) {
                latestPosts[idx] = { ...latestPosts[idx], commentCount: serverCount };
                setLocalData(STORAGE_KEYS.POSTS, latestPosts);
                notifyPostSubscribers();
            }
        }
        return { synced: true, commentCount: serverCount };
    } catch (e: any) {
        console.warn("ADD_COMMENT sync failed:", e?.message || e);
        return { synced: false, error: e?.message || 'Chưa đồng bộ được bình luận lên server', commentCount: nextComments.length };
    }
};

export const getComments = async (postId: string): Promise<Comment[]> => {
    const localComments = getLocalCommentsForPost(postId);
    try {
        const result = await callScriptApi('GET_COMMENTS', { postId });
        if (result && Array.isArray(result.comments)) {
            const serverComments = result.comments
                .map(normalizeComment)
                .sort((a: Comment, b: Comment) => b.createdAt - a.createdAt);
            saveLocalCommentsForPost(postId, serverComments);
            return serverComments;
        }
        return localComments;
    } catch (e) {
        return localComments;
    }
};

export const getClubs = (): Club[] => getLocalData<Club[]>(STORAGE_KEYS.CLUBS, INITIAL_CLUBS);
let clubSubs: ((c: Club[]) => void)[] = []; let subCatSubs: ((s: SubCategory[]) => void)[] = [];
const syncMetadata = async () => {
    try {
        const result = await callScriptApi('GET_METADATA');
        if (result) {
            if (result.clubs && Array.isArray(result.clubs)) { const safeClubs = result.clubs.map((c: any) => normalizeClub(c)); setLocalData(STORAGE_KEYS.CLUBS, safeClubs); clubSubs.forEach(cb => cb(safeClubs)); }
            if (result.subCategories && Array.isArray(result.subCategories)) { const safeSubCats = result.subCategories.map((s: any) => normalizeSubCategory(s)); setLocalData(STORAGE_KEYS.SUB_CATEGORIES, safeSubCats); subCatSubs.forEach(cb => cb(safeSubCats)); }
        }
    } catch (e) { console.warn("Sync metadata failed"); }
};
export const subscribeToClubs = (cb: (c: Club[]) => void) => { clubSubs.push(cb); cb(getLocalData(STORAGE_KEYS.CLUBS, INITIAL_CLUBS)); if (getScriptUrl()) syncMetadata(); return () => { clubSubs = clubSubs.filter(c => c !== cb); }; };
export const addClub = async (c: Club) => { const clubs = getLocalData<Club[]>(STORAGE_KEYS.CLUBS, INITIAL_CLUBS); clubs.push(c); setLocalData(STORAGE_KEYS.CLUBS, clubs); clubSubs.forEach(cb => cb(clubs)); await callScriptApi('SYNC_CLUBS', { clubs }); };
export const updateClub = async (c: Club) => { const clubs = getLocalData<Club[]>(STORAGE_KEYS.CLUBS, INITIAL_CLUBS); const idx = clubs.findIndex(x => x.id === c.id); if (idx !== -1) { clubs[idx] = c; setLocalData(STORAGE_KEYS.CLUBS, clubs); clubSubs.forEach(cb => cb(clubs)); await callScriptApi('SYNC_CLUBS', { clubs }); } };
export const deleteClub = async (id: string) => { const clubs = getLocalData<Club[]>(STORAGE_KEYS.CLUBS, INITIAL_CLUBS).filter(x => x.id !== id); setLocalData(STORAGE_KEYS.CLUBS, clubs); clubSubs.forEach(cb => cb(clubs)); await callScriptApi('SYNC_CLUBS', { clubs }); };
export const subscribeToSubCategories = (cb: (s: SubCategory[]) => void) => { subCatSubs.push(cb); cb(getLocalData(STORAGE_KEYS.SUB_CATEGORIES, INITIAL_SUB_CATEGORIES)); return () => { subCatSubs = subCatSubs.filter(c => c !== cb); }; };
export const addSubCategory = async (s: SubCategory) => { const subs = getLocalData<SubCategory[]>(STORAGE_KEYS.SUB_CATEGORIES, INITIAL_SUB_CATEGORIES); subs.push(s); setLocalData(STORAGE_KEYS.SUB_CATEGORIES, subs); subCatSubs.forEach(cb => cb(subs)); await callScriptApi('SYNC_SUBCATS', { subCategories: subs }); };
export const deleteSubCategory = async (id: string) => { const subs = getLocalData<SubCategory[]>(STORAGE_KEYS.SUB_CATEGORIES, INITIAL_SUB_CATEGORIES).filter(x => x.id !== id); setLocalData(STORAGE_KEYS.SUB_CATEGORIES, subs); subCatSubs.forEach(cb => cb(subs)); await callScriptApi('SYNC_SUBCATS', { subCategories: subs }); };
