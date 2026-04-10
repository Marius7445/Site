import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { 
  Heart, MessageCircle, Repeat2, Share2, Bookmark,
  Pin, Trash2, BadgeCheck, Crown, Send, Image, X,
  TrendingUp, Users, Search, Loader2, MoreHorizontal,
  Check, Link2, Flag
} from 'lucide-react';
import { Avatar, BadgeList } from '@/components/ui/Icons';

const API_URL = process.env.REACT_APP_BACKEND_URL;

// Custom Dropdown Component
function Dropdown({ trigger, children, align = 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <div onClick={() => setOpen(!open)}>{trigger}</div>
      {open && (
        <div 
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} mt-2 w-52 py-1 bg-[#111] border border-white/10 rounded-xl shadow-2xl z-50 animate-fade-up`}
          onClick={() => setOpen(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
}

function DropdownItem({ icon: Icon, children, onClick, danger = false }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
        danger ? 'text-red-400 hover:bg-red-500/10' : 'text-gray-300 hover:bg-white/5'
      }`}
    >
      {Icon && <Icon size={16} />}
      {children}
    </button>
  );
}

// Custom Modal Component
function Modal({ open, onClose, children }) {
  if (!open) return null;
  
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div 
        className="modal-content max-w-md w-full m-4 p-6"
        onClick={e => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export default function ForumPage() {
  const { user, isAuthenticated, isAdmin, isPremium } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('pour-toi');
  const [newPostContent, setNewPostContent] = useState('');
  const [posting, setPosting] = useState(false);
  const [selectedPost, setSelectedPost] = useState(null);
  const [deleteModal, setDeleteModal] = useState(null);
  const [repostedPosts, setRepostedPosts] = useState(new Set());
  const [bookmarkedPosts, setBookmarkedPosts] = useState(new Set());

  useEffect(() => {
    fetchPosts();
  }, [activeTab]);

  const fetchPosts = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/posts`);
      let filteredPosts = response.data;
      
      // Filter based on tab
      if (activeTab === 'top') {
        filteredPosts = [...filteredPosts].sort((a, b) => b.likes - a.likes);
      }
      
      setPosts(filteredPosts);
    } catch (err) {
      console.error('Error fetching posts:', err);
    } finally {
      setLoading(false);
    }
  };

  // Filter by search
  const filteredPosts = posts.filter(p => 
    !search || p.content.toLowerCase().includes(search.toLowerCase()) ||
    p.author_name.toLowerCase().includes(search.toLowerCase())
  );

  // Sort: pinned first
  const sortedPosts = [...filteredPosts].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return new Date(b.created_at) - new Date(a.created_at);
  });

  const handleCreatePost = async () => {
    if (!newPostContent.trim() || posting) return;
    setPosting(true);

    try {
      const response = await axios.post(`${API_URL}/api/posts`, {
        content: newPostContent,
        category: 'general'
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
    if (!isAuthenticated) return;
    
    try {
      const response = await axios.post(`${API_URL}/api/posts/${postId}/like`);
      setPosts(prev => prev.map(p => 
        p.id === postId 
          ? { 
              ...p, 
              likes: response.data.likes, 
              liked_by: response.data.liked 
                ? [...(p.liked_by || []), user?.id] 
                : (p.liked_by || []).filter(id => id !== user?.id) 
            }
          : p
      ));
    } catch (err) {
      console.error('Error liking post:', err);
    }
  };

  const handleRepost = async (postId) => {
    if (!isAuthenticated) return;
    
    try {
      const response = await axios.post(`${API_URL}/api/posts/${postId}/repost`);
      if (response.data.reposted) {
        setRepostedPosts(prev => new Set([...prev, postId]));
      } else {
        setRepostedPosts(prev => {
          const next = new Set(prev);
          next.delete(postId);
          return next;
        });
      }
      setPosts(prev => prev.map(p =>
        p.id === postId ? { ...p, reposts: response.data.reposts } : p
      ));
    } catch (err) {
      console.error('Error reposting:', err);
    }
  };

  const handleBookmark = (postId) => {
    if (bookmarkedPosts.has(postId)) {
      setBookmarkedPosts(prev => {
        const next = new Set(prev);
        next.delete(postId);
        return next;
      });
    } else {
      setBookmarkedPosts(prev => new Set([...prev, postId]));
    }
  };

  const handleDeletePost = async (postId) => {
    try {
      await axios.delete(`${API_URL}/api/posts/${postId}`);
      setPosts(prev => prev.filter(p => p.id !== postId));
      setDeleteModal(null);
    } catch (err) {
      console.error('Error deleting post:', err);
    }
  };

  const handleCopyLink = (postId) => {
    navigator.clipboard.writeText(`${window.location.origin}/post/${postId}`);
  };

  return (
    <div className="min-h-screen" data-testid="forum-page">
      <div className="max-w-2xl mx-auto">
        {/* Search Bar */}
        <div className="sticky top-14 z-20 p-4" style={{ background: 'rgba(10,10,10,0.85)', backdropFilter: 'blur(40px)', borderBottom: '1px solid rgba(183,164,134,0.06)' }}>
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'rgba(183,164,134,0.3)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher..."
              className="w-full pl-10"
              data-testid="forum-search"
            />
          </div>
        </div>

        {/* Compose Box */}
        {isAuthenticated && (isPremium || isAdmin) ? (
          <div className="p-4 border-b" style={{ borderColor: 'rgba(183,164,134,0.06)' }}>
            <div className="flex gap-3">
              <Avatar src={user?.avatar} name={user?.name} size={40} />
              <div className="flex-1">
                <textarea
                  value={newPostContent}
                  onChange={(e) => setNewPostContent(e.target.value)}
                  placeholder="Quoi de neuf ?"
                  className="w-full bg-transparent border-none resize-none text-base focus:ring-0 min-h-[70px] p-0"
                  style={{ color: '#FFE9C5' }}
                  data-testid="post-compose"
                />
                <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: 'rgba(183,164,134,0.06)' }}>
                  <button className="p-2 rounded-lg transition-colors" style={{ color: '#B7A486' }}>
                    <Image size={18} />
                  </button>
                  <button
                    onClick={handleCreatePost}
                    disabled={!newPostContent.trim() || posting}
                    className="btn-gold text-sm py-2 px-5"
                    data-testid="post-submit"
                  >
                    {posting ? <Loader2 size={14} className="animate-spin" /> : 'Publier'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : isAuthenticated && !isPremium ? (
          <div className="p-4 border-b text-center" style={{ borderColor: 'rgba(183,164,134,0.06)' }}>
            <div className="flex items-center justify-center gap-2 py-3 text-sm" style={{ color: 'rgba(183,164,134,0.4)' }}>
              <Crown size={16} style={{ color: '#B7A486' }} />
              <span>Passez <strong style={{ color: '#B7A486' }}>Premium</strong> pour publier sur le forum</span>
            </div>
          </div>
        ) : null}

        {/* Tabs */}
        <div className="flex border-b" style={{ borderColor: 'rgba(183,164,134,0.06)' }}>
          {['pour-toi', 'suivis', 'top'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-3 text-center text-sm font-medium transition-colors relative`}
              style={{ color: activeTab === tab ? '#FFE9C5' : 'rgba(183,164,134,0.4)' }}
              data-testid={`tab-${tab}`}
            >
              {tab === 'pour-toi' ? 'Pour toi' : tab === 'suivis' ? 'Suivis' : 'Top'}
              {activeTab === tab && (
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-10 h-0.5 rounded-full" style={{ background: '#B7A486' }} />
              )}
            </button>
          ))}
        </div>

        {/* Posts Feed */}
        <div className="divide-y divide-white/5">
          {loading ? (
            <div className="p-12 text-center">
              <Loader2 size={32} className="animate-spin text-[#D4AF37] mx-auto" />
            </div>
          ) : sortedPosts.length === 0 ? (
            <div className="p-12 text-center text-gray-400">
              <MessageCircle size={48} className="mx-auto mb-4 opacity-50" />
              <p>Aucun post trouvé</p>
            </div>
          ) : (
            sortedPosts.map(post => (
              <PostCard
                key={post.id}
                post={post}
                currentUser={user}
                isAdmin={isAdmin}
                isLiked={user && post.liked_by?.includes(user.id)}
                isReposted={repostedPosts.has(post.id)}
                isBookmarked={bookmarkedPosts.has(post.id)}
                onLike={() => handleLikePost(post.id)}
                onRepost={() => handleRepost(post.id)}
                onBookmark={() => handleBookmark(post.id)}
                onDelete={() => setDeleteModal(post.id)}
                onCopyLink={() => handleCopyLink(post.id)}
                onSelect={() => setSelectedPost(post)}
              />
            ))
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal open={!!deleteModal} onClose={() => setDeleteModal(null)}>
        <h3 className="text-xl font-bold mb-3">Supprimer ce post ?</h3>
        <p className="text-gray-400 mb-6">Cette action est irréversible.</p>
        <div className="flex gap-3">
          <button 
            onClick={() => setDeleteModal(null)}
            className="btn-secondary flex-1 justify-center"
          >
            Annuler
          </button>
          <button 
            onClick={() => handleDeletePost(deleteModal)}
            className="flex-1 py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-full font-medium transition-colors"
          >
            Supprimer
          </button>
        </div>
      </Modal>

      {/* Post Detail Modal */}
      {selectedPost && (
        <PostDetailModal
          post={selectedPost}
          currentUser={user}
          onClose={() => setSelectedPost(null)}
          onLike={() => handleLikePost(selectedPost.id)}
        />
      )}
    </div>
  );
}

function PostCard({ 
  post, currentUser, isAdmin, isLiked, isReposted, isBookmarked,
  onLike, onRepost, onBookmark, onDelete, onCopyLink, onSelect 
}) {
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
      className="p-4 hover:bg-white/[0.02] transition-colors border-b border-white/[0.05] last:border-0"
      data-testid={`post-${post.id}`}
    >
      <div className="flex gap-3">
        <Avatar src={post.author_avatar} name={post.author_name} size={40} />
        
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-semibold text-sm">{post.author_name}</span>
              {post.author_verified && <BadgeCheck size={14} className="text-blue-400" />}
              {post.author_premium && <Crown size={14} className="text-[#D4AF37]" />}
              <span className="text-[#A1A1AA]/50">·</span>
              <span className="text-[#A1A1AA] text-xs">{formatTime(post.created_at)}</span>
              {post.pinned && (
                <span className="flex items-center gap-1 text-[#D4AF37] text-xs ml-1">
                  <Pin size={11} />
                </span>
              )}
            </div>
            
            <Dropdown
              trigger={
                <button className="p-1.5 hover:bg-white/5 rounded-lg transition-colors text-[#A1A1AA]">
                  <MoreHorizontal size={16} />
                </button>
              }
            >
              <DropdownItem icon={Link2} onClick={onCopyLink}>
                Copier le lien
              </DropdownItem>
              <DropdownItem icon={Flag}>
                Signaler
              </DropdownItem>
              {canDelete && (
                <DropdownItem icon={Trash2} onClick={onDelete} danger>
                  Supprimer
                </DropdownItem>
              )}
            </Dropdown>
          </div>

          {/* Content */}
          <p 
            className="text-sm whitespace-pre-wrap cursor-pointer mt-1 leading-relaxed"
            onClick={onSelect}
          >
            {post.content}
          </p>

          {/* Image */}
          {post.image && (
            <img 
              src={post.image} 
              alt="" 
              className="mt-3 rounded-xl max-h-80 object-cover w-full"
            />
          )}

          {/* Actions */}
          <div className="flex items-center gap-1 mt-2.5 -ml-2">
            <button 
              className="flex items-center gap-1.5 text-[#A1A1AA] hover:text-blue-400 transition-colors py-1.5 px-2.5 rounded-lg hover:bg-blue-400/10 text-xs"
              onClick={onSelect}
            >
              <MessageCircle size={15} />
              <span>{post.replies_count || 0}</span>
            </button>
            
            <button 
              className={`flex items-center gap-1.5 transition-colors py-1.5 px-2.5 rounded-lg text-xs ${
                isReposted 
                  ? 'text-[#10b981] bg-[#10b981]/10' 
                  : 'text-[#A1A1AA] hover:text-[#10b981] hover:bg-[#10b981]/10'
              }`}
              onClick={onRepost}
              data-testid={`repost-${post.id}`}
            >
              <Repeat2 size={15} />
              <span>{post.reposts || 0}</span>
            </button>
            
            <button 
              className={`flex items-center gap-1.5 transition-colors py-1.5 px-2.5 rounded-lg text-xs ${
                isLiked 
                  ? 'text-red-400 bg-red-400/10' 
                  : 'text-[#A1A1AA] hover:text-red-400 hover:bg-red-400/10'
              }`}
              onClick={onLike}
              data-testid={`like-${post.id}`}
            >
              <Heart size={15} fill={isLiked ? 'currentColor' : 'none'} />
              <span>{post.likes || 0}</span>
            </button>
            
            <button 
              className={`flex items-center gap-1.5 transition-colors py-1.5 px-2.5 rounded-lg text-xs ${
                isBookmarked 
                  ? 'text-[#D4AF37] bg-[#D4AF37]/10' 
                  : 'text-[#A1A1AA] hover:text-[#D4AF37] hover:bg-[#D4AF37]/10'
              }`}
              onClick={onBookmark}
              data-testid={`bookmark-${post.id}`}
            >
              <Bookmark size={15} fill={isBookmarked ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function PostDetailModal({ post, currentUser, onClose, onLike }) {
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
        className="modal-content max-w-xl w-full m-4 max-h-[85vh] overflow-hidden flex flex-col"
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
            <Avatar src={post.author_avatar} name={post.author_name} size={44} />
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
          <div className="flex items-center gap-6 mt-4 pt-4 border-t border-white/5 text-sm text-gray-500">
            <span><strong className="text-white">{post.replies_count || 0}</strong> réponses</span>
            <span><strong className="text-white">{post.reposts || 0}</strong> reposts</span>
            <span><strong className="text-white">{post.likes || 0}</strong> j'aime</span>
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
              Aucune réponse
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {replies.map(reply => (
                <div key={reply.id} className="p-4">
                  <div className="flex gap-3">
                    <Avatar src={reply.author_avatar} name={reply.author_name} size={36} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{reply.author_name}</span>
                        <span className="text-gray-500 text-xs">{reply.author_handle}</span>
                      </div>
                      <p className="mt-1 text-sm">{reply.content}</p>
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
              <Avatar src={currentUser.avatar} name={currentUser.name} size={36} />
              <div className="flex-1 flex gap-2">
                <input
                  type="text"
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  placeholder="Votre réponse..."
                  className="flex-1"
                  onKeyDown={(e) => e.key === 'Enter' && handleSubmitReply()}
                  data-testid="reply-input"
                />
                <button
                  onClick={handleSubmitReply}
                  disabled={!replyContent.trim() || submitting}
                  className="btn-gold px-4"
                  data-testid="reply-submit"
                >
                  {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
