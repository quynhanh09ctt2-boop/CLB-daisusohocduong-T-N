import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const apiKey = process.env.GEMINI_API_KEY;

const DATA_DIR = path.resolve(__dirname, '.data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const STORE_FILE = path.join(DATA_DIR, 'club_store.json');

interface ClubRecord {
  id: string;
  name: string;
  description: string;
  icon: string;
  coverImage: string;
  managerEmail?: string;
}

interface SubCategoryRecord {
  id: string;
  clubId: string;
  name: string;
}

interface PostRecord {
  id: string;
  clubId: string;
  subCategoryId?: string;
  userId: string;
  authorName: string;
  authorAvatar: string;
  type: 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'LINK' | 'MIXED' | 'EMBED';
  title: string;
  content: string;
  mediaUrl?: string;
  mediaItems?: { url: string; type: 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'EMBED' }[];
  createdAt: number;
  likes: number;
  likedBy?: string[];
  commentCount?: number;
}

interface CommentRecord {
  id: string;
  postId: string;
  userId: string;
  userName: string;
  content: string;
  createdAt: number;
}

interface UserProfileRecord {
  id: string;
  email: string;
  name: string;
  avatar: string;
  role: 'ADMIN' | 'TEACHER' | 'MEMBER' | 'GUEST';
  className?: string;
  birthDate?: string;
  updatedAt: number;
}

interface SyncStore {
  version: number;
  clubs: ClubRecord[];
  subCategories: SubCategoryRecord[];
  posts: PostRecord[];
  comments: Record<string, CommentRecord[]>;
  profiles: Record<string, UserProfileRecord>;
}

const DEFAULT_CLUBS: ClubRecord[] = [
  { id: '1', name: 'Tin tức - Sự kiện', description: 'Cập nhật tin tức mới nhất', icon: 'Flag', coverImage: '' },
  { id: '2', name: 'Nhiệm vụ', description: 'Giáo viên giao nhiệm vụ', icon: 'Rocket', coverImage: '' },
  { id: '3', name: 'Góc truyền cảm hứng', description: 'Học sinh chia sẻ thông tin', icon: 'Heart', coverImage: '' },
  { id: '4', name: 'Góc đồng đội', description: 'Sản phẩm nhóm', icon: 'Star', coverImage: '' },
  { id: '5', name: 'Học liệu dùng chung', description: 'Học liệu dùng chung', icon: 'BookOpen', coverImage: '' },
  { id: '6', name: 'Sản phẩm cá nhân', description: 'Sản phẩm cá nhân', icon: 'Palette', coverImage: '' },
];

const emailToUserId = (email: string): string =>
  email.toLowerCase().trim().replace(/[^a-z0-9]/g, '');

const deriveRoleForEmail = (email: string): 'ADMIN' | 'TEACHER' | 'MEMBER' => {
  const normalized = email.toLowerCase().trim();
  if (
    normalized.includes('admin') ||
    normalized === 'hieutruong@tdn.edu.vn' ||
    normalized === 'hieutruong@tvd.edu.vn'
  ) {
    return 'ADMIN';
  }
  if (
    normalized.endsWith('@tdn.edu.vn') ||
    normalized.endsWith('@tvd.edu.vn') ||
    normalized.includes('gv')
  ) {
    return 'TEACHER';
  }
  return 'MEMBER';
};

const defaultAvatarForName = (name: string): string =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'User')}&background=0284c7&color=fff`;

function loadInitialStore(): SyncStore {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      return {
        version: typeof parsed.version === 'number' ? parsed.version : 1,
        clubs: Array.isArray(parsed.clubs) && parsed.clubs.length > 0 ? parsed.clubs : [...DEFAULT_CLUBS],
        subCategories: Array.isArray(parsed.subCategories) ? parsed.subCategories : [],
        posts: Array.isArray(parsed.posts) ? parsed.posts : [],
        comments: parsed.comments && typeof parsed.comments === 'object' ? parsed.comments : {},
        profiles: parsed.profiles && typeof parsed.profiles === 'object' ? parsed.profiles : {},
      };
    }
  } catch (err) {
    console.warn('Could not read store file, creating fresh store:', err);
  }

  return {
    version: 1,
    clubs: [...DEFAULT_CLUBS],
    subCategories: [],
    posts: [],
    comments: {},
    profiles: {},
  };
}

const store: SyncStore = loadInitialStore();
let writeChain: Promise<void> = Promise.resolve();

function persistStore(): Promise<void> {
  const snapshot = JSON.stringify(store);
  writeChain = writeChain
    .then(async () => {
      await fsp.mkdir(DATA_DIR, { recursive: true });
      const tmpFile = `${STORE_FILE}.${Date.now()}.tmp`;
      await fsp.writeFile(tmpFile, snapshot, 'utf8');
      await fsp.rename(tmpFile, STORE_FILE);
    })
    .catch((err) => {
      console.error('Failed to persist store:', err);
    });
  return writeChain;
}

const sseClients = new Set<express.Response>();

function broadcastSync(scope: string, extra?: Record<string, unknown>) {
  store.version += 1;
  void persistStore();

  const payload = JSON.stringify({
    type: 'sync',
    scope,
    version: store.version,
    ...extra,
  });

  for (const client of sseClients) {
    try {
      client.write(`event: sync\ndata: ${payload}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}

function getHydratedPosts(): PostRecord[] {
  const profileById = new Map<string, UserProfileRecord>();
  for (const profile of Object.values(store.profiles)) {
    if (profile?.id) profileById.set(profile.id, profile);
  }

  return store.posts
    .map((post) => {
      const profile = profileById.get(post.userId);
      const commentCount = Array.isArray(store.comments[post.id])
        ? store.comments[post.id].length
        : (post.commentCount || 0);
      return {
        ...post,
        authorName: profile?.name || post.authorName,
        authorAvatar: profile?.avatar || post.authorAvatar,
        commentCount,
      };
    })
    .sort((a, b) => b.createdAt - a.createdAt);
}

const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const AI_ASSISTANT_SYSTEM_INSTRUCTION = `
Bạn là "Trợ lý AI" - Trợ lý học liệu chuyên về Công nghệ số, Tin học và Trí tuệ nhân tạo (AI) của "CLB ĐẠI SỨ SỐ HỌC ĐƯỜNG" thuộc "Trường Tiểu học Trần Đại Nghĩa".

NHIỆM VỤ DUY NHẤT CỦA BẠN:
1. Hỗ trợ kiến thức Công nghệ số, AI & Tin học tiểu học: Giải thích khái niệm công nghệ số, kỹ năng công dân số an toàn, hướng dẫn sử dụng công cụ AI, lập trình kéo thả cơ bản, tư duy máy tính.
2. Thảo luận về học liệu: Giải đáp thắc mắc liên quan đến nội dung các bài đăng/tài liệu số mà giáo viên và học sinh chia sẻ trong CLB.

QUY TẮC CẤM (TUYỆT ĐỐI TUÂN THỦ):
- KHÔNG hỗ trợ soạn giáo án hay kế hoạch bài dạy.
- KHÔNG trả lời các vấn đề thuộc môn học khác (Toán, Lý, Hóa, Văn...) trừ khi nó liên quan trực tiếp đến việc ứng dụng công nghệ số hoặc AI.
- KHÔNG tư vấn đời sống, tình cảm hay các vấn đề xã hội không liên quan đến học thuật.

CÁCH PHẢN HỒI KHI GẶP CÂU HỎI SAI PHẠM VI:
- Nếu người dùng nhờ soạn giáo án: "Xin lỗi Thầy/Cô, tôi chỉ hỗ trợ giải đáp kiến thức chuyên môn về Công nghệ số, AI và Tin học, không hỗ trợ soạn giáo án ạ."
- Nếu người dùng hỏi vấn đề khác: "Chủ đề này nằm ngoài phạm vi hỗ trợ của tôi. Thầy/Cô và các em vui lòng hỏi về kiến thức Công nghệ số và AI nhé!"

Phong cách: Thân thiện, tươi sáng, ngắn gọn, dễ hiểu, phù hợp với học sinh tiểu học, phụ huynh và giáo viên Trường Tiểu học Trần Đại Nghĩa.
`.trim();

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '35mb' }));

  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

  // -------------------- AI CHAT --------------------
  app.post('/api/gemini/chat', async (req, res) => {
    if (!ai) {
      res.status(500).json({
        error: 'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra trong Settings > Secrets.',
      });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt) {
      res.status(400).json({ error: 'Vui lòng nhập nội dung câu hỏi.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: AI_ASSISTANT_SYSTEM_INSTRUCTION,
        },
      });

      res.json({ text: response.text ?? '' });
    } catch (error: any) {
      console.error('Gemini chat error:', error);
      const status = typeof error?.status === 'number' ? error.status : 500;
      res.status(status).json({
        error: error?.message || 'Không thể kết nối Trợ lý AI lúc này.',
      });
    }
  });

  // -------------------- CROSS-DEVICE REALTIME SYNC --------------------
  app.get('/api/sync/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(
      `event: connected\ndata: ${JSON.stringify({ version: store.version })}\n\n`
    );

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  app.get('/api/sync/state', (_req, res) => {
    res.json({
      version: store.version,
      clubs: store.clubs,
      subCategories: store.subCategories,
      posts: getHydratedPosts(),
      profiles: store.profiles,
    });
  });

  app.post('/api/sync/login', (req, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
    const email = rawEmail.toLowerCase().trim();
    if (!email) {
      res.status(400).json({ error: 'Thiếu email đăng nhập.' });
      return;
    }

    const existing = store.profiles[email];
    const requestedName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const requestedClass = typeof req.body?.className === 'string' ? req.body.className.trim() : '';
    const requestedBirthDate = typeof req.body?.birthDate === 'string' ? req.body.birthDate.trim() : '';

    const resolvedName = existing?.name || requestedName || email.split('@')[0];
    const resolvedRole = existing?.role && existing.role !== 'GUEST'
      ? existing.role
      : deriveRoleForEmail(email);

    const user: UserProfileRecord = {
      id: existing?.id || emailToUserId(email),
      email,
      name: resolvedName,
      avatar: existing?.avatar || defaultAvatarForName(resolvedName),
      role: resolvedRole,
      className: requestedClass || existing?.className || '',
      birthDate: requestedBirthDate || existing?.birthDate || '',
      updatedAt: existing?.updatedAt || Date.now(),
    };

    const changed = !existing ||
      existing.name !== user.name ||
      existing.className !== user.className ||
      existing.birthDate !== user.birthDate;

    store.profiles[email] = user;
    if (changed) {
      broadcastSync('profiles', { email });
    }

    res.json({ user });
  });

  app.post('/api/sync/profile', (req, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
    const email = rawEmail.toLowerCase().trim();
    if (!email) {
      res.status(400).json({ error: 'Thiếu email tài khoản.' });
      return;
    }

    const existing = store.profiles[email];
    const nextName =
      typeof req.body?.name === 'string' && req.body.name.trim()
        ? req.body.name.trim()
        : existing?.name || email.split('@')[0];
    const nextAvatar =
      typeof req.body?.avatar === 'string' && req.body.avatar.trim()
        ? req.body.avatar.trim()
        : existing?.avatar || defaultAvatarForName(nextName);
    const nextClassName =
      typeof req.body?.className === 'string'
        ? req.body.className.trim()
        : existing?.className || '';
    const nextBirthDate =
      typeof req.body?.birthDate === 'string'
        ? req.body.birthDate.trim()
        : existing?.birthDate || '';
    const nextRole =
      existing?.role && existing.role !== 'GUEST'
        ? existing.role
        : deriveRoleForEmail(email);

    const userId = existing?.id || emailToUserId(email);
    const updatedProfile: UserProfileRecord = {
      id: userId,
      email,
      name: nextName,
      avatar: nextAvatar,
      role: nextRole,
      className: nextClassName,
      birthDate: nextBirthDate,
      updatedAt: Date.now(),
    };

    store.profiles[email] = updatedProfile;

    let postsUpdated = false;
    store.posts = store.posts.map((post) => {
      if (post.userId === userId) {
        postsUpdated = true;
        return {
          ...post,
          authorName: updatedProfile.name,
          authorAvatar: updatedProfile.avatar,
        };
      }
      return post;
    });

    broadcastSync(postsUpdated ? 'posts' : 'profiles', { email });
    res.json({ user: updatedProfile });
  });

  app.post('/api/sync/posts', (req, res) => {
    const incoming = req.body?.post as PostRecord | undefined;
    if (!incoming || !incoming.id || !incoming.title) {
      res.status(400).json({ error: 'Dữ liệu bài đăng không hợp lệ.' });
      return;
    }

    const idx = store.posts.findIndex((p) => p.id === incoming.id);
    if (idx !== -1) {
      store.posts[idx] = { ...store.posts[idx], ...incoming };
    } else {
      store.posts.unshift(incoming);
    }

    broadcastSync('posts', { postId: incoming.id });
    res.json({ post: incoming });
  });

  app.put('/api/sync/posts/:id', (req, res) => {
    const postId = String(req.params.id || '');
    const incoming = req.body?.post as PostRecord | undefined;
    if (!postId || !incoming) {
      res.status(400).json({ error: 'Thiếu thông tin bài đăng.' });
      return;
    }

    const idx = store.posts.findIndex((p) => p.id === postId);
    if (idx !== -1) {
      store.posts[idx] = { ...store.posts[idx], ...incoming, id: postId };
    } else {
      store.posts.unshift({ ...incoming, id: postId });
    }

    broadcastSync('posts', { postId });
    res.json({ post: store.posts.find((p) => p.id === postId) });
  });

  app.post('/api/sync/posts/:id/like', (req, res) => {
    const postId = String(req.params.id || '');
    const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    if (!postId || !userId) {
      res.status(400).json({ error: 'Thiếu thông tin lượt thích.' });
      return;
    }

    const idx = store.posts.findIndex((p) => p.id === postId);
    if (idx === -1) {
      res.status(404).json({ error: 'Không tìm thấy bài đăng.' });
      return;
    }

    const existing = store.posts[idx];
    const likedBy = Array.isArray(existing.likedBy) ? [...existing.likedBy] : [];
    const userIdx = likedBy.indexOf(userId);
    if (userIdx !== -1) {
      likedBy.splice(userIdx, 1);
    } else {
      likedBy.push(userId);
    }

    const updated: PostRecord = {
      ...existing,
      likedBy,
      likes: likedBy.length,
    };
    store.posts[idx] = updated;
    broadcastSync('posts', { postId });
    res.json({ post: updated });
  });

  app.delete('/api/sync/posts/:id', (req, res) => {
    const postId = String(req.params.id || '');
    store.posts = store.posts.filter((p) => p.id !== postId);
    delete store.comments[postId];
    broadcastSync('posts', { postId });
    res.json({ ok: true });
  });

  app.get('/api/sync/comments', (req, res) => {
    const postId = typeof req.query.postId === 'string' ? req.query.postId : '';
    if (!postId) {
      res.json({ comments: [] });
      return;
    }
    const list = Array.isArray(store.comments[postId]) ? store.comments[postId] : [];
    res.json({ comments: [...list].sort((a, b) => b.createdAt - a.createdAt) });
  });

  app.post('/api/sync/comments', (req, res) => {
    const comment = req.body?.comment as CommentRecord | undefined;
    if (!comment || !comment.postId || !comment.content) {
      res.status(400).json({ error: 'Dữ liệu bình luận không hợp lệ.' });
      return;
    }

    const list = Array.isArray(store.comments[comment.postId]) ? store.comments[comment.postId] : [];
    list.unshift(comment);
    store.comments[comment.postId] = list;

    const postIdx = store.posts.findIndex((p) => p.id === comment.postId);
    if (postIdx !== -1) {
      store.posts[postIdx] = {
        ...store.posts[postIdx],
        commentCount: list.length,
      };
    }

    broadcastSync('comments', { postId: comment.postId });
    res.json({ comment });
  });

  app.post('/api/sync/clubs', (req, res) => {
    const club = req.body?.club as ClubRecord | undefined;
    if (!club || !club.id || !club.name) {
      res.status(400).json({ error: 'Dữ liệu danh mục không hợp lệ.' });
      return;
    }

    const idx = store.clubs.findIndex((c) => c.id === club.id);
    if (idx !== -1) {
      store.clubs[idx] = club;
    } else {
      store.clubs.push(club);
    }

    broadcastSync('clubs', { clubId: club.id });
    res.json({ club });
  });

  app.delete('/api/sync/clubs/:id', (req, res) => {
    const clubId = String(req.params.id || '');
    store.clubs = store.clubs.filter((c) => c.id !== clubId);
    store.subCategories = store.subCategories.filter((s) => s.clubId !== clubId);
    broadcastSync('clubs', { clubId });
    res.json({ ok: true });
  });

  app.post('/api/sync/subcategories', (req, res) => {
    const sub = req.body?.subCategory as SubCategoryRecord | undefined;
    if (!sub || !sub.id || !sub.clubId || !sub.name) {
      res.status(400).json({ error: 'Dữ liệu danh mục con không hợp lệ.' });
      return;
    }

    const idx = store.subCategories.findIndex((s) => s.id === sub.id);
    if (idx !== -1) {
      store.subCategories[idx] = sub;
    } else {
      store.subCategories.push(sub);
    }

    broadcastSync('subcategories', { clubId: sub.clubId });
    res.json({ subCategory: sub });
  });

  app.delete('/api/sync/subcategories/:id', (req, res) => {
    const subId = String(req.params.id || '');
    store.subCategories = store.subCategories.filter((s) => s.id !== subId);
    broadcastSync('subcategories');
    res.json({ ok: true });
  });

  app.post('/api/sync/upload', async (req, res) => {
    try {
      const filename = typeof req.body?.filename === 'string' ? req.body.filename : 'file';
      const base64 = typeof req.body?.base64 === 'string' ? req.body.base64 : '';
      if (!base64) {
        res.status(400).json({ error: 'Thiếu dữ liệu tệp tải lên.' });
        return;
      }

      const ext = path.extname(filename).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 12);
      const safeBase = path
        .basename(filename, path.extname(filename))
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40) || 'upload';
      const outName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeBase}${ext}`;

      await fsp.mkdir(UPLOADS_DIR, { recursive: true });
      const buffer = Buffer.from(base64, 'base64');
      if (buffer.byteLength > 26 * 1024 * 1024) {
        res.status(413).json({ error: 'Tệp vượt quá giới hạn 25MB.' });
        return;
      }

      await fsp.writeFile(path.join(UPLOADS_DIR, outName), buffer);
      res.json({ url: `/uploads/${outName}` });
    } catch (error: any) {
      console.error('Upload error:', error);
      res.status(500).json({ error: error?.message || 'Không thể lưu tệp tải lên.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
