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
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} mt-2 w-56 py-2 bg-[#0A0A0A] border border-white/10 rounded-2xl shadow-xl z-50 animate-fade-up`}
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
  const { user, isAuthenticated, isAdmin } = useAuth();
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
        <div className="sticky top-16 z-20 p-4 bg-black/80 backdrop-blur-xl border-b border-white/5">
          <div className="relative">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher dans le forum..."
              className="w-full pl-11 pr-4 py-3 bg-white/5 border-0 rounded-2xl"
              data-testid="forum-search"
            />
          </div>
        </div>

        {/* Compose Box */}
        {isAuthenticated && (
          <div className="p-4 border-b border-white/5">
            <div className="flex gap-3">
              <Avatar src={user?.avatar} name={user?.name} size={44} />
              <div className="flex-1">
                <textarea
                  value={newPostContent}
                  onChange={(e) => setNewPostContent(e.target.value)}
                  placeholder="Quoi de neuf ?"
                  className="w-full bg-transparent border-none resize-none text-lg placeholder:text-gray-500 focus:ring-0 min-h-[80px]"
                  data-testid="post-compose"
                />
                <div className="flex items-center justify-between pt-3 border-t border-white/5">
                  <button className="p-2 hover:bg-white/5 rounded-full transition-colors text-[#D4AF37]">
                    <Image size={20} />
                  </button>
                  <button
                    onClick={handleCreatePost}
                    disabled={!newPostContent.trim() || posting}
                    className="btn-gold px-5"
                    data-testid="post-submit"
                  >
                    {posting ? <Loader2 size={16} className="animate-spin" /> : 'Publier'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-white/5">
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
      className="p-4 hover:bg-white/[0.02] transition-colors"
      data-testid={`post-${post.id}`}
    >
      <div className="flex gap-3">
        <Avatar src={post.author_avatar} name={post.author_name} size={44} />
        
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold">{post.author_name}</span>
              {post.author_verified && <BadgeCheck size={16} className="text-blue-400" />}
              {post.author_premium && <Crown size={16} className="text-[#D4AF37]" />}
              <span className="text-gray-500 text-sm">·</span>
              <span className="text-gray-500 text-sm">{formatTime(post.created_at)}</span>
              {post.pinned && (
                <span className="flex items-center gap-1 text-[#D4AF37] text-xs">
                  <Pin size={12} />
                </span>
              )}
            </div>
            
            <Dropdown
              trigger={
                <button className="p-2 hover:bg-white/5 rounded-full transition-colors text-gray-500">
                  <MoreHorizontal size={18} />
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

          {/* Badges */}
          {post.author_badges?.length > 0 && (
            <div className="mt-1 mb-2">
              <BadgeList badges={post.author_badges} max={3} />
            </div>
          )}

          {/* Content */}
          <p 
            className="whitespace-pre-wrap cursor-pointer"
            onClick={onSelect}
          >
            {post.content}
          </p>

          {/* Image */}
          {post.image && (
            <img 
              src={post.image} 
              alt="" 
              className="mt-3 rounded-2xl max-h-96 object-cover w-full"
            />
          )}

          {/* Actions */}
          <div className="flex items-center justify-between mt-3 -ml-2 max-w-md">
            <button 
              className="flex items-center gap-1.5 text-gray-500 hover:text-blue-400 transition-colors p-2 rounded-full hover:bg-blue-400/10 group"
              onClick={onSelect}
            >
              <MessageCircle size={18} />
              <span className="text-sm group-hover:text-blue-400">{post.replies_count || 0}</span>
            </button>
            
            <button 
              className={`flex items-center gap-1.5 transition-colors p-2 rounded-full group ${
                isReposted 
                  ? 'text-green-400' 
                  : 'text-gray-500 hover:text-green-400 hover:bg-green-400/10'
              }`}
              onClick={onRepost}
              data-testid={`repost-${post.id}`}
            >
              <Repeat2 size={18} />
              <span className="text-sm">{post.reposts || 0}</span>
            </button>
            
            <button 
              className={`flex items-center gap-1.5 transition-colors p-2 rounded-full group ${
                isLiked 
                  ? 'text-red-400' 
                  : 'text-gray-500 hover:text-red-400 hover:bg-red-400/10'
              }`}
              onClick={onLike}
              data-testid={`like-${post.id}`}
            >
              <Heart size={18} fill={isLiked ? 'currentColor' : 'none'} />
              <span className="text-sm">{post.likes || 0}</span>
            </button>
            
            <button 
              className={`flex items-center gap-1.5 transition-colors p-2 rounded-full ${
                isBookmarked 
                  ? 'text-[#D4AF37]' 
                  : 'text-gray-500 hover:text-[#D4AF37] hover:bg-[#D4AF37]/10'
              }`}
              onClick={onBookmark}
              data-testid={`bookmark-${post.id}`}
            >
              <Bookmark size={18} fill={isBookmarked ? 'currentColor' : 'none'} />
            </button>

            <Dropdown
              trigger={
                <button className="p-2 text-gray-500 hover:text-[#D4AF37] hover:bg-[#D4AF37]/10 rounded-full transition-colors">
                  <Share2 size={18} />
                </button>
              }
              align="left"
            >
              <DropdownItem icon={Link2} onClick={onCopyLink}>
                Copier le lien
              </DropdownItem>
            </Dropdown>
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
