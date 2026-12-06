import { Club, Post, User, SubCategory, MediaItem, Comment } from '../types';
import { INITIAL_CLUBS, INITIAL_POSTS, INITIAL_SUB_CATEGORIES } from '../constants';

const STORAGE_KEYS = {
    USER: 'tvd_user',
    USER_PROFILES: 'tvd_user_profiles',
    POSTS: 'tvd_posts',
    CLUBS: 'tvd_clubs',
    SUB_CATEGORIES: 'tvd_sub_categories',
    SCRIPT_URL: 'tvd_script_url',
};

// --- 1. LOCAL CACHE HELPERS ---
const getLocalData = <T>(key: string, initialData: T): T => {
    try {
        const data = localStorage.getItem(key);
        if (!data || data === 'undefined' || data === 'null') return initialData;
        return JSON.parse(data);
    } catch {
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
                console.error('Storage full even after cache clear:', retryErr);
            }
        }
        console.warn('LocalStorage write warning:', e);
    }
};

export const getScriptUrl = (): string => '';
export const saveScriptUrl = (url: string) => localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, url?.trim() || '');

// --- 2. SERVER SYNC API CLIENT ---
async function syncFetch<T = any>(url: string, options?: RequestInit): Promise<T> {
    const res = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options?.headers || {}),
        },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data?.error || `HTTP ${res.status}`);
    }
    return data as T;
}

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

// --- 3. NORMALIZERS ---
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
        const derivedId = email.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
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

const normalizePost = (p: any): Post => {
    if (!p || typeof p !== 'object') {
        return {
            id: `err_${Math.random()}`,
            clubId: '1',
            title: 'Lỗi dữ liệu',
            content: '',
            userId: '',
            authorName: 'System',
            authorAvatar: '',
            createdAt: Date.now(),
            likes: 0,
            likedBy: [],
            commentCount: 0,
            type: 'IMAGE',
            mediaItems: [],
            mediaUrl: '',
        };
    }

    let mediaItems: MediaItem[] = [];
    if (Array.isArray(p.mediaItems)) {
        mediaItems = p.mediaItems.filter((i: any) => i && i.url);
    } else if (p.mediaUrl) {
        mediaItems = [{ url: p.mediaUrl, type: p.type === 'VIDEO' ? 'VIDEO' : 'IMAGE' }];
    }

    const authorName = p.authorName || 'Người dùng ẩn danh';
    const rawPost: Post = {
        id: p.id ? String(p.id) : `unknown_${Date.now()}`,
        clubId: p.clubId ? String(p.clubId) : '1',
        subCategoryId: p.subCategoryId ? String(p.subCategoryId) : undefined,
        userId: p.userId ? String(p.userId) : 'unknown',
        authorName,
        authorAvatar: p.authorAvatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(authorName)}&background=0284c7&color=fff`,
        type: (['IMAGE', 'VIDEO', 'DOCUMENT', 'MIXED', 'EMBED'].includes(p.type)) ? p.type : 'IMAGE',
        title: p.title || '(Không có tiêu đề)',
        content: p.content || '',
        mediaUrl: p.mediaUrl || (mediaItems.length > 0 ? mediaItems[0].url : ''),
        mediaItems,
        likes: typeof p.likes === 'number' ? p.likes : 0,
        likedBy: Array.isArray(p.likedBy) ? p.likedBy : [],
        commentCount: typeof p.commentCount === 'number' ? p.commentCount : 0,
        createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
    };
    return applySavedAuthorProfile(rawPost);
};

const normalizeClub = (c: any): Club => {
    if (!c || typeof c !== 'object') return INITIAL_CLUBS[0];
    const id = c.id ? String(c.id) : `club_${Math.random()}`;
    const defaultMatch = INITIAL_CLUBS.find((item) => item.id === id) || INITIAL_CLUBS[0];
    return {
        id,
        name: c.name || 'Mục chưa đặt tên',
        description: c.description || '',
        icon: c.icon || 'Star',
        coverImage: c.coverImage || defaultMatch.coverImage || '',
        managerEmail: c.managerEmail || undefined,
    };
};

const normalizeSubCategory = (s: any): SubCategory => {
    if (!s || typeof s !== 'object') return { id: 'temp', clubId: '1', name: 'Mục con' };
    return {
        id: s.id ? String(s.id) : `sub_${Math.random()}`,
        clubId: s.clubId ? String(s.clubId) : '1',
        name: s.name || 'Mục con',
    };
};

// --- 4. FILE UPLOAD & AVATAR COMPRESSION ---
const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (error) => reject(error);
    });

const compressAvatarToDataUrl = (file: File, maxSize = 240): Promise<string> =>
    new Promise((resolve, reject) => {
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
    if (file.size > 25 * 1024 * 1024) throw new Error('File quá lớn (>25MB).');
    const dataUrl = await fileToBase64(file);
    const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    const result = await syncFetch<{ url: string }>('/api/sync/upload', {
        method: 'POST',
        body: JSON.stringify({
            filename: file.name,
            mimeType: file.type,
            base64,
        }),
    });
    if (!result?.url) throw new Error('Lỗi tải tệp lên máy chủ.');
    return result.url;
};

// --- 5. REALTIME CROSS-DEVICE SYNC ENGINE ---
let postSubscribers: ((posts: Post[]) => void)[] = [];
let clubSubs: ((c: Club[]) => void)[] = [];
let subCatSubs: ((s: SubCategory[]) => void)[] = [];
let userSubs: ((u: User) => void)[] = [];
const commentSubsMap = new Map<string, Set<(comments: Comment[]) => void>>();

let eventSource: EventSource | null = null;
let syncPollTimer: number | null = null;
let listenersAttached = false;
let lastSyncedVersion = 0;
let activeFetchPromise: Promise<void> | null = null;

const notifyPostSubscribers = () => {
    const posts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS)
        .map(applySavedAuthorProfile)
        .sort((a, b) => b.createdAt - a.createdAt);
    postSubscribers.forEach((cb) => cb(posts));
};

const notifyClubSubscribers = () => {
    const clubs = getLocalData<Club[]>(STORAGE_KEYS.CLUBS, INITIAL_CLUBS).map(normalizeClub);
    clubSubs.forEach((cb) => cb(clubs));
};

const notifySubCatSubscribers = () => {
    const subs = getLocalData<SubCategory[]>(STORAGE_KEYS.SUB_CATEGORIES, INITIAL_SUB_CATEGORIES).map(normalizeSubCategory);
    subCatSubs.forEach((cb) => cb(subs));
};

async function pullSyncStateFromServer(force = false): Promise<void> {
    if (activeFetchPromise && !force) return activeFetchPromise;

    activeFetchPromise = (async () => {
        try {
            const state = await syncFetch<{
                version: number;
                clubs: Club[];
                subCategories: SubCategory[];
                posts: Post[];
                profiles: Record<string, User>;
            }>('/api/sync/state');

            if (!force && state.version && state.version === lastSyncedVersion) {
                return;
            }
            lastSyncedVersion = state.version || Date.now();

            if (state.profiles && typeof state.profiles === 'object') {
                const existingMap = getLocalData<StoredProfileMap>(STORAGE_KEYS.USER_PROFILES, {});
                const mergedMap: StoredProfileMap = { ...existingMap };
                for (const [email, srvProfile] of Object.entries(state.profiles)) {
                    const normalized = email.toLowerCase().trim();
                    mergedMap[normalized] = {
                        ...(mergedMap[normalized] || {}),
                        ...srvProfile,
                    };
                }
                setLocalData(STORAGE_KEYS.USER_PROFILES, mergedMap);

                const currentUser = getLocalData<User | null>(STORAGE_KEYS.USER, null);
                if (currentUser && currentUser.role !== 'GUEST' && currentUser.email) {
                    const srvSelf = state.profiles[currentUser.email.toLowerCase().trim()];
                    if (srvSelf) {
                        const changed =
                            srvSelf.name !== currentUser.name ||
                            srvSelf.avatar !== currentUser.avatar ||
                            (srvSelf.className || '') !== (currentUser.className || '') ||
                            (srvSelf.birthDate || '') !== (currentUser.birthDate || '') ||
                            srvSelf.role !== currentUser.role;
                        if (changed) {
                            const refreshedUser: User = {
                                ...currentUser,
                                name: srvSelf.name || currentUser.name,
                                avatar: srvSelf.avatar || currentUser.avatar,
                                className: srvSelf.className ?? currentUser.className,
                                birthDate: srvSelf.birthDate ?? currentUser.birthDate,
                                role: srvSelf.role || currentUser.role,
                            };
                            setLocalData(STORAGE_KEYS.USER, refreshedUser);
                            userSubs.forEach((cb) => cb(refreshedUser));
                        }
                    }
                }
            }

            if (Array.isArray(state.clubs) && state.clubs.length > 0) {
                setLocalData(STORAGE_KEYS.CLUBS, state.clubs.map(normalizeClub));
                notifyClubSubscribers();
            }

            if (Array.isArray(state.subCategories)) {
                setLocalData(STORAGE_KEYS.SUB_CATEGORIES, state.subCategories.map(normalizeSubCategory));
                notifySubCatSubscribers();
            }

            if (Array.isArray(state.posts)) {
                setLocalData(STORAGE_KEYS.POSTS, state.posts.map(normalizePost));
                notifyPostSubscribers();
            }
        } catch (err) {
            console.warn('Sync state warning:', err);
        } finally {
            activeFetchPromise = null;
        }
    })();

    return activeFetchPromise;
}

async function refreshCommentsForPost(postId: string) {
    const subs = commentSubsMap.get(postId);
    if (!subs || subs.size === 0) return;
    try {
        const list = await getComments(postId);
        subs.forEach((cb) => cb(list));
    } catch {
        // ignore transient comment refresh error
    }
}

function ensureSyncConnection() {
    if (typeof window === 'undefined') return;

    if (!eventSource && typeof EventSource !== 'undefined') {
        try {
            const es = new EventSource('/api/sync/stream');
            eventSource = es;

            es.addEventListener('connected', () => {
                void pullSyncStateFromServer(true);
            });

            es.addEventListener('sync', (evt: MessageEvent) => {
                try {
                    const data = JSON.parse(evt.data || '{}');
                    if (data.scope === 'comments' && data.postId) {
                        void refreshCommentsForPost(String(data.postId));
                    }
                } catch {
                    // ignore malformed payload
                }
                void pullSyncStateFromServer(true);
            });

            es.onerror = () => {
                // EventSource automatically reconnects; also trigger fallback fetch on reconnect
            };
        } catch {
            // fallback to polling below
        }
    }

    if (!syncPollTimer) {
        syncPollTimer = window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                void pullSyncStateFromServer(false);
            }
        }, 15000);
    }

    if (!listenersAttached) {
        listenersAttached = true;
        window.addEventListener('focus', () => {
            void pullSyncStateFromServer(true);
        });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                void pullSyncStateFromServer(true);
            }
        });
    }
}

function maybeCleanupSyncConnection() {
    const hasAnySubs =
        postSubscribers.length > 0 ||
        clubSubs.length > 0 ||
        subCatSubs.length > 0 ||
        userSubs.length > 0 ||
        commentSubsMap.size > 0;
    if (!hasAnySubs) {
        if (eventSource) {
            eventSource.close();
            eventSource = null;
        }
        if (syncPollTimer) {
            window.clearInterval(syncPollTimer);
            syncPollTimer = null;
        }
    }
}

// --- 6. AUTH & PROFILE ---
export const loginWithSchoolAccount = async (
    email: string,
    name: string,
    extraProfile?: { className?: string; birthDate?: string }
): Promise<User> => {
    const normalizedEmail = email.toLowerCase().trim();
    const savedProfile = getSavedProfileForEmail(normalizedEmail);
    const cleanedClass = extraProfile?.className?.trim();
    const cleanedBirthDate = extraProfile?.birthDate?.trim();

    try {
        const result = await syncFetch<{ user: User }>('/api/sync/login', {
            method: 'POST',
            body: JSON.stringify({
                email: normalizedEmail,
                name: name?.trim() || savedProfile.name || '',
                className: cleanedClass || savedProfile.className || '',
                birthDate: cleanedBirthDate || savedProfile.birthDate || '',
            }),
        });
        if (result?.user) {
            const mergedUser: User = {
                ...result.user,
                id: result.user.id || normalizedEmail.replace(/[^a-z0-9]/g, ''),
                name: result.user.name || name?.trim() || normalizedEmail.split('@')[0],
                avatar:
                    result.user.avatar ||
                    savedProfile.avatar ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(result.user.name || normalizedEmail.split('@')[0])}&background=0284c7&color=fff`,
                className: result.user.className ?? savedProfile.className ?? '',
                birthDate: result.user.birthDate ?? savedProfile.birthDate ?? '',
            };
            saveProfileForEmail(normalizedEmail, {
                name: mergedUser.name,
                avatar: mergedUser.avatar,
                className: mergedUser.className,
                birthDate: mergedUser.birthDate,
            });
            setLocalData(STORAGE_KEYS.USER, mergedUser);
            return mergedUser;
        }
    } catch (e: any) {
        console.warn('Server login fallback:', e?.message);
    }

    let role: 'ADMIN' | 'TEACHER' | 'MEMBER' = 'MEMBER';
    if (
        normalizedEmail.includes('admin') ||
        normalizedEmail === 'hieutruong@tdn.edu.vn' ||
        normalizedEmail === 'hieutruong@tvd.edu.vn'
    ) {
        role = 'ADMIN';
    } else if (
        normalizedEmail.endsWith('@tdn.edu.vn') ||
        normalizedEmail.endsWith('@tvd.edu.vn') ||
        normalizedEmail.includes('gv')
    ) {
        role = 'TEACHER';
    }

    const displayName = name?.trim() || savedProfile.name || normalizedEmail.split('@')[0];
    const user: User = {
        id: normalizedEmail.replace(/[^a-z0-9]/g, ''),
        email: normalizedEmail,
        name: displayName,
        avatar:
            savedProfile.avatar ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=0284c7&color=fff`,
        role,
        className: cleanedClass || savedProfile.className || '',
        birthDate: cleanedBirthDate || savedProfile.birthDate || '',
    };
    saveProfileForEmail(normalizedEmail, {
        name: user.name,
        avatar: user.avatar,
        className: user.className,
        birthDate: user.birthDate,
    });
    setLocalData(STORAGE_KEYS.USER, user);
    return user;
};

export const loginAsGuest = async (): Promise<User> => {
    const guestId = 'guest_' + Math.floor(Math.random() * 1000000);
    const user: User = {
        id: guestId,
        email: 'guest@anonymous',
        name: 'Khách tham quan',
        avatar: 'https://ui-avatars.com/api/?name=Guest&background=0ea5e9&color=fff',
        role: 'GUEST',
    };
    setLocalData(STORAGE_KEYS.USER, user);
    return user;
};

export const logoutUser = async () => {
    localStorage.removeItem(STORAGE_KEYS.USER);
    window.location.reload();
};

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
    if (!savedUser) throw new Error('Chưa đăng nhập.');
    if (savedUser.role === 'GUEST') throw new Error('Tài khoản Khách không thể cập nhật hồ sơ cá nhân.');

    let nextAvatar = updates.avatarUrl !== undefined ? updates.avatarUrl : savedUser.avatar;

    if (updates.avatarFile) {
        if (updates.avatarFile.type && !updates.avatarFile.type.startsWith('image/')) {
            throw new Error('Vui lòng chọn tệp hình ảnh hợp lệ.');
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

    const posts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
    let postsChanged = false;
    const updatedPosts = posts.map((p) => {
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

    try {
        const res = await syncFetch<{ user: User }>('/api/sync/profile', {
            method: 'POST',
            body: JSON.stringify({
                email: updatedUser.email,
                name: updatedUser.name,
                avatar: updatedUser.avatar,
                className: updatedUser.className,
                birthDate: updatedUser.birthDate,
                role: updatedUser.role,
            }),
        });
        if (res?.user) {
            setLocalData(STORAGE_KEYS.USER, res.user);
            return res.user;
        }
    } catch (err) {
        console.warn('Profile sync warning:', err);
    }

    return updatedUser;
};

export const changeUserAvatar = async (file: File): Promise<string> => {
    const updatedUser = await updateUserProfile({ avatarFile: file });
    return updatedUser.avatar;
};

export const subscribeToAuth = (callback: (user: User | null) => void) => {
    const user = getLocalData<User | null>(STORAGE_KEYS.USER, null);
    callback(user);

    if (user && user.role !== 'GUEST' && user.email) {
        void syncFetch<{ user: User }>('/api/sync/login', {
            method: 'POST',
            body: JSON.stringify({
                email: user.email,
                name: user.name,
                className: user.className || '',
                birthDate: user.birthDate || '',
            }),
        })
            .then((res) => {
                if (res?.user) {
                    setLocalData(STORAGE_KEYS.USER, res.user);
                    saveProfileForEmail(res.user.email, {
                        name: res.user.name,
                        avatar: res.user.avatar,
                        className: res.user.className,
                        birthDate: res.user.birthDate,
                    });
                    callback(res.user);
                }
            })
            .catch(() => {});
    }

    return () => {};
};

export const subscribeToCurrentUser = (callback: (user: User) => void) => {
    userSubs.push(callback);
    ensureSyncConnection();
    return () => {
        userSubs = userSubs.filter((cb) => cb !== callback);
        maybeCleanupSyncConnection();
    };
};

// --- 7. DATA MANAGERS ---
export const getPosts = (): Post[] => getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);

export const subscribeToPosts = (callback: (posts: Post[]) => void) => {
    postSubscribers.push(callback);
    const localPosts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS)
        .map(applySavedAuthorProfile)
        .sort((a, b) => b.createdAt - a.createdAt);
    callback(localPosts);

    ensureSyncConnection();
    void pullSyncStateFromServer(true);

    return () => {
        postSubscribers = postSubscribers.filter((cb) => cb !== callback);
        maybeCleanupSyncConnection();
    };
};

export const addPost = async (post: Post) => {
    const posts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
    posts.unshift(post);
    setLocalData(STORAGE_KEYS.POSTS, posts);
    notifyPostSubscribers();

    await syncFetch('/api/sync/posts', {
        method: 'POST',
        body: JSON.stringify({ post }),
    });
};

export const updatePost = async (updatedPost: Post) => {
    const posts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
    const index = posts.findIndex((p) => p.id === updatedPost.id);
    if (index !== -1) {
        posts[index] = updatedPost;
        setLocalData(STORAGE_KEYS.POSTS, posts);
        notifyPostSubscribers();
    }

    await syncFetch(`/api/sync/posts/${encodeURIComponent(updatedPost.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ post: updatedPost }),
    });
};

export const togglePostLike = async (postId: string, userId: string): Promise<Post | null> => {
    try {
        const res = await syncFetch<{ post: Post }>(`/api/sync/posts/${encodeURIComponent(postId)}/like`, {
            method: 'POST',
            body: JSON.stringify({ userId }),
        });
        if (res?.post) {
            const posts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
            const idx = posts.findIndex((p) => p.id === postId);
            if (idx !== -1) {
                posts[idx] = normalizePost(res.post);
                setLocalData(STORAGE_KEYS.POSTS, posts);
                notifyPostSubscribers();
            }
            return normalizePost(res.post);
        }
    } catch (err) {
        console.warn('Like sync warning:', err);
    }
    return null;
};

export const deletePost = async (postId: string) => {
    const posts = getLocalData<Post[]>(STORAGE_KEYS.POSTS, INITIAL_POSTS);
    const newPosts = posts.filter((p) => p.id !== postId);
    setLocalData(STORAGE_KEYS.POSTS, newPosts);
    notifyPostSubscribers();

    await syncFetch(`/api/sync/posts/${encodeURIComponent(postId)}`, {
        method: 'DELETE',
    });
};

export const addComment = async (comment: Comment) => {
    await syncFetch('/api/sync/comments', {
        method: 'POST',
        body: JSON.stringify({ comment }),
    });
    void refreshCommentsForPost(comment.postId);
};

export const getComments = async (postId: string): Promise<Comment[]> => {
    try {
        const result = await syncFetch<{ comments: Comment[] }>(
            `/api/sync/comments?postId=${encodeURIComponent(postId)}`
        );
        return Array.isArray(result.comments) ? result.comments : [];
    } catch {
        return [];
    }
};

export const subscribeToPostComments = (postId: string, callback: (comments: Comment[]) => void) => {
    let set = commentSubsMap.get(postId);
    if (!set) {
        set = new Set();
        commentSubsMap.set(postId, set);
    }
    set.add(callback);
    ensureSyncConnection();
    void getComments(postId).then((list) => {
        if (commentSubsMap.get(postId)?.has(callback)) {
            callback(list);
        }
    });

    return () => {
        const subs = commentSubsMap.get(postId);
        if (subs) {
            subs.delete(callback);
            if (subs.size === 0) commentSubsMap.delete(postId);
        }
        maybeCleanupSyncConnection();
    };
};

export const getClubs = (): Club[] => getLocalData<Club[]>(STORAGE_KEYS.CLUBS, INITIAL_CLUBS);

export const subscribeToClubs = (cb: (c: Club[]) => void) => {
    clubSubs.push(cb);
    cb(getLocalData<Club[]>(STORAGE_KEYS.CLUBS, INITIAL_CLUBS).map(normalizeClub));
    ensureSyncConnection();
    void pullSyncStateFromServer(true);

    return () => {
        clubSubs = clubSubs.filter((c) => c !== cb);
        maybeCleanupSyncConnection();
    };
};

export const addClub = async (c: Club) => {
    const clubs = getLocalData<Club[]>(STORAGE_KEYS.CLUBS, INITIAL_CLUBS);
    clubs.push(c);
    setLocalData(STORAGE_KEYS.CLUBS, clubs);
    notifyClubSubscribers();

    await syncFetch('/api/sync/clubs', {
        method: 'POST',
        body: JSON.stringify({ club: c }),
    });
};

export const updateClub = async (c: Club) => {
    const clubs = getLocalData<Club[]>(STORAGE_KEYS.CLUBS, INITIAL_CLUBS);
    const idx = clubs.findIndex((x) => x.id === c.id);
    if (idx !== -1) {
        clubs[idx] = c;
        setLocalData(STORAGE_KEYS.CLUBS, clubs);
        notifyClubSubscribers();
    }

    await syncFetch('/api/sync/clubs', {
        method: 'POST',
        body: JSON.stringify({ club: c }),
    });
};

export const deleteClub = async (id: string) => {
    const clubs = getLocalData<Club[]>(STORAGE_KEYS.CLUBS, INITIAL_CLUBS).filter((x) => x.id !== id);
    setLocalData(STORAGE_KEYS.CLUBS, clubs);
    notifyClubSubscribers();

    await syncFetch(`/api/sync/clubs/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    });
};

export const subscribeToSubCategories = (cb: (s: SubCategory[]) => void) => {
    subCatSubs.push(cb);
    cb(getLocalData<SubCategory[]>(STORAGE_KEYS.SUB_CATEGORIES, INITIAL_SUB_CATEGORIES).map(normalizeSubCategory));
    ensureSyncConnection();
    void pullSyncStateFromServer(true);

    return () => {
        subCatSubs = subCatSubs.filter((c) => c !== cb);
        maybeCleanupSyncConnection();
    };
};

export const addSubCategory = async (s: SubCategory) => {
    const subs = getLocalData<SubCategory[]>(STORAGE_KEYS.SUB_CATEGORIES, INITIAL_SUB_CATEGORIES);
    subs.push(s);
    setLocalData(STORAGE_KEYS.SUB_CATEGORIES, subs);
    notifySubCatSubscribers();

    await syncFetch('/api/sync/subcategories', {
        method: 'POST',
        body: JSON.stringify({ subCategory: s }),
    });
};

export const deleteSubCategory = async (id: string) => {
    const subs = getLocalData<SubCategory[]>(STORAGE_KEYS.SUB_CATEGORIES, INITIAL_SUB_CATEGORIES).filter(
        (x) => x.id !== id
    );
    setLocalData(STORAGE_KEYS.SUB_CATEGORIES, subs);
    notifySubCatSubscribers();

    await syncFetch(`/api/sync/subcategories/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    });
};
