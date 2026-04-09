import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import axios from 'axios';
import { 
  ChatCircle, 
  PushPin, 
  Lock, 
  Plus,
  CaretRight,
  Clock,
  User
} from '@phosphor-icons/react';
import { useAuth } from '../context/AuthContext';

const API_URL = process.env.REACT_APP_BACKEND_URL;

// Forum Categories
const ForumCategoriesPage = () => {
  const [categories, setCategories] = useState([]);
  const [recentPosts, setRecentPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [catRes, postsRes] = await Promise.all([
          axios.get(`${API_URL}/api/forum/categories`),
          axios.get(`${API_URL}/api/forum/posts?limit=5`)
        ]);
        setCategories(catRes.data);
        setRecentPosts(postsRes.data.posts);
      } catch (error) {
        console.error('Error:', error);
      }
      setLoading(false);
    };
    fetchData();
  }, []);

  const categoryIcons = {
    help: '❓',
    textures: '🎨',
    scripts: '⚙️',
    general: '💬'
  };

  return (
    <div className="min-h-screen pt-20 pb-12 px-4" data-testid="forum-page">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="font-heading text-3xl font-bold text-[#FFE9C5]">
              Forum
            </h1>
            <p className="text-[#FFE9C5]/60 mt-1">
              Échangez avec la communauté FiveSurface
            </p>
          </div>
          <Link
            to="/forum/new"
            className="btn-primary flex items-center gap-2"
            data-testid="new-post-btn"
          >
            <Plus size={18} />
            Nouveau post
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Categories */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-sm font-medium text-[#FFE9C5]/60 mb-3">Catégories</h2>
            {loading ? (
              [...Array(4)].map((_, i) => (
                <div key={i} className="glass-card p-6 skeleton h-24" />
              ))
            ) : (
              categories.map((category) => (
                <Link
                  key={category.id}
                  to={`/forum/category/${category.id}`}
                  className="glass-card p-6 flex items-center gap-4 group"
                  data-testid={`category-${category.id}`}
                >
                  <div className="text-3xl">{categoryIcons[category.id] || '📁'}</div>
                  <div className="flex-1">
                    <h3 className="font-heading font-semibold text-[#FFE9C5] group-hover:text-[#B7A486] transition-colors">
                      {category.name}
                    </h3>
                    <p className="text-sm text-[#FFE9C5]/60">{category.description}</p>
                  </div>
                  <CaretRight size={20} className="text-[#FFE9C5]/40 group-hover:text-[#B7A486] transition-colors" />
                </Link>
              ))
            )}
          </div>

          {/* Recent Posts */}
          <div>
            <h2 className="text-sm font-medium text-[#FFE9C5]/60 mb-3">Posts récents</h2>
            <div className="glass-card divide-y divide-[#B7A486]/10">
              {recentPosts.map((post) => (
                <Link
                  key={post.id}
                  to={`/forum/post/${post.id}`}
                  className="block p-4 hover:bg-[#B7A486]/5 transition-colors"
                  data-testid={`recent-post-${post.id}`}
                >
                  <h4 className="text-sm font-medium text-[#FFE9C5] truncate hover:text-[#B7A486]">
                    {post.title}
                  </h4>
                  <div className="flex items-center gap-2 mt-2 text-xs text-[#FFE9C5]/40">
                    <span>{post.user_name}</span>
                    <span>•</span>
                    <span>{post.replies_count} réponses</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Forum Category Page
const ForumCategoryPage = () => {
  const { categoryId } = useParams();
  const [posts, setPosts] = useState([]);
  const [category, setCategory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [catRes, postsRes] = await Promise.all([
          axios.get(`${API_URL}/api/forum/categories`),
          axios.get(`${API_URL}/api/forum/posts?category=${categoryId}&page=${page}`)
        ]);
        const cat = catRes.data.find(c => c.id === categoryId);
        setCategory(cat);
        setPosts(postsRes.data.posts);
        setTotalPages(postsRes.data.pages);
      } catch (error) {
        console.error('Error:', error);
      }
      setLoading(false);
    };
    fetchData();
  }, [categoryId, page]);

  return (
    <div className="min-h-screen pt-20 pb-12 px-4" data-testid="forum-category-page">
      <div className="max-w-4xl mx-auto">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm mb-6">
          <Link to="/forum" className="text-[#FFE9C5]/60 hover:text-[#B7A486]">Forum</Link>
          <CaretRight size={14} className="text-[#FFE9C5]/40" />
          <span className="text-[#B7A486]">{category?.name || categoryId}</span>
        </div>

        <div className="flex items-center justify-between mb-6">
          <h1 className="font-heading text-2xl font-bold text-[#FFE9C5]">
            {category?.name || 'Chargement...'}
          </h1>
          <Link
            to={`/forum/new?category=${categoryId}`}
            className="btn-primary flex items-center gap-2"
            data-testid="new-post-category-btn"
          >
            <Plus size={18} />
            Nouveau post
          </Link>
        </div>

        {/* Posts List */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="glass-card p-4 skeleton h-20" />
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-12 glass-card">
            <ChatCircle size={48} className="mx-auto mb-4 text-[#FFE9C5]/20" />
            <p className="text-[#FFE9C5]/60">Aucun post dans cette catégorie</p>
          </div>
        ) : (
          <div className="space-y-3">
            {posts.map((post) => (
              <Link
                key={post.id}
                to={`/forum/post/${post.id}`}
                className="glass-card p-4 flex items-start gap-4 group"
                data-testid={`post-${post.id}`}
              >
                <div className="w-10 h-10 rounded-full bg-[#B7A486]/20 flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {post.user_avatar ? (
                    <img src={post.user_avatar} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <User size={18} className="text-[#B7A486]" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {post.is_pinned && <PushPin size={14} className="text-[#B7A486]" weight="fill" />}
                    {post.is_locked && <Lock size={14} className="text-red-400" />}
                    <h3 className="font-medium text-[#FFE9C5] truncate group-hover:text-[#B7A486] transition-colors">
                      {post.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 mt-1 text-xs text-[#FFE9C5]/40">
                    <span>{post.user_name}</span>
                    <span className="flex items-center gap-1">
                      <ChatCircle size={12} />
                      {post.replies_count}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock size={12} />
                      {new Date(post.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-6">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="btn-secondary px-4 py-2 disabled:opacity-50"
            >
              Précédent
            </button>
            <span className="px-4 text-[#FFE9C5]/60">{page} / {totalPages}</span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="btn-secondary px-4 py-2 disabled:opacity-50"
            >
              Suivant
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// Forum Post Page
const ForumPostPage = () => {
  const { postId } = useParams();
  const { user, isAuthenticated } = useAuth();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [replyContent, setReplyContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchPost = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/forum/posts/${postId}`);
      setPost(response.data);
    } catch (error) {
      console.error('Error:', error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPost();
  }, [postId]);

  const handleReply = async (e) => {
    e.preventDefault();
    if (!replyContent.trim()) return;
    setSubmitting(true);
    try {
      await axios.post(
        `${API_URL}/api/forum/posts/${postId}/replies`,
        { content: replyContent },
        { withCredentials: true }
      );
      setReplyContent('');
      fetchPost();
    } catch (error) {
      console.error('Reply error:', error);
    }
    setSubmitting(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen pt-20 pb-12 px-4">
        <div className="max-w-3xl mx-auto">
          <div className="glass-card p-6 skeleton h-48 mb-6" />
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen pt-20 pb-12 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <p className="text-[#FFE9C5]/60">Post non trouvé</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-20 pb-12 px-4" data-testid="forum-post-page">
      <div className="max-w-3xl mx-auto">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm mb-6">
          <Link to="/forum" className="text-[#FFE9C5]/60 hover:text-[#B7A486]">Forum</Link>
          <CaretRight size={14} className="text-[#FFE9C5]/40" />
          <Link to={`/forum/category/${post.category}`} className="text-[#FFE9C5]/60 hover:text-[#B7A486] capitalize">
            {post.category}
          </Link>
          <CaretRight size={14} className="text-[#FFE9C5]/40" />
          <span className="text-[#B7A486] truncate max-w-[200px]">{post.title}</span>
        </div>

        {/* Post */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-6 mb-6"
        >
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-[#B7A486]/20 flex items-center justify-center flex-shrink-0 overflow-hidden">
              {post.user_avatar ? (
                <img src={post.user_avatar} alt="" className="w-full h-full object-cover" />
              ) : (
                <User size={20} className="text-[#B7A486]" />
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                {post.is_pinned && <PushPin size={16} className="text-[#B7A486]" weight="fill" />}
                {post.is_locked && <Lock size={16} className="text-red-400" />}
                <h1 className="font-heading text-xl font-bold text-[#FFE9C5]">
                  {post.title}
                </h1>
              </div>
              <div className="flex items-center gap-2 text-sm text-[#FFE9C5]/40 mb-4">
                <span className="text-[#B7A486]">{post.user_name}</span>
                <span>•</span>
                <span>{new Date(post.created_at).toLocaleString()}</span>
              </div>
              <div className="text-[#FFE9C5]/80 whitespace-pre-wrap">
                {post.content}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Replies */}
        <h3 className="text-sm font-medium text-[#FFE9C5]/60 mb-4">
          Réponses ({post.replies?.length || 0})
        </h3>
        
        <div className="space-y-4 mb-6">
          {post.replies?.map((reply, index) => (
            <motion.div
              key={reply.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="glass-card p-4"
              data-testid={`reply-${reply.id}`}
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[#B7A486]/20 flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {reply.user_avatar ? (
                    <img src={reply.user_avatar} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <User size={14} className="text-[#B7A486]" />
                  )}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 text-sm mb-1">
                    <span className="text-[#B7A486]">{reply.user_name}</span>
                    <span className="text-[#FFE9C5]/40">
                      {new Date(reply.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-[#FFE9C5]/80 whitespace-pre-wrap">
                    {reply.content}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Reply Form */}
        {isAuthenticated && !post.is_locked ? (
          <form onSubmit={handleReply} className="glass-card p-4">
            <textarea
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
              placeholder="Votre réponse..."
              className="input-field min-h-[100px] resize-y mb-3"
              data-testid="reply-textarea"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || !replyContent.trim()}
                className="btn-primary disabled:opacity-50"
                data-testid="reply-submit"
              >
                {submitting ? 'Envoi...' : 'Répondre'}
              </button>
            </div>
          </form>
        ) : post.is_locked ? (
          <div className="glass-card p-4 text-center text-[#FFE9C5]/60">
            <Lock size={20} className="mx-auto mb-2" />
            Ce post est verrouillé
          </div>
        ) : (
          <div className="glass-card p-4 text-center">
            <Link to="/login" className="text-[#B7A486] hover:underline">
              Connectez-vous pour répondre
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

// New Post Page
const NewPostPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [searchParams] = React.useState(new URLSearchParams(window.location.search));
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState(searchParams.get('category') || 'general');
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    axios.get(`${API_URL}/api/forum/categories`)
      .then(res => setCategories(res.data))
      .catch(console.error);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setLoading(true);
    try {
      const response = await axios.post(
        `${API_URL}/api/forum/posts`,
        { title, content, category },
        { withCredentials: true }
      );
      navigate(`/forum/post/${response.data.id}`);
    } catch (error) {
      console.error('Create post error:', error);
    }
    setLoading(false);
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen pt-20 flex items-center justify-center">
        <div className="text-center">
          <p className="text-[#FFE9C5]/60 mb-4">Connectez-vous pour créer un post</p>
          <Link to="/login" className="btn-primary">Se connecter</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-20 pb-12 px-4" data-testid="new-post-page">
      <div className="max-w-2xl mx-auto">
        <h1 className="font-heading text-2xl font-bold text-[#FFE9C5] mb-6">
          Nouveau post
        </h1>

        <form onSubmit={handleSubmit} className="glass-card p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#FFE9C5]/80 mb-2">
              Catégorie
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="input-field"
              data-testid="post-category"
            >
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#FFE9C5]/80 mb-2">
              Titre
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field"
              placeholder="Titre de votre post"
              required
              data-testid="post-title"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#FFE9C5]/80 mb-2">
              Contenu
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="input-field min-h-[200px] resize-y"
              placeholder="Écrivez votre message..."
              required
              data-testid="post-content"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="btn-secondary flex-1"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="btn-primary flex-1 disabled:opacity-50"
              data-testid="post-submit"
            >
              {loading ? 'Publication...' : 'Publier'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export { ForumCategoriesPage, ForumCategoryPage, ForumPostPage, NewPostPage };
