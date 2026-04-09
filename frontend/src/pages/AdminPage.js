import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import {
  Users,
  Crown,
  Trash,
  Prohibit,
  MagnifyingGlass,
  PushPin,
  Lock,
  CaretLeft,
  CaretRight
} from '@phosphor-icons/react';
import { Link } from 'react-router-dom';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const AdminPage = () => {
  const { user, isAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('users');

  useEffect(() => {
    if (isAdmin) {
      fetchUsers();
    }
  }, [isAdmin, page]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/api/admin/users?page=${page}`, {
        withCredentials: true
      });
      setUsers(response.data.users);
      setTotalPages(response.data.pages);
    } catch (error) {
      console.error('Error:', error);
    }
    setLoading(false);
  };

  const togglePremium = async (userId) => {
    try {
      const response = await axios.post(
        `${API_URL}/api/admin/users/${userId}/premium`,
        {},
        { withCredentials: true }
      );
      setUsers(users.map(u => 
        u.id === userId ? { ...u, is_premium: response.data.is_premium } : u
      ));
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const banUser = async (userId) => {
    if (!window.confirm('Bannir cet utilisateur ?')) return;
    try {
      await axios.post(
        `${API_URL}/api/admin/users/${userId}/ban`,
        {},
        { withCredentials: true }
      );
      setUsers(users.map(u => 
        u.id === userId ? { ...u, is_banned: true } : u
      ));
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const deleteUser = async (userId) => {
    if (!window.confirm('Supprimer cet utilisateur et toutes ses données ?')) return;
    try {
      await axios.delete(
        `${API_URL}/api/admin/users/${userId}`,
        { withCredentials: true }
      );
      setUsers(users.filter(u => u.id !== userId));
    } catch (error) {
      console.error('Error:', error);
    }
  };

  if (!isAdmin) {
    return (
      <div className="min-h-screen pt-20 flex items-center justify-center" data-testid="admin-unauthorized">
        <div className="text-center">
          <Prohibit size={48} className="mx-auto mb-4 text-red-400" />
          <h2 className="font-heading text-xl font-bold text-[#FFE9C5] mb-2">
            Accès refusé
          </h2>
          <p className="text-[#FFE9C5]/60">
            Vous devez être administrateur pour accéder à cette page
          </p>
        </div>
      </div>
    );
  }

  const filteredUsers = users.filter(u => 
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen pt-20 pb-12 px-4" data-testid="admin-page">
      <div className="max-w-6xl mx-auto">
        <h1 className="font-heading text-3xl font-bold text-[#FFE9C5] mb-2">
          Administration
        </h1>
        <p className="text-[#FFE9C5]/60 mb-8">
          Gérez les utilisateurs et le contenu de la plateforme
        </p>

        {/* Tabs */}
        <div className="flex border-b border-[#B7A486]/20 mb-6">
          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-2 px-6 py-3 transition-colors ${
              activeTab === 'users'
                ? 'text-[#B7A486] border-b-2 border-[#B7A486]'
                : 'text-[#FFE9C5]/60 hover:text-[#FFE9C5]'
            }`}
            data-testid="admin-tab-users"
          >
            <Users size={18} />
            Utilisateurs
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-6">
          <MagnifyingGlass 
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#FFE9C5]/40" 
            size={20} 
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un utilisateur..."
            className="input-field pl-10 w-full max-w-md"
            data-testid="admin-search"
          />
        </div>

        {/* Users Table */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="glass-card p-4 skeleton h-16" />
            ))}
          </div>
        ) : (
          <>
            <div className="glass-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-[#B7A486]/20">
                      <th className="text-left p-4 text-sm font-medium text-[#FFE9C5]/60">Utilisateur</th>
                      <th className="text-left p-4 text-sm font-medium text-[#FFE9C5]/60">Email</th>
                      <th className="text-left p-4 text-sm font-medium text-[#FFE9C5]/60">Rôle</th>
                      <th className="text-left p-4 text-sm font-medium text-[#FFE9C5]/60">Status</th>
                      <th className="text-right p-4 text-sm font-medium text-[#FFE9C5]/60">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map((u) => (
                      <tr 
                        key={u.id} 
                        className="border-b border-[#B7A486]/10 hover:bg-[#B7A486]/5"
                        data-testid={`admin-user-${u.id}`}
                      >
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#B7A486]/20 flex items-center justify-center overflow-hidden">
                              {u.avatar ? (
                                <img src={u.avatar} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <Users size={14} className="text-[#B7A486]" />
                              )}
                            </div>
                            <span className="text-sm text-[#FFE9C5]">{u.name}</span>
                          </div>
                        </td>
                        <td className="p-4 text-sm text-[#FFE9C5]/60">{u.email}</td>
                        <td className="p-4">
                          <span className={`badge ${u.role === 'admin' ? 'bg-red-500/20 text-red-400' : 'bg-[#B7A486]/20 text-[#B7A486]'}`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            {u.is_premium && (
                              <span className="badge badge-premium">
                                <Crown size={12} className="mr-1" weight="fill" />
                                Premium
                              </span>
                            )}
                            {u.is_banned && (
                              <span className="badge bg-red-500/20 text-red-400">Banni</span>
                            )}
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => togglePremium(u.id)}
                              className={`p-2 rounded-lg transition-colors ${
                                u.is_premium 
                                  ? 'bg-[#B7A486]/20 text-[#B7A486]' 
                                  : 'bg-[#050A11]/50 text-[#FFE9C5]/40 hover:text-[#B7A486]'
                              }`}
                              title={u.is_premium ? 'Retirer premium' : 'Donner premium'}
                              data-testid={`toggle-premium-${u.id}`}
                            >
                              <Crown size={16} weight={u.is_premium ? 'fill' : 'regular'} />
                            </button>
                            {u.role !== 'admin' && (
                              <>
                                <button
                                  onClick={() => banUser(u.id)}
                                  className="p-2 rounded-lg bg-[#050A11]/50 text-[#FFE9C5]/40 hover:text-orange-400 transition-colors"
                                  title="Bannir"
                                  data-testid={`ban-user-${u.id}`}
                                >
                                  <Prohibit size={16} />
                                </button>
                                <button
                                  onClick={() => deleteUser(u.id)}
                                  className="p-2 rounded-lg bg-[#050A11]/50 text-[#FFE9C5]/40 hover:text-red-400 transition-colors"
                                  title="Supprimer"
                                  data-testid={`delete-user-${u.id}`}
                                >
                                  <Trash size={16} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-6">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="btn-secondary p-2 disabled:opacity-50"
                >
                  <CaretLeft size={18} />
                </button>
                <span className="px-4 text-[#FFE9C5]/60">{page} / {totalPages}</span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="btn-secondary p-2 disabled:opacity-50"
                >
                  <CaretRight size={18} />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default AdminPage;
