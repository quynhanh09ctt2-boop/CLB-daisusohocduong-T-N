import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { User, Club, Post, SubCategory, MediaItem, Comment } from '../types';
import {
  subscribeToClubs, subscribeToPosts, logoutUser,
  addPost, deletePost, updatePost, uploadFileToStorage,
  addClub, updateClub, deleteClub,
  subscribeToSubCategories, addSubCategory, deleteSubCategory,
  addComment, getComments,
  changeUserAvatar,
} from '../services/storage';
import {
  Menu, X, Plus, LogOut, Search, Image as ImageIcon,
  Video, FileText, Bot, Trash2, Edit2,
  Globe, ExternalLink, Save, ChevronRight, LayoutTemplate, PlayCircle,
  Sun, Moon, Heart, MessageCircle, Send, Eye, Link as LinkIcon,
  UserCircle, Shield, GraduationCap, Camera, Lock, Sparkles, HelpCircle,
  Paperclip, MonitorPlay,
} from 'lucide-react';
import * as Icons from 'lucide-react';
import { generateResponse } from '../services/geminiService';

interface DashboardProps {
  user: User;
  onLogout: () => void;
}

const AVAILABLE_ICONS = ['BookOpen', 'Calculator', 'Languages', 'Bot', 'Flag', 'Music', 'Palette', 'Dumbbell', 'Microscope', 'Globe', 'Cpu', 'Code', 'Heart', 'Star'];

const ClubIcon = ({ name, className }: { name: string, className?: string }) => {
  const IconComponent = (Icons as any)[name] || Icons.HelpCircle;
  return <IconComponent className={className} />;
};

// -------------------- URL HELPERS --------------------
const getDriveId = (url: string) => {
  if (!url) return null;
  const match = url.match(/(?:\/d\/|id=)([-\w]{25,})/);
  return match ? match[1] : null;
};

const getImageUrl = (url: string) => {
  if (!url) return '';
  if (url.includes('drive.google.com') || url.includes('googleusercontent.com')) {
    const id = getDriveId(url);
    if (id) return `https://drive.google.com/thumbnail?sz=w1000&id=${id}`;
  }
  return url;
};

const getDrivePreviewUrl = (url: string) => {
  if (!url) return '';
  const id = getDriveId(url);
  if (id) return `https://drive.google.com/file/d/${id}/preview`;
  return url;
};

const getVideoEmbedUrl = (url: string) => {
  if (!url) return '';
  if (url.includes('drive.google.com') || url.includes('googleusercontent.com')) {
    const id = getDriveId(url);
    if (id) return `https://drive.google.com/file/d/${id}/preview`;
  }
  if (url.includes('youtu')) {
    const match = url.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=|shorts\/)([^#&?]*).*/);
    const id = (match && match[2]?.length === 11) ? match[2] : null;
    if (id) return `https://www.youtube.com/embed/${id}`;
  }
  return url;
};

const getVideoViewUrl = (url: string) => {
  if (!url) return '';
  if (url.includes('drive.google.com') || url.includes('googleusercontent.com')) {
    const id = getDriveId(url);
    if (id) return `https://drive.google.com/file/d/${id}/view`;
  }
  return url;
};

const getThumbnailForVideo = (url: string) => {
  if (!url) return '';
  if (url.includes('drive.google.com') || url.includes('googleusercontent.com')) {
    const id = getDriveId(url);
    return id ? `https://drive.google.com/thumbnail?sz=w1000&id=${id}` : '';
  }
  if (url.includes('youtu')) {
    const match = url.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=|shorts\/)([^#&?]*).*/);
    return match?.[2] ? `https://img.youtube.com/vi/${match[2]}/0.jpg` : '';
  }
  return '';
};

type MediaType = 'IMAGE' | 'VIDEO' | 'EMBED' | 'DOCUMENT';

type PendingItem =
  | { type: 'FILE', file: File, preview: string, mediaType: MediaType }
  | { type: 'LINK', url: string, mediaType: MediaType };

// -------------------- COMPONENT --------------------
const Dashboard: React.FC<DashboardProps> = ({ user, onLogout }) => {
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');
  const [clubs, setClubs] = useState<Club[]>([]);
  const [subCategories, setSubCategories] = useState<SubCategory[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [selectedSubCategoryId, setSelectedSubCategoryId] = useState<string | null>(null);
  const [isSidebarOpen, setSidebarOpen] = useState(true);

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [showManageClubs, setShowManageClubs] = useState(false);
  const [viewPost, setViewPost] = useState<Post | null>(null);

  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [isAvatarUploading, setIsAvatarUploading] = useState(false);

  const [postComments, setPostComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isSendingComment, setIsSendingComment] = useState(false);

  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const [linkInput, setLinkInput] = useState('');
  const [pendingItems, setPendingItems] = useState<PendingItem[]>([]);
  const [existingItems, setExistingItems] = useState<MediaItem[]>([]);
  const [targetClubId, setTargetClubId] = useState('');
  const [targetSubCategoryId, setTargetSubCategoryId] = useState('');

  const [aiInput, setAiInput] = useState('');
  const [aiMessages, setAiMessages] = useState<{ role: 'user' | 'model', text: string }[]>([
    { role: 'model', text: "Chào Thầy/Cô! Tôi là trợ lý chuyên môn của The English Sparks Club 📚." }
  ]);
  const [isAiLoading, setIsAiLoading] = useState(false);

  const [editingClub, setEditingClub] = useState<Club | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isCoverUploading, setIsCoverUploading] = useState(false);
  const [newSubCatName, setNewSubCatName] = useState('');

  // -------------------- THEME --------------------
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  // -------------------- SUBSCRIPTIONS --------------------
  useEffect(() => {
    const u1 = subscribeToClubs((d) => {
      setClubs(d);
      if (!targetClubId && d.length > 0) setTargetClubId(d[0].id);
    });
    const u2 = subscribeToSubCategories(setSubCategories);
    const u3 = subscribeToPosts(setPosts);
    return () => { u1(); u2(); u3(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = () => { logoutUser(); onLogout(); };

  // -------------------- COMMENTS LOAD --------------------
  useEffect(() => {
    if (viewPost) {
      setPostComments([]);
      getComments(viewPost.id).then(setPostComments);
    }
  }, [viewPost]);

  // -------------------- ROLE HELPERS --------------------
  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'ADMIN': return 'Quản trị viên';
      case 'TEACHER': return 'Giáo viên';
      case 'GUEST': return 'Khách tham quan';
      default: return 'Thành viên';
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'ADMIN': return <Shield size={16} className="text-rose-500" />;
      case 'TEACHER': return <GraduationCap size={16} className="text-indigo-500" />;
      default: return <UserCircle size={16} className="text-gray-500" />;
    }
  };

  // -------------------- AVATAR --------------------
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsAvatarUploading(true);
    try {
      await changeUserAvatar(file);
      alert("Cập nhật ảnh thành công! Vui lòng tải lại trang.");
      window.location.reload();
    } catch (error: any) {
      alert("Lỗi: " + error.message);
    } finally {
      setIsAvatarUploading(false);
    }
  };

  // -------------------- LIKE (FIX: không nhảy vào xem chi tiết) --------------------
  const handleLikePost = async (post: Post, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation(); // ⭐ chặn click lên card
    }
    const currentLikedBy = post.likedBy || [];
    const isLiked = currentLikedBy.includes(user.id);
    const newLikedBy = isLiked ? currentLikedBy.filter(id => id !== user.id) : [...currentLikedBy, user.id];
    const newLikeCount = Math.max(0, (post.likes || 0) + (isLiked ? -1 : 1));

    const updatedPost = { ...post, likes: newLikeCount, likedBy: newLikedBy };

    // update UI ngay
    setPosts(prev => prev.map(p => p.id === post.id ? updatedPost : p));
    if (viewPost?.id === post.id) setViewPost(updatedPost);

    try {
      await updatePost(updatedPost);
    } catch (err) {
      console.error("Lỗi like", err);
    }
  };

  // -------------------- SEND COMMENT (FIX: không bị thoát modal) --------------------
  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation(); // ⭐ ngăn nổi bọt lên backdrop
    if (!newComment.trim() || !viewPost || user.role === 'GUEST') return;

    setIsSendingComment(true);

    const commentData: Comment = {
      id: Date.now().toString(),
      postId: viewPost.id,
      userId: user.id,
      userName: user.name,
      content: newComment.trim(),
      createdAt: Date.now()
    };

    try {
      await addComment(commentData);
      setPostComments(prev => [commentData, ...prev]);
      setNewComment('');

      const updatedPost = { ...viewPost, commentCount: (viewPost.commentCount || 0) + 1 };
      setViewPost(updatedPost);
      setPosts(prev => prev.map(p => p.id === updatedPost.id ? updatedPost : p));
      await updatePost(updatedPost);
    } catch (err) {
      alert("Lỗi gửi bình luận");
    } finally {
      setIsSendingComment(false);
    }
  };

  // -------------------- FILTERED POSTS --------------------
  const filteredPosts = useMemo(() => {
    let filtered = posts;
    if (selectedClubId) filtered = filtered.filter(p => p.clubId === selectedClubId);
    if (selectedSubCategoryId) filtered = filtered.filter(p => p.subCategoryId === selectedSubCategoryId);
    return filtered;
  }, [posts, selectedClubId, selectedSubCategoryId]);

  // -------------------- SMART INPUT --------------------
  const handleAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newItems: PendingItem[] = Array.from(files).map(file => {
      let type: MediaType = 'IMAGE';
      const name = file.name.toLowerCase();

      if (file.type.startsWith('video/')) type = 'VIDEO';
      else if (
        file.type.includes('pdf') || file.type.includes('word') || file.type.includes('document') ||
        file.type.includes('sheet') || file.type.includes('presentation')
      ) type = 'DOCUMENT';
      else if (
        name.endsWith('.doc') || name.endsWith('.docx') || name.endsWith('.pdf') ||
        name.endsWith('.xls') || name.endsWith('.xlsx') ||
        name.endsWith('.ppt') || name.endsWith('.pptx') || name.endsWith('.txt')
      ) type = 'DOCUMENT';

      return { type: 'FILE', file, preview: type === 'IMAGE' ? URL.createObjectURL(file) : '', mediaType: type };
    });

    setPendingItems(prev => [...prev, ...newItems]);
    e.target.value = '';
  };

  const handleAddLink = (forceType: 'AUTO' | 'EMBED') => {
    if (!linkInput.trim()) return;
    const url = linkInput.trim();
    let mediaType: MediaType = 'IMAGE';

    if (forceType === 'EMBED') {
      mediaType = 'EMBED';
    } else {
      const isVideo = url.includes('youtube') || url.includes('youtu.be') || (url.includes('drive.google.com') && url.includes('/view'));
      const isDriveDoc = url.includes('docs.google.com') || (url.includes('drive.google.com') && !url.includes('/view'));
      const isImage = url.match(/\.(jpeg|jpg|gif|png|webp|bmp)$/i);

      if (isVideo) mediaType = 'VIDEO';
      else if (isDriveDoc) mediaType = 'DOCUMENT';
      else if (isImage) mediaType = 'IMAGE';
      else mediaType = 'EMBED';
    }

    setPendingItems(prev => [...prev, { type: 'LINK', url, mediaType }]);
    setLinkInput('');
  };

  const removePendingItem = (index: number) => {
    const item = pendingItems[index];
    if (item.type === 'FILE' && item.preview) URL.revokeObjectURL(item.preview);
    setPendingItems(prev => prev.filter((_, i) => i !== index));
  };

  const removeExistingItem = (index: number) => {
    setExistingItems(prev => prev.filter((_, i) => i !== index));
  };

  useEffect(() => {
    return () => {
      pendingItems.forEach(p => {
        if (p.type === 'FILE' && p.preview) URL.revokeObjectURL(p.preview);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // -------------------- EDIT / CREATE POST --------------------
  const initEditPost = (post: Post) => {
    setEditingPostId(post.id);
    setNewPostTitle(post.title);
    setNewPostContent(post.content);
    setTargetClubId(post.clubId);
    setTargetSubCategoryId(post.subCategoryId || '');

    const oldItems = post.mediaItems || (post.mediaUrl ? [{
      url: post.mediaUrl,
      type: post.type === 'VIDEO' ? 'VIDEO' : (post.type === 'EMBED' ? 'EMBED' : (post.type === 'DOCUMENT' ? 'DOCUMENT' : 'IMAGE'))
    }] : []);

    setExistingItems(oldItems as MediaItem[]);
    setPendingItems([]);
    setShowUploadModal(true);
  };

  const resetUploadForm = () => {
    setShowUploadModal(false);
    setEditingPostId(null);
    setNewPostTitle('');
    setNewPostContent('');
    setPendingItems([]);
    setExistingItems([]);
    setLinkInput('');
    setTargetSubCategoryId('');
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUploading(true);

    try {
      const processedNewItems: MediaItem[] = [];

      for (const item of pendingItems) {
        if (item.type === 'FILE') {
          const url = await uploadFileToStorage(item.file);
          processedNewItems.push({ url, type: item.mediaType });
        } else {
          let url = item.url;
          if (item.mediaType === 'VIDEO' && url.includes('youtu')) url = getVideoEmbedUrl(item.url);
          processedNewItems.push({ url, type: item.mediaType as any });
        }
      }

      const finalMediaItems = [...existingItems, ...processedNewItems];

      let finalType: any = 'IMAGE';
      const hasVideo = finalMediaItems.some(i => i.type === 'VIDEO');
      const hasEmbed = finalMediaItems.some(i => i.type === 'EMBED' as any);
      const hasDoc = finalMediaItems.some(i => i.type === 'DOCUMENT' as any);

      if (hasVideo) finalType = 'VIDEO';
      else if (hasEmbed) finalType = 'EMBED';
      else if (hasDoc) finalType = 'DOCUMENT';
      else if (finalMediaItems.length > 0) finalType = 'IMAGE';
      else finalType = 'DOCUMENT';

      const old = editingPostId ? posts.find(p => p.id === editingPostId) : undefined;

      const postData: Post = {
        id: editingPostId || Date.now().toString(),
        clubId: targetClubId || (clubs[0]?.id || ''),
        subCategoryId: targetSubCategoryId || undefined,

        userId: editingPostId ? (old?.userId || user.id) : user.id,
        authorName: editingPostId ? (old?.authorName || user.name) : user.name,
        authorAvatar: editingPostId ? (old?.authorAvatar || user.avatar) : user.avatar,

        type: finalType,
        title: newPostTitle,
        content: newPostContent,

        mediaUrl: finalMediaItems.length > 0 ? finalMediaItems[0].url : '',
        mediaItems: finalMediaItems,

        createdAt: editingPostId ? (old?.createdAt || Date.now()) : Date.now(),
        likes: editingPostId ? (old?.likes || 0) : 0,
        likedBy: editingPostId ? (old?.likedBy || []) : [],
        commentCount: editingPostId ? (old?.commentCount || 0) : 0
      };

      if (editingPostId) await updatePost(postData);
      else await addPost(postData);

      resetUploadForm();
    } catch (error: any) {
      alert("LỖI: " + error.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeletePost = async (id: string) => {
    if (confirm("Xóa bài này?")) {
      await deletePost(id);
      if (viewPost?.id === id) setViewPost(null);
    }
  };

  // -------------------- AI --------------------
  const handleAiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiInput.trim()) return;

    const msg = aiInput;
    setAiInput('');
    setAiMessages(prev => [...prev, { role: 'user', text: msg }]);
    setIsAiLoading(true);

    try {
      const response = await generateResponse(msg);
      setAiMessages(prev => [...prev, { role: 'model', text: response }]);
    } finally {
      setIsAiLoading(false);
    }
  };

  // -------------------- CLUB MANAGEMENT --------------------
  const initCreateClub = () => {
    setEditingClub({ id: '', name: '', description: '', icon: 'Star', coverImage: '' });
    setIsEditing(false);
    setNewSubCatName('');
    setIsCoverUploading(false);
  };

  const initEditClub = (club: Club) => {
    setEditingClub({ ...club });
    setIsEditing(true);
    setNewSubCatName('');
    setIsCoverUploading(false);
  };

  const handleCoverImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingClub) return;

    setIsCoverUploading(true);
    try {
      const url = await uploadFileToStorage(file);
      setEditingClub(prev => prev ? { ...prev, coverImage: url } : null);
    } catch (error: any) {
      alert("Lỗi: " + error.message);
    } finally {
      setIsCoverUploading(false);
    }
  };

  const handleSaveClub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClub?.name) return;
    try {
      if (isEditing) await updateClub(editingClub);
      else await addClub({ ...editingClub, id: Date.now().toString() });
      setEditingClub(null);
    } catch (err: any) {
      alert("Lỗi: " + err.message);
    }
  };

  const handleDeleteClub = async (id: string) => {
    if (confirm("Xóa mục này?")) {
      await deleteClub(id);
      if (editingClub?.id === id) setEditingClub(null);
    }
  };

  const handleAddSubCategory = async () => {
    if (!editingClub || !newSubCatName.trim() || !isEditing) return;
    await addSubCategory({ id: Date.now().toString(), clubId: editingClub.id, name: newSubCatName.trim() });
    setNewSubCatName('');
  };

  const handleDeleteSubCategory = async (id: string) => {
    if (confirm("Xóa?")) await deleteSubCategory(id);
  };

  // -------------------- PREVIEW RENDER (GIỮ PREVIEW ĐẸP + CHẶN MẤT CLICK) --------------------
  const renderContentPreview = useCallback((post: Post, isFullView: boolean) => {
    let items: MediaItem[] = Array.isArray(post.mediaItems) ? post.mediaItems : [];
    if (items.length === 0 && post.mediaUrl) {
      items = [{
        url: post.mediaUrl,
        type: post.type === 'VIDEO' ? 'VIDEO' : (post.type === 'EMBED' ? 'EMBED' : (post.type === 'DOCUMENT' ? 'DOCUMENT' : 'IMAGE')) as any
      }];
    }
    if (items.length === 0) return null;

    // FULL VIEW (Modal)
    if (isFullView) {
      if (items[0].type === 'EMBED' as any) {
        return (
          <iframe
            src={items[0].url}
            className="w-full h-[80vh] border-none bg-white"
            allowFullScreen
            allow="autoplay; camera; microphone; fullscreen"
          />
        );
      }

      if (items[0].type === 'DOCUMENT' as any || post.type === 'DOCUMENT') {
        return (
          <iframe
            src={getDrivePreviewUrl(items[0].url)}
            className="w-full h-[85vh] border-none bg-white rounded-lg"
          />
        );
      }

      return (
        <div className="flex flex-col gap-6 w-full h-full overflow-y-auto p-4 bg-white dark:bg-black/90">
          {items.map((item, idx) => (
            <div key={idx} className="w-full flex flex-col items-center">
              {item.type === 'VIDEO' ? (
                <div className="w-full max-w-4xl">
                  <div className="aspect-video w-full bg-black rounded-lg overflow-hidden shadow-lg">
                    <iframe
                      src={getVideoEmbedUrl(item.url)}
                      className="w-full h-full"
                      allow="autoplay; encrypted-media; fullscreen"
                      allowFullScreen
                      frameBorder={0}
                    />
                  </div>

                  {(item.url.includes('drive.google.com') || item.url.includes('googleusercontent.com')) && (
                    <div className="text-center mt-2">
                      <a
                        href={getVideoViewUrl(item.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-sm text-indigo-500 hover:text-indigo-400 transition-colors"
                      >
                        <ExternalLink size={14} /> Nếu video lỗi (403), bấm vào đây
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <img
                  src={getImageUrl(item.url)}
                  className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-lg"
                  alt=""
                />
              )}
            </div>
          ))}
        </div>
      );
    }

    // DASHBOARD PREVIEW (KHÔNG CHẶN CLICK + đẹp)
    const renderMedia = (item: MediaItem) => {
      const thumbUrl = item.type === 'VIDEO' ? getThumbnailForVideo(item.url) : getImageUrl(item.url);

      return (
        <div className="relative w-full h-full pointer-events-none">
          {thumbUrl ? (
            <img src={thumbUrl} className="w-full h-full object-cover" alt="" />
          ) : (
            <div className="w-full h-full bg-slate-800 flex items-center justify-center text-white/50">
              <Video size={32} />
            </div>
          )}
          {item.type === 'VIDEO' && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30">
              <PlayCircle size={32} className="text-white/80" />
            </div>
          )}
        </div>
      );
    };

    const renderInner = () => {
      if (items[0].type === 'EMBED' as any) {
        return (
          <div className="w-full h-full bg-gray-100 dark:bg-slate-900">
            <iframe
              src={items[0].url}
              className="w-full h-full border-none opacity-80 pointer-events-none"
              scrolling="no"
              title="embed-preview"
            />
          </div>
        );
      }

      if (items[0].type === 'DOCUMENT' as any || post.type === 'DOCUMENT') {
        return (
          <div className="w-full h-full bg-gray-100 dark:bg-slate-800 flex flex-col items-center justify-center relative pointer-events-none">
            <img
              src={getImageUrl(items[0].url)}
              className="absolute inset-0 w-full h-full object-cover opacity-50 blur-[2px] scale-110"
              alt=""
            />
            <div className="z-10 bg-white dark:bg-black/50 p-4 rounded-2xl flex flex-col items-center shadow-lg border border-gray-200 dark:border-white/10 backdrop-blur-md">
              <FileText className="text-indigo-500 dark:text-indigo-400 mb-2" size={40} />
              <span className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">Tài liệu</span>
            </div>
          </div>
        );
      }

      const displayCount = items.length;
      if (displayCount === 1) return renderMedia(items[0]);

      if (displayCount === 2) {
        return (
          <div className="flex h-full w-full">
            <div className="w-1/2 h-full border-r border-white dark:border-slate-900">{renderMedia(items[0])}</div>
            <div className="w-1/2 h-full">{renderMedia(items[1])}</div>
          </div>
        );
      }

      return (
        <div className="flex h-full w-full">
          <div className="w-2/3 h-full border-r border-white dark:border-slate-900">{renderMedia(items[0])}</div>
          <div className="w-1/3 flex flex-col h-full">
            <div className="w-full h-1/2 border-b border-white dark:border-slate-900">{renderMedia(items[1])}</div>
            <div className="w-full h-1/2 relative">
              {renderMedia(items[2])}
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 font-bold text-xl text-white">
                +{displayCount - 3}
              </div>
            </div>
          </div>
        </div>
      );
    };

    return (
      <div
        className="w-full h-64 relative cursor-pointer group"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setViewPost(post); }}
      >
        {renderInner()}
        <div className="absolute inset-0 bg-transparent z-20 hover:bg-black/5 transition-colors flex items-center justify-center">
          <div className="bg-black/50 text-white px-3 py-1 rounded-full text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 pointer-events-none">
            <Eye size={12} /> Xem chi tiết
          </div>
        </div>
      </div>
    );
  }, [setViewPost]);

  // -------------------- UI HELPERS --------------------
  const openPostDetail = (post: Post) => setViewPost(post);

  // -------------------- RENDER --------------------
  return (
    <div className="flex h-screen bg-gray-50 dark:bg-slate-900 overflow-hidden text-gray-900 dark:text-white font-sans transition-colors duration-300">
      {/* SIDEBAR */}
      <aside className={`${isSidebarOpen ? 'w-64' : 'w-0 md:w-20'} bg-white dark:bg-slate-800 border-r border-gray-200 dark:border-white/5 transition-all duration-300 flex flex-col z-20 absolute md:relative h-full`}>
        <div className="p-4 flex items-center gap-3 border-b border-gray-100 dark:border-white/5 h-16">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center shrink-0">
            <Icons.School size={20} className="text-white" />
          </div>
          <span className={`font-bold text-lg leading-tight transition-all ${!isSidebarOpen && 'md:hidden'}`}>The English Sparks Club</span>
        </div>

        <div className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
          <button
            onClick={() => { setSelectedClubId(null); setSelectedSubCategoryId(null); if (window.innerWidth < 768) setSidebarOpen(false); }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${selectedClubId === null ? 'bg-primary text-white' : 'text-gray-600 dark:text-white/60 hover:bg-gray-100 dark:hover:bg-white/5 hover:text-primary dark:hover:text-white'}`}
          >
            <Icons.LayoutGrid size={20} className="shrink-0" />
            <span className={`${!isSidebarOpen && 'md:hidden'}`}>Tổng quan</span>
          </button>

          <div className="mt-4 mb-2 px-3 text-xs font-bold text-gray-400 dark:text-white/30 uppercase">
            <span>Danh mục</span>
          </div>

          {clubs.map(club => (
            <div key={club.id} className="mb-1">
              <button
                onClick={() => { setSelectedClubId(club.id); setSelectedSubCategoryId(null); if (window.innerWidth < 768) setSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${selectedClubId === club.id ? 'bg-indigo-50 dark:bg-white/10 text-primary dark:text-white border border-indigo-100 dark:border-white/10' : 'text-gray-600 dark:text-white/60 hover:bg-gray-100 dark:hover:bg-white/5 hover:text-primary dark:hover:text-white'}`}
              >
                <ClubIcon name={club.icon} className="shrink-0 w-5 h-5" />
                <span className={`truncate text-sm flex-1 text-left ${!isSidebarOpen && 'md:hidden'}`}>{club.name}</span>
                {selectedClubId === club.id && isSidebarOpen && <ChevronRight size={14} className="text-gray-400 dark:text-white/30" />}
              </button>

              {selectedClubId === club.id && isSidebarOpen && (
                <div className="ml-4 pl-3 border-l border-gray-200 dark:border-white/10 mt-1 space-y-1 animate-fade-in">
                  {subCategories.filter(s => s.clubId === club.id).map(sub => (
                    <button
                      key={sub.id}
                      onClick={() => setSelectedSubCategoryId(sub.id)}
                      className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors ${selectedSubCategoryId === sub.id ? 'text-primary bg-indigo-50 dark:bg-primary/10 font-bold' : 'text-gray-500 dark:text-white/50 hover:text-primary dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5'}`}
                    >
                      <div className={`w-1.5 h-1.5 rounded-full ${selectedSubCategoryId === sub.id ? 'bg-primary' : 'bg-gray-300 dark:bg-white/20'}`} />
                      <span className="truncate">{sub.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-gray-100 dark:border-white/5 space-y-2">
          {user.role === 'ADMIN' && (
            <button
              onClick={() => { setShowManageClubs(true); initCreateClub(); }}
              className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400 hover:text-emerald-500 dark:hover:text-emerald-300 w-full px-2 py-2 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors"
            >
              <LayoutTemplate size={20} className="shrink-0" />
              <span className={`${!isSidebarOpen && 'md:hidden'}`}>Quản lý hệ thống</span>
            </button>
          )}

          <button
            onClick={handleLogout}
            className="flex items-center gap-3 text-rose-600 dark:text-rose-400 hover:text-rose-500 dark:hover:text-rose-300 w-full px-2 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
          >
            <LogOut size={20} className="shrink-0" />
            <span className={`${!isSidebarOpen && 'md:hidden'}`}>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* MAIN */}
      <main className="flex-1 flex flex-col relative w-full">
        <header className="h-16 bg-white/80 dark:bg-slate-800/50 backdrop-blur-md border-b border-gray-200 dark:border-white/5 flex items-center justify-between px-4 sticky top-0 z-10 transition-colors duration-300">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(!isSidebarOpen)} className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg">
              <Menu size={20} />
            </button>

            <div className="flex flex-col">
              <h2 className="text-lg font-medium truncate">
                {selectedClubId ? clubs.find(c => c.id === selectedClubId)?.name : 'Tất cả hoạt động'}
              </h2>
              {selectedSubCategoryId && (
                <span className="text-xs text-primary flex items-center gap-1">
                  <ChevronRight size={10} /> {subCategories.find(s => s.id === selectedSubCategoryId)?.name}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={toggleTheme} className="p-2 text-gray-500 dark:text-white/60 hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg transition-colors">
              {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
            </button>

            <button
              onClick={() => setShowAI(!showAI)}
              className="p-2 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-lg hover:opacity-90 transition-opacity flex items-center gap-2 text-white"
            >
              <Sparkles size={18} />
              <span className="hidden md:inline text-xs font-bold">English Sparks AI</span>
            </button>

            {user.role !== 'GUEST' && (
              <button
                onClick={() => { resetUploadForm(); setShowUploadModal(true); }}
                className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                <Plus size={18} />
                <span className="hidden sm:inline">Đăng bài</span>
              </button>
            )}

            <div className="relative">
              <button onClick={() => setShowProfileMenu(!showProfileMenu)} className="focus:outline-none">
                <img src={user.avatar} alt={user.name} className="w-10 h-10 rounded-full border-2 border-white/20 hover:border-indigo-500 transition-colors" />
              </button>

              {showProfileMenu && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setShowProfileMenu(false)} />

                  <div className="absolute right-0 mt-3 w-72 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-white/10 p-5 z-40 animate-fade-in">
                    <div className="flex flex-col items-center">
                      <div className="relative mb-3 group">
                        <img src={user.avatar} className="w-20 h-20 rounded-full border-4 border-indigo-50 dark:border-white/5 object-cover" alt="" />

                        {user.role !== 'GUEST' && (
                          <>
                            <label htmlFor="avatar-upload" className="absolute bottom-0 right-0 bg-white dark:bg-slate-700 p-1.5 rounded-full border border-gray-100 dark:border-white/10 shadow-md cursor-pointer hover:bg-gray-100 dark:hover:bg-slate-600 transition-colors">
                              {isAvatarUploading ? (
                                <div className="w-3.5 h-3.5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Camera size={14} className="text-gray-600 dark:text-white" />
                              )}
                            </label>
                            <input id="avatar-upload" type="file" hidden accept="image/*" onChange={handleAvatarChange} disabled={isAvatarUploading} />
                          </>
                        )}
                      </div>

                      <h3 className="font-bold text-lg text-gray-900 dark:text-white text-center">{user.name}</h3>
                      <p className="text-sm text-gray-500 dark:text-white/60 mb-3 text-center break-all">{user.email}</p>

                      <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-4 flex items-center gap-1 ${user.role === 'ADMIN'
                        ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400'
                        : user.role === 'TEACHER'
                          ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400'
                          : 'bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-white/70'
                        }`}
                      >
                        {getRoleIcon(user.role)} {getRoleLabel(user.role)}
                      </span>

                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors text-sm font-bold border border-rose-100 dark:border-rose-500/20"
                      >
                        <LogOut size={16} /> Đăng xuất
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* POSTS GRID */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-gray-50 dark:bg-[#0f172a] transition-colors duration-300">
          <div className="columns-1 md:columns-2 lg:columns-3 xl:columns-4 gap-6 space-y-6">
            {filteredPosts.map(post => (
              <div
                key={post.id}
                className="break-inside-avoid bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/5 rounded-2xl overflow-hidden hover:border-primary/50 dark:hover:border-white/20 transition-all hover:-translate-y-1 group shadow-sm dark:shadow-none relative"
              >
                {/* HEADER (KHÔNG CLICK MỞ POST - tránh nhảy khi bấm nút) */}
                <div className="p-4 flex items-center gap-3 z-30 relative pointer-events-auto">
                  <img src={post.authorAvatar} className="w-8 h-8 rounded-full object-cover" alt="" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{post.authorName}</p>
                    <p className="text-xs text-gray-500 dark:text-white/40">{new Date(post.createdAt).toLocaleDateString('vi-VN')}</p>
                  </div>

                  <div className="flex gap-1">
                    {(user.role === 'ADMIN' || user.id === post.userId) && (
                      <>
                        <button
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); initEditPost(post); }}
                          className="text-gray-400 hover:text-sky-500 dark:text-white/20 dark:hover:text-sky-400 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDeletePost(post.id); }}
                          className="text-gray-400 hover:text-rose-500 dark:text-white/20 dark:hover:text-rose-400 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* PREVIEW (Click mở post) */}
                {renderContentPreview(post, false)}

                {/* BODY (Click mở post) */}
                <div className="p-4 cursor-pointer" onClick={() => openPostDetail(post)}>
                  <h3 className="font-bold text-lg mb-2 text-gray-900 dark:text-white">{post.title}</h3>
                  <p className="text-sm text-gray-600 dark:text-white/70 line-clamp-3">{post.content}</p>

                  {/* FOOTER BUTTONS */}
                  <div className="mt-4 flex flex-wrap items-center gap-3 relative z-30 pointer-events-auto">
                    <button
                      onClick={(e) => handleLikePost(post, e)}
                      className={`flex items-center gap-1 text-xs font-bold transition-colors ${(post.likedBy || []).includes(user.id)
                        ? "text-rose-500"
                        : "text-gray-500 hover:text-rose-500 dark:text-white/50 dark:hover:text-rose-400"
                        }`}
                    >
                      <Heart size={16} className={(post.likedBy || []).includes(user.id) ? "fill-rose-500" : ""} />
                      {post.likes > 0 ? post.likes : "Thả tim"}
                    </button>

                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); openPostDetail(post); }}
                      className="flex items-center gap-1 text-xs font-bold text-gray-500 dark:text-white/50 hover:text-indigo-500"
                    >
                      <MessageCircle size={16} /> {post.commentCount ? post.commentCount : "Bình luận"}
                    </button>

                    <div className="flex-1" />

                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); openPostDetail(post); }}
                      className="flex items-center gap-1 text-xs font-bold text-indigo-500 hover:underline cursor-pointer bg-indigo-50 dark:bg-indigo-900/30 px-2 py-1 rounded"
                    >
                      <Eye size={16} /> Xem chi tiết
                    </button>
                  </div>

                  <div className="mt-3 pt-3 border-t border-gray-100 dark:border-white/5 flex gap-2">
                    <span className={`text-[10px] px-2 py-1 rounded-full uppercase font-bold tracking-wider ${post.type === 'VIDEO'
                      ? 'bg-rose-50 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400'
                      : post.type === 'EMBED'
                        ? 'bg-orange-50 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400'
                        : post.type === 'DOCUMENT'
                          ? 'bg-indigo-50 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400'
                          : 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {post.type === 'MIXED' ? 'Album' : (post.type === 'EMBED' ? 'WEBSITE' : (post.type === 'DOCUMENT' ? 'TÀI LIỆU' : post.type))}
                    </span>
                    <span className="text-xs text-gray-400 dark:text-white/30 truncate max-w-[100px]">
                      {clubs.find(c => c.id === post.clubId)?.name}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {filteredPosts.length === 0 && (
            <div className="text-center py-20">
              <div className="w-20 h-20 bg-gray-100 dark:bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="text-gray-400 dark:text-white/20" size={40} />
              </div>
              <h3 className="text-xl font-bold text-gray-500 dark:text-white/50">Chưa có bài đăng nào</h3>
            </div>
          )}
        </div>

        {/* AI PANEL */}
        {showAI && (
          <div className="absolute top-16 bottom-0 right-0 w-full md:w-96 bg-white dark:bg-slate-800 border-l border-gray-200 dark:border-white/10 shadow-2xl z-30 flex flex-col animate-fade-in">
            <div className="p-4 border-b border-gray-200 dark:border-white/5 flex justify-between items-center bg-indigo-50 dark:bg-indigo-900/20">
              <h3 className="font-bold flex items-center gap-2 text-gray-900 dark:text-white">
                <Bot size={20} className="text-indigo-500 dark:text-indigo-400" /> Trợ lý Chuyên môn
              </h3>
              <button onClick={() => setShowAI(false)} className="hover:bg-gray-200 dark:hover:bg-white/10 p-1 rounded text-gray-500 dark:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {aiMessages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] p-3 rounded-2xl text-sm ${msg.role === 'user' ? 'bg-primary text-white' : 'bg-gray-100 dark:bg-white/10 text-gray-800 dark:text-white/80'}`}>
                    {msg.text}
                  </div>
                </div>
              ))}
              {isAiLoading && <div className="text-gray-400 dark:text-white/30 text-xs italic">AI đang suy nghĩ...</div>}
            </div>

            <form onSubmit={handleAiSubmit} className="p-3 border-t border-gray-200 dark:border-white/5 bg-gray-50 dark:bg-black/20">
              <input
                value={aiInput}
                onChange={e => setAiInput(e.target.value)}
                placeholder="Nhập câu hỏi chuyên môn..."
                className="w-full bg-white dark:bg-white/5 border border-gray-300 dark:border-white/10 rounded-xl px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
            </form>
          </div>
        )}
      </main>

      {/* UPLOAD MODAL */}
      {showUploadModal && (
        <div className="fixed inset-0 z-[100] bg-black/50 dark:bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-white/10 w-full max-w-lg rounded-2xl shadow-2xl p-6 animate-fade-in max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">{editingPostId ? 'Chỉnh sửa bài viết' : 'Đăng bài mới'}</h3>
              <button onClick={resetUploadForm} className="hover:bg-gray-100 dark:hover:bg-white/10 p-2 rounded-full text-gray-500 dark:text-white">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSavePost} className="space-y-4">
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-gray-500 dark:text-white/50 mb-1">Chuyên mục</label>
                  <select
                    value={targetClubId}
                    onChange={e => { setTargetClubId(e.target.value); setTargetSubCategoryId(''); }}
                    className="w-full bg-gray-50 dark:bg-black/20 border border-gray-300 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white focus:outline-none text-sm"
                  >
                    {clubs.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>

                {targetClubId && subCategories.some(s => s.clubId === targetClubId) && (
                  <div className="flex-1">
                    <label className="block text-xs font-medium text-gray-500 dark:text-white/50 mb-1">Chi tiết</label>
                    <select
                      value={targetSubCategoryId}
                      onChange={e => setTargetSubCategoryId(e.target.value)}
                      className="w-full bg-gray-50 dark:bg-black/20 border border-gray-300 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white focus:outline-none text-sm"
                    >
                      <option value="">-- Chung --</option>
                      {subCategories.filter(s => s.clubId === targetClubId).map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-white/50 mb-1">Tiêu đề</label>
                <input
                  required
                  value={newPostTitle}
                  onChange={e => setNewPostTitle(e.target.value)}
                  placeholder="Nhập tiêu đề bài viết..."
                  className="w-full bg-gray-50 dark:bg-black/20 border border-gray-300 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-white/50 mb-1">Nội dung</label>
                <textarea
                  required
                  value={newPostContent}
                  onChange={e => setNewPostContent(e.target.value)}
                  rows={4}
                  placeholder="Viết nội dung vào đây..."
                  className="w-full bg-gray-50 dark:bg-black/20 border border-gray-300 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white focus:outline-none resize-none"
                />
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-medium text-gray-500 dark:text-white/50">Đính kèm</label>

                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <LinkIcon size={16} className="text-gray-400" />
                  </div>
                  <input
                    value={linkInput}
                    onChange={e => setLinkInput(e.target.value)}
                    placeholder="Dán đường dẫn vào đây..."
                    className="w-full bg-white dark:bg-black/20 border border-gray-300 dark:border-white/10 rounded-xl pl-10 pr-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 mb-2"
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddLink('AUTO')}
                    className="flex-1 bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/20 text-gray-900 dark:text-white py-2 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 border border-transparent hover:border-gray-300 dark:hover:border-white/30"
                  >
                    <MonitorPlay size={16} className="text-indigo-500" /> Thêm Video/Ảnh
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddLink('EMBED')}
                    className="flex-1 bg-orange-50 dark:bg-orange-900/20 hover:bg-orange-100 dark:hover:bg-orange-900/40 text-orange-700 dark:text-orange-400 py-2 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 border border-orange-200 dark:border-orange-500/30"
                  >
                    <Globe size={16} /> Nhúng Web (Embed)
                  </button>
                </div>

                <div className="relative my-2">
                  <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-200 dark:border-white/10" /></div>
                  <div className="relative flex justify-center text-xs">
                    <span className="px-2 bg-white dark:bg-slate-800 text-gray-500">Hoặc</span>
                  </div>
                </div>

                <div className="flex justify-center">
                  <input
                    type="file"
                    id="file-upload"
                    className="hidden"
                    multiple
                    accept="image/*,video/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt"
                    onChange={handleAddFiles}
                  />
                  <label
                    htmlFor="file-upload"
                    className="cursor-pointer w-full bg-white dark:bg-black/20 border border-dashed border-gray-300 dark:border-white/20 hover:border-indigo-500 dark:hover:border-indigo-400 rounded-xl py-3 flex flex-col items-center justify-center text-gray-500 dark:text-white/60 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                  >
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <Paperclip size={16} /> Tải file từ máy tính
                    </div>
                    <span className="text-[10px] mt-1 opacity-70">Word, Excel, PDF, Ảnh, Video...</span>
                  </label>
                </div>

                {(existingItems.length > 0 || pendingItems.length > 0) && (
                  <div className="grid grid-cols-4 gap-2 mt-2">
                    {existingItems.map((item, idx) => (
                      <div key={`old-${idx}`} className="relative aspect-square rounded-lg overflow-hidden border border-gray-200 dark:border-white/10 group bg-gray-50 dark:bg-black/50">
                        {item.type === 'IMAGE' ? (
                          <img src={getImageUrl(item.url)} className="w-full h-full object-cover" alt="" />
                        ) : item.type === 'DOCUMENT' ? (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-blue-50 text-blue-500">
                            <FileText size={24} /><span className="text-[10px] mt-1">Doc</span>
                          </div>
                        ) : item.type === 'EMBED' ? (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-orange-50 text-orange-500">
                            <Globe size={24} /><span className="text-[10px] mt-1">Web</span>
                          </div>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Video size={20} className="text-gray-400 dark:text-white" />
                          </div>
                        )}

                        <button type="button" onClick={() => removeExistingItem(idx)} className="absolute top-1 right-1 p-1 bg-rose-500 rounded-full text-white z-10">
                          <X size={12} />
                        </button>
                      </div>
                    ))}

                    {pendingItems.map((item, idx) => (
                      <div key={`new-${idx}`} className="relative aspect-square rounded-lg overflow-hidden border border-emerald-500/50 group bg-gray-50 dark:bg-black/50">
                        {item.type === 'FILE' && item.preview ? (
                          <img src={item.preview} className="w-full h-full object-cover" alt="" />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-xs text-center p-1 text-gray-500 dark:text-white/70">
                            {item.type === 'LINK'
                              ? (item.mediaType === 'VIDEO' ? <Video size={20} /> : item.mediaType === 'EMBED' ? <Globe size={20} /> : <ImageIcon size={20} />)
                              : item.mediaType === 'DOCUMENT' ? <FileText size={24} className="text-blue-500" /> : <Video size={20} />
                            }
                            {item.type === 'LINK' && <span className="text-[9px] mt-1 truncate w-full px-1">{item.mediaType}</span>}
                            {item.type === 'FILE' && <span className="text-[9px] mt-1 truncate w-full px-1">{item.file.name}</span>}
                          </div>
                        )}

                        <button type="button" onClick={() => removePendingItem(idx)} className="absolute top-1 right-1 p-1 bg-rose-500 rounded-full text-white z-10">
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isUploading}
                className="w-full bg-primary hover:bg-primary/90 disabled:bg-gray-200 dark:disabled:bg-white/10 disabled:text-gray-400 dark:disabled:text-white/30 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2 mt-4"
              >
                {isUploading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    {editingPostId ? 'Đang cập nhật...' : 'Đang đăng...'}
                  </>
                ) : (
                  editingPostId ? "Lưu thay đổi" : "Đăng ngay"
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MANAGE CLUBS MODAL (GIỮ NGUYÊN, chỉ chặn click nền) */}
      {showManageClubs && (
        <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/90 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowManageClubs(false)}>
          <div className="w-full max-w-4xl h-[80vh] bg-white dark:bg-slate-800 rounded-2xl border border-gray-200 dark:border-white/10 flex overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="w-1/3 border-r border-gray-200 dark:border-white/10 flex flex-col bg-gray-50 dark:bg-slate-900/50">
              <div className="p-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center">
                <h3 className="font-bold text-gray-900 dark:text-white">Danh sách Mục</h3>
                <button onClick={() => initCreateClub()} className="bg-primary/10 text-primary p-1.5 rounded-lg hover:bg-primary/20">
                  <Plus size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {clubs.map(club => (
                  <div
                    key={club.id}
                    onClick={() => initEditClub(club)}
                    className={`p-3 rounded-xl cursor-pointer flex items-center gap-3 transition-colors ${editingClub?.id === club.id ? 'bg-primary text-white' : 'text-gray-700 dark:text-white hover:bg-gray-200 dark:hover:bg-white/5'}`}
                  >
                    <ClubIcon name={club.icon} className="w-5 h-5 opacity-70" />
                    <div className="flex-1 min-w-0"><p className="font-medium text-sm truncate">{club.name}</p></div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex-1 flex flex-col bg-white dark:bg-slate-800">
              <div className="p-4 border-b border-gray-200 dark:border-white/10 flex justify-between items-center">
                <h3 className="font-bold text-lg text-gray-900 dark:text-white">{isEditing ? 'Chỉnh sửa' : 'Thêm mới'}</h3>
                <button onClick={() => setShowManageClubs(false)} className="hover:bg-gray-100 dark:hover:bg-white/10 p-2 rounded-full text-gray-500 dark:text-white">
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6">
                {editingClub ? (
                  <form onSubmit={handleSaveClub} className="space-y-5">
                    <div className="space-y-5 border-b border-gray-200 dark:border-white/10 pb-6">
                      <div>
                        <label className="block text-xs font-medium text-gray-500 dark:text-white/50 mb-1">Tên Mục / CLB</label>
                        <input
                          required
                          value={editingClub.name}
                          onChange={e => setEditingClub({ ...editingClub, name: e.target.value })}
                          className="w-full bg-gray-50 dark:bg-black/20 border border-gray-300 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-500 dark:text-white/50 mb-1">Mô tả ngắn</label>
                        <textarea
                          value={editingClub.description}
                          onChange={e => setEditingClub({ ...editingClub, description: e.target.value })}
                          className="w-full bg-gray-50 dark:bg-black/20 border border-gray-300 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white focus:outline-none"
                          rows={3}
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-500 dark:text-white/50 mb-1">Biểu tượng</label>
                        <div className="grid grid-cols-7 gap-2">
                          {AVAILABLE_ICONS.map(icon => (
                            <button
                              type="button"
                              key={icon}
                              onClick={() => setEditingClub({ ...editingClub, icon })}
                              className={`p-2 rounded-lg flex items-center justify-center transition-all ${editingClub.icon === icon ? 'bg-primary text-white scale-110 shadow-lg' : 'bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-white/40 hover:bg-gray-200 dark:hover:bg-white/10'}`}
                            >
                              <ClubIcon name={icon} className="w-5 h-5" />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-500 dark:text-white/50 mb-1">Ảnh bìa</label>
                        <div className="relative w-full h-40 bg-gray-50 dark:bg-black/20 border-2 border-dashed border-gray-300 dark:border-white/10 rounded-xl flex flex-col items-center justify-center overflow-hidden group hover:border-primary/50 transition-colors">
                          {editingClub.coverImage ? (
                            <>
                              <img src={getImageUrl(editingClub.coverImage)} className="w-full h-full object-cover" alt="" />
                              <button
                                type="button"
                                onClick={(e) => { e.preventDefault(); setEditingClub({ ...editingClub, coverImage: '' }); }}
                                className="absolute top-2 right-2 p-1.5 bg-rose-500/80 hover:bg-rose-600 rounded-full text-white z-10 transition-colors"
                              >
                                <X size={14} />
                              </button>
                            </>
                          ) : (
                            <div className="flex flex-col items-center text-gray-400 dark:text-white/30">
                              {isCoverUploading ? (
                                <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full mb-2" />
                              ) : (
                                <ImageIcon size={32} className="mb-2 opacity-50" />
                              )}
                              <span className="text-xs font-medium">{isCoverUploading ? 'Đang tải...' : 'Chọn ảnh'}</span>
                            </div>
                          )}

                          <input type="file" accept="image/*" disabled={isCoverUploading} onChange={handleCoverImageUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed" />
                        </div>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="space-y-3">
                        <label className="block text-xs font-medium text-gray-500 dark:text-white/50 uppercase tracking-wider">Danh mục con</label>

                        <div className="flex gap-2 mb-3">
                          <input
                            value={newSubCatName}
                            onChange={e => setNewSubCatName(e.target.value)}
                            placeholder="VD: Tháng 1..."
                            className="flex-1 bg-gray-50 dark:bg-black/20 border border-gray-300 dark:border-white/10 rounded-lg px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleAddSubCategory}
                            disabled={!newSubCatName.trim()}
                            className="bg-gray-200 dark:bg-white/10 hover:bg-primary hover:text-white px-3 py-2 rounded-lg text-sm text-gray-700 dark:text-white transition-colors disabled:opacity-50"
                          >
                            Thêm
                          </button>
                        </div>

                        <div className="bg-gray-50 dark:bg-black/20 rounded-xl overflow-hidden border border-gray-200 dark:border-white/5">
                          {subCategories.filter(s => s.clubId === editingClub.id).length === 0 ? (
                            <p className="p-3 text-xs text-gray-400 dark:text-white/30 text-center">Trống</p>
                          ) : (
                            <div className="divide-y divide-gray-200 dark:divide-white/5">
                              {subCategories.filter(s => s.clubId === editingClub.id).map(sub => (
                                <div key={sub.id} className="p-3 flex justify-between items-center group">
                                  <span className="text-sm text-gray-700 dark:text-white">{sub.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSubCategory(sub.id)}
                                    className="text-gray-400 hover:text-rose-500 dark:text-white/20 dark:hover:text-rose-400 p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-3 pt-4">
                      <button type="submit" disabled={isCoverUploading} className="flex-1 bg-primary hover:bg-primary/90 disabled:opacity-50 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2">
                        <Save size={18} /> Lưu
                      </button>

                      {isEditing && (
                        <button
                          type="button"
                          onClick={() => handleDeleteClub(editingClub.id)}
                          className="px-4 border border-rose-300 dark:border-rose-500/50 text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl"
                        >
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>
                  </form>
                ) : (
                  <div className="h-full flex items-center justify-center text-gray-400 dark:text-white/30">
                    Chọn mục để sửa hoặc nhấn + để thêm
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POST DETAIL MODAL (FIX: bình luận không bị thoát) */}
      {viewPost && (
        <div
          className="fixed inset-0 z-[100] bg-black/90 dark:bg-black/95 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setViewPost(null)} // click nền đen để đóng
        >
          <div
            className="w-full max-w-6xl h-[95vh] bg-white dark:bg-slate-800 rounded-2xl flex flex-col md:flex-row overflow-hidden border border-gray-200 dark:border-white/10 relative"
            onClick={(e) => e.stopPropagation()} // ⭐ CHẶN CLICK (quan trọng)
          >
            <button onClick={() => setViewPost(null)} className="absolute top-4 right-4 z-20 bg-black/50 hover:bg-black/70 p-2 rounded-full text-white">
              <X size={24} />
            </button>

            <div className="w-full md:w-2/3 bg-black flex items-center justify-center overflow-hidden relative">
              {renderContentPreview(viewPost, true)}
            </div>

            <div className="w-full md:w-1/3 bg-white dark:bg-slate-800 flex flex-col border-l border-gray-200 dark:border-white/5">
              <div className="p-6 border-b border-gray-200 dark:border-white/5">
                <div className="flex items-center gap-3 mb-4">
                  <img src={viewPost.authorAvatar} className="w-10 h-10 rounded-full" alt="" />
                  <div>
                    <p className="font-bold text-gray-900 dark:text-white">{viewPost.authorName}</p>
                    <p className="text-xs text-gray-500 dark:text-white/50">{new Date(viewPost.createdAt).toLocaleDateString('vi-VN')}</p>
                  </div>
                </div>

                <h2 className="text-xl font-bold mb-2 text-gray-900 dark:text-white">{viewPost.title}</h2>
                <div className="max-h-32 overflow-y-auto">
                  <p className="text-gray-700 dark:text-white/80 leading-relaxed whitespace-pre-wrap">{viewPost.content}</p>
                </div>

                <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-100 dark:border-white/5">
                  <button
                    onClick={(e) => handleLikePost(viewPost, e)}
                    className={`flex items-center gap-2 font-bold transition-colors ${(viewPost.likedBy || []).includes(user.id) ? "text-rose-500" : "text-gray-600 hover:text-rose-500 dark:text-white/60 dark:hover:text-rose-400"}`}
                  >
                    <Heart size={16} className={(viewPost.likedBy || []).includes(user.id) ? "fill-rose-500" : ""} /> {viewPost.likes || 0}
                  </button>

                  <div className="flex items-center gap-2 font-bold text-gray-600 dark:text-white/60">
                    <MessageCircle size={16} /> {postComments.length}
                  </div>

                  <div className="flex-1" />

                  {(user.role === 'ADMIN' || user.id === viewPost.userId) && (
                    <div className="flex gap-2">
                      <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); initEditPost(viewPost); setViewPost(null); }} className="text-gray-400 hover:text-sky-500 dark:text-white/20 dark:hover:text-sky-400">
                        <Edit2 size={20} />
                      </button>
                      <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDeletePost(viewPost.id); }} className="text-gray-400 hover:text-rose-500 dark:text-white/20 dark:hover:text-rose-400">
                        <Trash2 size={20} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-50 dark:bg-black/20">
                {postComments.length === 0 ? (
                  <div className="text-center text-gray-400 dark:text-white/30 text-sm py-4">Chưa có bình luận nào. Hãy là người đầu tiên!</div>
                ) : (
                  postComments.map(comment => (
                    <div key={comment.id} className="flex gap-3">
                      <img src={`https://ui-avatars.com/api/?name=${encodeURIComponent(comment.userName)}&background=random`} className="w-8 h-8 rounded-full" alt="" />
                      <div className="flex-1">
                        <div className="bg-white dark:bg-white/10 p-3 rounded-2xl rounded-tl-none">
                          <p className="font-bold text-xs text-gray-900 dark:text-white mb-1">{comment.userName}</p>
                          <p className="text-sm text-gray-700 dark:text-white/90">{comment.content}</p>
                        </div>
                        <p className="text-[10px] text-gray-400 dark:text-white/30 mt-1 ml-1">
                          {new Date(comment.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {user.role !== 'GUEST' ? (
                <form onSubmit={handleSendComment} className="p-4 border-t border-gray-200 dark:border-white/10 bg-white dark:bg-slate-800 flex gap-2">
                  <input
                    value={newComment}
                    onChange={e => setNewComment(e.target.value)}
                    placeholder="Viết bình luận..."
                    className="flex-1 bg-gray-100 dark:bg-black/20 border-none rounded-full px-4 py-2 text-sm focus:ring-2 focus:ring-primary outline-none text-gray-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={!newComment.trim() || isSendingComment}
                    className="p-2 bg-primary hover:bg-primary/90 text-white rounded-full disabled:opacity-50 transition-colors"
                  >
                    <Send size={18} />
                  </button>
                </form>
              ) : (
                <div className="p-4 text-center text-xs text-gray-500 border-t border-gray-100 dark:border-white/5 dark:text-white/40 flex items-center justify-center gap-2">
                  <Lock size={14} /> Chế độ khách: Chỉ xem và thả tim
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
