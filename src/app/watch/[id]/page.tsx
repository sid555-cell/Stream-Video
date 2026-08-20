import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { verifyAdminSession } from '@/lib/auth';
import CustomPlayer from '@/components/CustomPlayer';
import styles from './page.module.css';

export const dynamic = 'force-dynamic';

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

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default async function WatchPage({
  params,
}: {
  params: Promise<{ id: string }> | { id: string };
}) {
  const resolvedParams = await params;
  const id = resolvedParams.id;

  const video = await prisma.video.findUnique({
    where: { id },
  });

  if (!video) {
    notFound();
  }

  const isAdmin = await verifyAdminSession();

  // Access Control: Drafts are only viewable by logged-in Admins
  if (!video.published && !isAdmin) {
    return (
      <div className={styles.errorContainer}>
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--error-color)" strokeWidth="1.5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
        </svg>
        <h2 className={styles.errorTitle}>Access Denied</h2>
        <p className={styles.errorText}>
          This video has not been published yet. If you are the system owner, please log in as an administrator to publish it.
        </p>
        <Link href="/admin/login" className={styles.backBtn}>
          Admin Login
        </Link>
      </div>
    );
  }

  // Fetch up to 6 published related videos (excluding this video itself)
  const relatedVideos = await prisma.video.findMany({
    where: {
      published: true,
      id: { not: id },
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: 6,
  });

  const tagsList = video.tags
    ? video.tags.split(',').map((t) => t.trim()).filter(Boolean)
    : [];

  return (
    <div className={styles.watchLayout}>
      {/* Left Main Column: Custom Player and metadata details */}
      <div className={styles.mainColumn}>
        <CustomPlayer src={video.videoUrl} poster={video.thumbnailUrl} />

        <h1 className={styles.title}>{video.title}</h1>
        
        <div className={styles.metaRow}>
          {video.category && (
            <span className={styles.categoryBadge}>{video.category}</span>
          )}
          {video.category && <span className={styles.divider}></span>}
          <span>Uploaded on {formatDate(video.createdAt)}</span>
          {!video.published && (
            <>
              <span className={styles.divider}></span>
              <span style={{ color: 'var(--warning-color)', fontWeight: 'bold' }}>[DRAFT]</span>
            </>
          )}
        </div>

        <div className={styles.descriptionPanel}>
          <h3 className={styles.descriptionTitle}>Description</h3>
          <p className={styles.descriptionText}>
            {video.description || 'No description provided for this video.'}
          </p>
          {tagsList.length > 0 && (
            <div className={styles.tagsRow}>
              {tagsList.map((tag) => (
                <span key={tag} className={styles.tag}>
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Related Videos sidebar list */}
      <div className={styles.sidebarColumn}>
        <h2 className={styles.sidebarTitle}>Up Next</h2>
        
        {relatedVideos.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            No other videos published yet.
          </p>
        ) : (
          <div className={styles.relatedList}>
            {relatedVideos.map((item) => (
              <Link href={`/watch/${item.id}`} key={item.id} className={styles.relatedCard}>
                <div className={styles.relatedThumbWrapper}>
                  <img
                    src={item.thumbnailUrl}
                    alt={item.title}
                    className={styles.relatedThumb}
                  />
                  <span className={styles.relatedDuration}>
                    {formatDuration(item.duration)}
                  </span>
                </div>
                <div className={styles.relatedInfo}>
                  <h3 className={styles.relatedTitle}>{item.title}</h3>
                  <div className={styles.relatedMeta}>
                    <span>{formatDate(item.createdAt)}</span>
                    {item.category && (
                      <span style={{ color: 'var(--text-secondary)' }}>{item.category}</span>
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
