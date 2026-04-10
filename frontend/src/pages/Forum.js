import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { 
  Heart, MessageCircle, Repeat2, Share2, MoreHorizontal, 
  Pin, Trash2, Shield, BadgeCheck, Crown, Send, Image,
  TrendingUp, Users, Hash, Loader2, AlertCircle, X
} from 'lucide-react';
import { Avatar, BadgeList } from '@/components/ui/Icons';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const CATEGORIES = [
  { id: 'all', label: 'Tout', icon: Hash },
  { id: 'news', label: 'Actualités', icon: TrendingUp },
  { id: 'showcase', label: 'Showcase', icon: Image },
  { id: 'help', label: 'Aide', icon: MessageCircle },
  { id: 'scripts', label: 'Scripts', icon: Hash },
  { id: 'mappings', label: 'Mappings', icon: Hash },
  { id: 'general', label: 'Général', icon: MessageCircle }
];

const TRENDING = [
  { tag: '#FiveM', posts: '12.5K' },
  { tag: '#Mapping', posts: '8.2K' },
  { tag: '#Scripts', posts: '6.8K' },
  { tag: '#Textures', posts: '4.3K' },
  { tag: '#LosSantos', posts: '3.1K' }
];

export default function ForumPage() {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [activeTab, setActiveTab] = useState('pour-toi');
  const [newPostContent, setNewPostContent] = useState('');
  const [posting, setPosting] = useState(false);
  const [selectedPost, setSelectedPost] = useState(null);

  useEffect(() => {
    const fetchPosts = async () => {
      try {
        const response = await axios.get(`${API_URL}/api/posts`, {
          params: selectedCategory !== 'all' ? { category: selectedCategory } : {}
        });
        setPosts(response.data);
      } catch (err) {
        console.error('Error fetching posts:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPosts();
  }, [selectedCategory]);

  const handleCreatePost = async () => {
    if (!newPostContent.trim() || posting) return;
    setPosting(true);

    try {
      const response = await axios.post(`${API_URL}/api/posts`, {
        content: newPostContent,
        category: selectedCategory === 'all' ? 'general' : selectedCategory
      });
      setPosts(prev => [response.data, ...prev]);
      setNewPostContent('');
    } catch (err) {
      console.error('Error creating post:', err);
    } finally {
      setPosting(false);
    }
  };

  const handleLikePost = async (postId) => {
    try {
      const response = await axios.post(`${API_URL}/api/posts/${postId}/like`);
      setPosts(prev => prev.map(p => 
        p.id === postId 
          ? { ...p, likes: response.data.likes, liked_by: response.data.liked ? [...(p.liked_by || []), user?.id] : (p.liked_by || []).filter(id => id !== user?.id) }
          : p
      ));
    } catch (err) {
      console.error('Error liking post:', err);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Supprimer ce post ?')) return;
    try {
      await axios.delete(`${API_URL}/api/posts/${postId}`);
      setPosts(prev => prev.filter(p => p.id !== postId));
    } catch (err) {
      console.error('Error deleting post:', err);
    }
  };

  // Sort posts: pinned first, then by date
  const sortedPosts = [...posts].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return new Date(b.created_at) - new Date(a.created_at);
  });

  return (
    <div className="min-h-screen flex" data-testid="forum-page">
      {/* Left Sidebar */}
      <aside className="hidden lg:block w-64 border-r border-white/5 p-4 sticky top-16 h-[calc(100vh-4rem)]">
        <h3 className="font-semibold mb-4 text-gray-400 text-sm uppercase tracking-wider">Catégories</h3>
        <div className="space-y-1">
          {CATEGORIES.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl transition-colors ${
                selectedCategory === cat.id 
                  ? 'bg-[#D4AF37] text-black' 
                  : 'hover:bg-white/5 text-gray-400 hover:text-white'
              }`}
              data-testid={`forum-cat-${cat.id}`}
            >
              <cat.icon size={18} />
              <span>{cat.label}</span>
            </button>
          ))}
        </div>
      </aside>

      {/* Main Feed */}
      <main className="flex-1 max-w-2xl mx-auto border-x border-white/5">
        {/* Compose Box */}
        {isAuthenticated && (
          <div className="p-4 border-b border-white/5">
            <div className="flex gap-3">
              <Avatar src={user?.avatar} name={user?.name} size={48} />
              <div className="flex-1">
                <textarea
                  value={newPostContent}
                  onChange={(e) => setNewPostContent(e.target.value)}
                  placeholder="Quoi de neuf dans le monde FiveM ?"
                  className="w-full bg-transparent border-none resize-none text-lg placeholder:text-gray-500 focus:ring-0"
                  rows={3}
                  data-testid="post-compose"
                />
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/5">
                  <div className="flex gap-2">
                    <button className="p-2 hover:bg-white/5 rounded-full transition-colors text-[#D4AF37]">
                      <Image size={20} />
                    </button>
                  </div>
                  <button
                    onClick={handleCreatePost}
                    disabled={!newPostContent.trim() || posting}
                    className="btn-gold"
                    data-testid="post-submit"
                  >
                    {posting ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                    Publier
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-white/5 sticky top-16 bg-black/80 backdrop-blur-xl z-10">
          {['pour-toi', 'suivis', 'top'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-4 text-center font-medium transition-colors relative ${
                activeTab === tab ? 'text-white' : 'text-gray-500 hover:text-gray-300'
              }`}
              data-testid={`tab-${tab}`}
            >
              {tab === 'pour-toi' ? 'Pour toi' : tab === 'suivis' ? 'Suivis' : 'Top'}
              {activeTab === tab && (
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-1 bg-[#D4AF37] rounded-full" />
              )}
            </button>
          ))}
        </div>

        {/* Posts Feed */}
        <div className="divide-y divide-white/5">
          {loading ? (
            <div className="p-8 text-center">
              <Loader2 size={32} className="animate-spin text-[#D4AF37] mx-auto" />
            </div>
          ) : sortedPosts.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              <MessageCircle size={48} className="mx-auto mb-4 opacity-50" />
              <p>Aucun post pour le moment</p>
              {isAuthenticated && <p className="text-sm mt-2">Soyez le premier à publier !</p>}
            </div>
          ) : (
            sortedPosts.map(post => (
              <PostCard
                key={post.id}
                post={post}
                currentUser={user}
                isAdmin={isAdmin}
                onLike={() => handleLikePost(post.id)}
                onDelete={() => handleDeletePost(post.id)}
                onSelect={() => setSelectedPost(post)}
              />
            ))
          )}
        </div>
      </main>

      {/* Right Sidebar */}
      <aside className="hidden xl:block w-80 p-4 sticky top-16 h-[calc(100vh-4rem)]">
        {/* Trending */}
        <div className="card p-4 mb-4">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <TrendingUp size={18} className="text-[#D4AF37]" />
            Tendances FiveM
          </h3>
          <div className="space-y-3">
            {TRENDING.map((item, i) => (
              <button 
                key={i}
                className="w-full text-left hover:bg-white/5 p-2 -m-2 rounded-xl transition-colors"
              >
                <div className="font-medium text-[#D4AF37]">{item.tag}</div>
                <div className="text-sm text-gray-500">{item.posts} posts</div>
              </button>
            ))}
          </div>
        </div>

        {/* Suggested Users */}
        <div className="card p-4">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <Users size={18} className="text-[#D4AF37]" />
            Créateurs à suivre
          </h3>
          <div className="space-y-3">
            {[
              { name: 'MapMaster', handle: '@mapmaster', premium: true },
              { name: 'ScriptPro', handle: '@scriptpro', verified: true },
              { name: 'TextureKing', handle: '@textureking', premium: true }
            ].map((creator, i) => (
              <div key={i} className="flex items-center gap-3">
                <Avatar name={creator.name} size={40} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="font-medium truncate">{creator.name}</span>
                    {creator.verified && <BadgeCheck size={14} className="text-blue-400" />}
                    {creator.premium && <Crown size={14} className="text-[#D4AF37]" />}
                  </div>
                  <div className="text-sm text-gray-500 truncate">{creator.handle}</div>
                </div>
                <button className="btn-secondary text-sm px-3 py-1">
                  Suivre
                </button>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Post Detail Modal */}
      {selectedPost && (
        <PostDetailModal
          post={selectedPost}
          currentUser={user}
          isAdmin={isAdmin}
          onClose={() => setSelectedPost(null)}
          onLike={() => handleLikePost(selectedPost.id)}
        />
      )}
    </div>
  );
}

function PostCard({ post, currentUser, isAdmin, onLike, onDelete, onSelect }) {
  const isLiked = currentUser && post.liked_by?.includes(currentUser.id);
  const canDelete = currentUser && (post.author_id === currentUser.id || isAdmin);

  const formatTime = (dateStr) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = (now - date) / 1000;
    
    if (diff < 60) return 'à l\'instant';
    if (diff < 3600) return `${Math.floor(diff / 60)}m`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}j`;
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  return (
    <article 
      className="p-4 hover:bg-white/[0.02] transition-colors cursor-pointer"
      onClick={onSelect}
      data-testid={`post-${post.id}`}
    >
      <div className="flex gap-3">
        <Avatar src={post.author_avatar} name={post.author_name} size={48} />
        
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold">{post.author_name}</span>
            {post.author_verified && <BadgeCheck size={16} className="text-blue-400" />}
            {post.author_premium && <Crown size={16} className="text-[#D4AF37]" />}
            <span className="text-gray-500">{post.author_handle}</span>
            <span className="text-gray-500">·</span>
            <span className="text-gray-500">{formatTime(post.created_at)}</span>
            {post.pinned && (
              <span className="flex items-center gap-1 text-[#D4AF37] text-sm">
                <Pin size={14} />
                Épinglé
              </span>
            )}
          </div>

          {/* Badges */}
          {post.author_badges?.length > 0 && (
            <div className="mt-1">
              <BadgeList badges={post.author_badges} max={3} />
            </div>
          )}

          {/* Content */}
          <p className="mt-2 whitespace-pre-wrap">{post.content}</p>

          {/* Image */}
          {post.image && (
            <img 
              src={post.image} 
              alt="" 
              className="mt-3 rounded-2xl max-h-96 object-cover w-full"
            />
          )}

          {/* Actions */}
          <div className="flex items-center gap-6 mt-3 -ml-2">
            <button 
              className="flex items-center gap-2 text-gray-500 hover:text-blue-400 transition-colors p-2"
              onClick={(e) => { e.stopPropagation(); }}
            >
              <MessageCircle size={18} />
              <span className="text-sm">{post.replies_count}</span>
            </button>
            
            <button 
              className="flex items-center gap-2 text-gray-500 hover:text-green-400 transition-colors p-2"
              onClick={(e) => { e.stopPropagation(); }}
            >
              <Repeat2 size={18} />
              <span className="text-sm">{post.reposts}</span>
            </button>
            
            <button 
              className={`flex items-center gap-2 transition-colors p-2 ${
                isLiked ? 'text-red-400' : 'text-gray-500 hover:text-red-400'
              }`}
              onClick={(e) => { e.stopPropagation(); onLike(); }}
              data-testid={`like-${post.id}`}
            >
              <Heart size={18} fill={isLiked ? 'currentColor' : 'none'} />
              <span className="text-sm">{post.likes}</span>
            </button>
            
            <button 
              className="flex items-center gap-2 text-gray-500 hover:text-[#D4AF37] transition-colors p-2"
              onClick={(e) => { e.stopPropagation(); }}
            >
              <Share2 size={18} />
            </button>

            {canDelete && (
              <button 
                className="flex items-center gap-2 text-gray-500 hover:text-red-400 transition-colors p-2 ml-auto"
                onClick={(e) => { e.stopPropagation(); onDelete(); }}
                data-testid={`delete-${post.id}`}
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

function PostDetailModal({ post, currentUser, isAdmin, onClose, onLike }) {
  const [replies, setReplies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyContent, setReplyContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchReplies = async () => {
      try {
        const response = await axios.get(`${API_URL}/api/posts/${post.id}/replies`);
        setReplies(response.data);
      } catch (err) {
        console.error('Error fetching replies:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchReplies();
  }, [post.id]);

  const handleSubmitReply = async () => {
    if (!replyContent.trim() || submitting) return;
    setSubmitting(true);

    try {
      const response = await axios.post(`${API_URL}/api/posts/${post.id}/replies`, {
        content: replyContent
      });
      setReplies(prev => [...prev, response.data]);
      setReplyContent('');
    } catch (err) {
      console.error('Error creating reply:', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} data-testid="post-modal">
      <div 
        className="modal-content max-w-2xl w-full m-4 max-h-[90vh] overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/5">
          <h3 className="font-semibold">Post</h3>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full">
            <X size={20} />
          </button>
        </div>

        {/* Post Content */}
        <div className="p-4 border-b border-white/5">
          <div className="flex gap-3">
            <Avatar src={post.author_avatar} name={post.author_name} size={48} />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold">{post.author_name}</span>
                {post.author_verified && <BadgeCheck size={16} className="text-blue-400" />}
                {post.author_premium && <Crown size={16} className="text-[#D4AF37]" />}
              </div>
              <div className="text-gray-500 text-sm">{post.author_handle}</div>
            </div>
          </div>
          <p className="mt-4 text-lg whitespace-pre-wrap">{post.content}</p>
          {post.image && (
            <img src={post.image} alt="" className="mt-4 rounded-2xl max-h-96 object-cover w-full" />
          )}
          <div className="flex items-center gap-6 mt-4 pt-4 border-t border-white/5 text-gray-500">
            <span>{post.replies_count} réponses</span>
            <span>{post.reposts} reposts</span>
            <span>{post.likes} j'aime</span>
          </div>
        </div>

        {/* Replies */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="p-8 text-center">
              <Loader2 size={24} className="animate-spin text-[#D4AF37] mx-auto" />
            </div>
          ) : replies.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              Aucune réponse pour le moment
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {replies.map(reply => (
                <div key={reply.id} className="p-4">
                  <div className="flex gap-3">
                    <Avatar src={reply.author_avatar} name={reply.author_name} size={40} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{reply.author_name}</span>
                        <span className="text-gray-500 text-sm">{reply.author_handle}</span>
                      </div>
                      <p className="mt-1">{reply.content}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Reply Input */}
        {currentUser && (
          <div className="p-4 border-t border-white/5">
            <div className="flex gap-3">
              <Avatar src={currentUser.avatar} name={currentUser.name} size={40} />
              <div className="flex-1 flex gap-2">
                <input
                  type="text"
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  placeholder="Votre réponse..."
                  className="flex-1"
                  data-testid="reply-input"
                />
                <button
                  onClick={handleSubmitReply}
                  disabled={!replyContent.trim() || submitting}
                  className="btn-gold"
                  data-testid="reply-submit"
                >
                  {submitting ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
