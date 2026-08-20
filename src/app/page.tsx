'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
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

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const search = searchParams.get('search') || '';
  
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [error, setError] = useState<string | null>(null);

  // Fetch videos whenever search query changes
  useEffect(() => {
    const fetchVideos = async () => {
      setLoading(true);
      setError(null);
      try {
        const url = search 
          ? `/api/videos?search=${encodeURIComponent(search)}`
          : '/api/videos';
        const res = await fetch(url);
        if (!res.ok) {
          throw new Error('Failed to load videos.');
        }
        const data = await res.json();
        setVideos(data.videos || []);
      } catch (err: any) {
        setError(err.message || 'An error occurred.');
      } finally {
        setLoading(false);
      }
    };

    fetchVideos();
    // Reset category filter when search query updates
    setSelectedCategory('All');
  }, [search]);

  // Extract unique categories from all returned videos
  const categories = ['All', ...Array.from(new Set(
    videos
      .map(v => v.category)
      .filter((cat): cat is string => Boolean(cat))
  ))];

  // Filter videos locally by category chip selection
  const filteredVideos = selectedCategory === 'All'
    ? videos
    : videos.filter(v => v.category === selectedCategory);

  // The latest video serves as the "Featured Video" (shown in Hero Banner)
  // Only display the hero banner if search is empty and we have videos
  const featuredVideo = !search && videos.length > 0 ? videos[0] : null;
  // If we have a hero banner, we exclude the featured video from the grid listing below
  const gridVideos = featuredVideo 
    ? filteredVideos.filter(v => v.id !== featuredVideo.id) 
    : filteredVideos;

  if (error) {
    return (
      <div className={styles.emptyState}>
        <h2 className={styles.emptyTitle}>Something went wrong</h2>
        <p className={styles.emptyDesc}>{error}</p>
        <button className={styles.emptyBtn} onClick={() => router.refresh()}>Try Again</button>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Featured Video (Hero) */}
      {featuredVideo && selectedCategory === 'All' && (
        <div 
          className={styles.hero}
          style={{ backgroundImage: `url(${featuredVideo.thumbnailUrl})` }}
        >
          <div className={styles.heroOverlay}></div>
          <div className={styles.heroContent}>
            <span className={styles.heroBadge}>Featured Video</span>
            <h1 className={styles.heroTitle}>{featuredVideo.title}</h1>
            <p className={styles.heroDesc}>{featuredVideo.description}</p>
            <Link href={`/watch/${featuredVideo.id}`} className={styles.heroBtn}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z"/>
              </svg>
              Watch Now
            </Link>
          </div>
        </div>
      )}

      {/* Category Chips Bar */}
      {videos.length > 0 && (
        <div className={styles.categoryBar}>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`${styles.chip} ${selectedCategory === cat ? styles.chipActive : ''}`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Main Listing Section */}
      <div>
        <div className={styles.sectionHeader}>
          <div>
            <h2 className={styles.sectionTitle}>
              {search ? `Search results for "${search}"` : 'All Videos'}
            </h2>
            <p className={styles.sectionSubtitle}>
              {loading ? 'Fetching library...' : `${filteredVideos.length} videos available`}
            </p>
          </div>
        </div>

        {loading ? (
          /* Loading Skeletons */
          <div className="grid-container">
            {[1, 2, 3, 4, 5, 6].map((num) => (
              <div key={num} className={styles.card} style={{ cursor: 'default' }}>
                <div className={`${styles.thumbWrapper} skeleton`} />
                <div className={styles.cardInfo}>
                  <div className="skeleton skeleton-title" style={{ width: '80%' }}></div>
                  <div className="skeleton skeleton-text"></div>
                  <div className="skeleton skeleton-text" style={{ width: '60%' }}></div>
                </div>
              </div>
            ))}
          </div>
        ) : gridVideos.length === 0 && (!featuredVideo || selectedCategory !== 'All') ? (
          /* Empty State */
          <div className={styles.emptyState}>
            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 5.25h16.5m-16.5 4.5h16.5m-16.5 4.5h16.5m-16.5 4.5h16.5" />
            </svg>
            <h2 className={styles.emptyTitle}>No videos found</h2>
            <p className={styles.emptyDesc}>
              We couldn't find any videos matching your search or category selection. Try resetting filters.
            </p>
            {(search || selectedCategory !== 'All') && (
              <button 
                className={styles.emptyBtn}
                onClick={() => {
                  setSelectedCategory('All');
                  if (search) router.push('/');
                }}
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          /* Videos Grid */
          <div className="grid-container">
            {/* If a category is chosen and we are not showing the featured hero, show the full list in the grid */}
            {(selectedCategory !== 'All' ? filteredVideos : gridVideos).map((video) => (
              <Link href={`/watch/${video.id}`} key={video.id} className={styles.card}>
                <div className={styles.thumbWrapper}>
                  <img 
                    src={video.thumbnailUrl} 
                    alt={video.title} 
                    className={styles.cardThumb}
                    loading="lazy"
                  />
                  <span className={styles.durationOverlay}>
                    {formatDuration(video.duration)}
                  </span>
                </div>
                <div className={styles.cardInfo}>
                  <h3 className={styles.cardTitle}>{video.title}</h3>
                  <p className={styles.cardDesc}>{video.description || 'No description provided.'}</p>
                  <div className={styles.cardMeta}>
                    <span>{formatDate(video.createdAt)}</span>
                    {video.category && (
                      <span className={styles.cardCategory}>{video.category}</span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Wrap HomeContent inside a Suspense Boundary to handle searchParams client routing gracefully
export default function HomePage() {
  return (
    <Suspense fallback={
      <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
        <div style={{ height: '350px', background: '#18181b', borderRadius: '18px' }} className="skeleton"></div>
        <div style={{ display: 'flex', gap: '10px' }}>
          {[1,2,3,4].map(n => <div key={n} style={{ width: '80px', height: '36px', borderRadius: '9999px' }} className="skeleton"></div>)}
        </div>
      </div>
    }>
      <HomeContent />
    </Suspense>
  );
}
