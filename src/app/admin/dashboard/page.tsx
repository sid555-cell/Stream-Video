'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from './page.module.css';

interface Video {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  thumbnailUrl: string;
  category: string | null;
  tags: string;
  duration: number;
  published: boolean;
  createdAt: string;
}

interface Toast {
  message: string;
  type: 'success' | 'error' | 'info';
}

function formatDuration(seconds: number): string {
  if (isNaN(seconds) || seconds <= 0) return '0:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  
  // Auth & Page state
  const [loading, setLoading] = useState(true);
  const [videos, setVideos] = useState<Video[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Deletion modal state
  const [videoToDelete, setVideoToDelete] = useState<Video | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Custom Toast State
  const [toast, setToast] = useState<Toast | null>(null);

  // Show a toast message briefly
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Auth verification & initial fetch
  useEffect(() => {
    const initDashboard = async () => {
      try {
        // 1. Check session
        const authRes = await fetch('/api/auth/session');
        const authData = await authRes.json();
        
        if (!authRes.ok || !authData.authenticated) {
          router.push('/admin/login');
          return;
        }

        // 2. Fetch all videos
        const videosRes = await fetch('/api/videos');
        if (!videosRes.ok) {
          throw new Error('Failed to fetch videos.');
        }
        const videosData = await videosRes.json();
        setVideos(videosData.videos || []);
      } catch (err: any) {
        setError(err.message || 'An error occurred during dashboard setup.');
        showToast('Error loading library.', 'error');
      } finally {
        setLoading(false);
      }
    };

    initDashboard();
  }, [router]);

  // Toggle publish state inline
  const togglePublish = async (id: string, currentStatus: boolean) => {
    try {
      const res = await fetch(`/api/videos/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ published: !currentStatus }),
      });

      if (!res.ok) {
        throw new Error('Failed to update status.');
      }

      // Update state immediately
      setVideos((prev) =>
        prev.map((v) => (v.id === id ? { ...v, published: !currentStatus } : v))
      );
      showToast(
        !currentStatus ? 'Video published successfully!' : 'Video set to draft.',
        'success'
      );
    } catch (err) {
      showToast('Failed to update publication status.', 'error');
    }
  };

  // Confirm delete handler
  const handleDeleteConfirm = async () => {
    if (!videoToDelete) return;
    setDeleting(true);

    try {
      const res = await fetch(`/api/videos/${videoToDelete.id}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        throw new Error('Deletion failed.');
      }

      setVideos((prev) => prev.filter((v) => v.id !== videoToDelete.id));
      showToast('Video and files deleted successfully.', 'success');
      setVideoToDelete(null);
    } catch (err) {
      showToast('Failed to delete video.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  // Compile categories list
  const categories = ['All', ...Array.from(new Set(
    videos.map((v) => v.category).filter((cat): cat is string => Boolean(cat))
  ))];

  // Perform search / category filtering
  const filteredVideos = videos.filter((video) => {
    const matchesSearch = video.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (video.description && video.description.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCategory = selectedCategory === 'All' || video.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Calculate quick stats
  const totalCount = videos.length;
  const publishedCount = videos.filter((v) => v.published).length;
  const draftCount = totalCount - publishedCount;

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '32px', padding: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="skeleton skeleton-title" style={{ width: '200px' }}></div>
          <div className="skeleton" style={{ width: '120px', height: '40px', borderRadius: '20px' }}></div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
          {[1,2,3].map(n => <div key={n} style={{ height: '100px', borderRadius: '12px' }} className="skeleton"></div>)}
        </div>
        <div style={{ height: '300px', borderRadius: '12px' }} className="skeleton"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.tableContainer} style={{ padding: '40px', textAlign: 'center' }}>
        <h2 style={{ color: 'var(--error-color)', marginBottom: '16px' }}>Dashboard Error</h2>
        <p style={{ color: 'var(--text-secondary)' }}>{error}</p>
      </div>
    );
  }

  return (
    <div style={{ animation: 'fade-in 0.4s ease forwards' }}>
      {/* Toast Notification */}
      {toast && (
        <div className="toast-container">
          <div className={`toast ${toast.type === 'success' ? 'success' : toast.type === 'error' ? 'error' : 'info'}`}>
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {videoToDelete && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h2 className={styles.modalTitle}>Delete Video?</h2>
            <p className={styles.modalText}>
              Are you sure you want to delete <strong>"{videoToDelete.title}"</strong>?
              This action is permanent and will delete the video record and its uploaded files from disk.
            </p>
            <div className={styles.modalActions}>
              <button 
                className={styles.actionBtn} 
                onClick={() => setVideoToDelete(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button 
                className={styles.confirmDeleteBtn} 
                onClick={handleDeleteConfirm}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header section */}
      <div className={styles.dashboardHeader}>
        <div>
          <h1 className={styles.title}>Admin Dashboard</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '4px' }}>
            Manage uploads, edit video information, and publish updates
          </p>
        </div>
        <Link href="/admin/upload" className={styles.uploadBtn}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          Upload Video
        </Link>
      </div>

      {/* Quick Stats overview cards */}
      <div className={styles.statsRow}>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Total Library</span>
          <span className={styles.statValue}>{totalCount}</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Published Videos</span>
          <span className={styles.statValue} style={{ color: 'var(--success-color)' }}>{publishedCount}</span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Draft / Secret</span>
          <span className={styles.statValue} style={{ color: 'var(--warning-color)' }}>{draftCount}</span>
        </div>
      </div>

      {/* Filter and search bar */}
      <div className={styles.filterBar}>
        <input
          type="text"
          placeholder="Filter by title or description..."
          className={styles.searchInput}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {categories.length > 1 && (
          <select
            className={styles.selectInput}
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Videos List Table */}
      {filteredVideos.length === 0 ? (
        <div className={styles.tableContainer} style={{ padding: '60px 20px', textAlign: 'center' }}>
          <p style={{ color: 'var(--text-muted)' }}>No videos found matching your filters.</p>
        </div>
      ) : (
        <div className={styles.tableContainer}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.th}>Video</th>
                <th className={styles.th}>Category</th>
                <th className={styles.th}>Duration</th>
                <th className={styles.th}>Publish Status</th>
                <th className={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredVideos.map((video) => (
                <tr key={video.id} className={styles.tr}>
                  <td className={styles.td}>
                    <div className={styles.videoCell}>
                      <img
                        src={video.thumbnailUrl}
                        alt=""
                        className={styles.cellThumb}
                      />
                      <div style={{ overflow: 'hidden' }}>
                        <div className={styles.cellTitle} title={video.title}>
                          {video.title}
                        </div>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {new Date(video.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className={styles.td}>
                    <span style={{ color: video.category ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                      {video.category || 'None'}
                    </span>
                  </td>
                  <td className={styles.td}>
                    {formatDuration(video.duration)}
                  </td>
                  <td className={styles.td}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <label className={styles.switch}>
                        <input
                          type="checkbox"
                          checked={video.published}
                          onChange={() => togglePublish(video.id, video.published)}
                        />
                        <span className={styles.slider}></span>
                      </label>
                      <span className={`${styles.statusLabel} ${video.published ? styles.statusPublished : styles.statusDraft}`}>
                        {video.published ? 'Published' : 'Draft'}
                      </span>
                    </div>
                  </td>
                  <td className={styles.td}>
                    <div className={styles.actions}>
                      <Link 
                        href={`/admin/edit/${video.id}`} 
                        className={styles.actionBtn}
                      >
                        Edit
                      </Link>
                      <button
                        className={`${styles.actionBtn} ${styles.deleteBtn}`}
                        onClick={() => setVideoToDelete(video)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
