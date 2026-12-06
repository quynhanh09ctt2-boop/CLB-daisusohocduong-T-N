export type UserRole = 'ADMIN' | 'TEACHER' | 'MEMBER' | 'GUEST';

export interface User {
    id: string;
    email: string;
    name: string;
    avatar: string;
    role: UserRole;
    className?: string;
    birthDate?: string;
}

export interface Club {
    id: string;
    name: string;
    description: string;
    icon: string;
    coverImage: string;
    managerEmail?: string;
}

export interface SubCategory {
    id: string;
    clubId: string;
    name: string;
}

export type PostType = 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'LINK' | 'MIXED' | 'EMBED';

export interface MediaItem {
    url: string;
    type: 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'EMBED';
}

export interface Post {
    id: string;
    clubId: string;
    subCategoryId?: string;
    userId: string;
    authorName: string;
    authorAvatar: string;
    type: PostType;
    title: string;
    content: string;
    mediaUrl?: string;
    mediaItems?: MediaItem[];
    createdAt: number;
    likes: number;
    likedBy?: string[];
    commentCount?: number;
}

export interface Comment {
    id: string;
    postId: string;
    userId: string;
    userName: string;
    userAvatar?: string;
    content: string;
    createdAt: number;
}
