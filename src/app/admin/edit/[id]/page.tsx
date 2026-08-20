'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import styles from '../../form.module.css';

interface Toast {
  message: string;
  type: 'success' | 'error' | 'info';
}

interface VideoData {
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

export default function EditVideoPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  // Auth and Loading state
  const [checkingSession, setCheckingSession] = useState(true);
  const [fetchingData, setFetchingData] = useState(true);

  // Form Fields State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState('');
  const [published, setPublished] = useState(false);
  const [duration, setDuration] = useState<number>(0);
  
  // Existing files info (fetched from server)
  const [existingVideoUrl, setExistingVideoUrl] = useState('');
  const [existingThumbnailUrl, setExistingThumbnailUrl] = useState('');

  // Replacement Files State (Optional)
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);

  // Upload/Saving progress states
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');

  // Toast State
  const [toast, setToast] = useState<Toast | null>(null);

  // Input Refs
  const videoInputRef = useRef<HTMLInputElement>(null);
  const thumbnailInputRef = useRef<HTMLInputElement>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Auth check & load video details
  useEffect(() => {
    const initPage = async () => {
      try {
        // 1. Check auth session
        const authRes = await fetch('/api/auth/session');
        const authData = await authRes.json();
        if (!authRes.ok || !authData.authenticated) {
          router.push('/admin/login');
          return;
        }
        setCheckingSession(false);

        // 2. Fetch video details
        const videoRes = await fetch(`/api/videos/${id}`);
        const videoData = await videoRes.json();

        if (!videoRes.ok) {
          throw new Error(videoData.error || 'Failed to load video details.');
        }

        const v = videoData.video as VideoData;
        setTitle(v.title);
        setDescription(v.description || '');
        setCategory(v.category || '');
        setTags(v.tags || '');
        setPublished(v.published);
        setDuration(v.duration);
        setExistingVideoUrl(v.videoUrl);
        setExistingThumbnailUrl(v.thumbnailUrl);

      } catch (err: any) {
        console.error('[Edit Page Init]', err);
        showToast(err.message || 'Error loading data.', 'error');
      } finally {
        setFetchingData(false);
      }
    };

    if (id) {
      initPage();
    }
  }, [id, router]);

  // Extract duration on new video select
  const handleVideoSelect = (file: File) => {
    if (!file) return;
    setVideoFile(file);

    try {
      const objectUrl = URL.createObjectURL(file);
      const tempVideo = document.createElement('video');
      tempVideo.src = objectUrl;
      tempVideo.preload = 'metadata';

      tempVideo.onloadedmetadata = () => {
        setDuration(tempVideo.duration);
        URL.revokeObjectURL(objectUrl);
        console.log(`[Duration Reader] Extracted new duration: ${tempVideo.duration}s`);
      };

      tempVideo.onerror = () => {
        showToast('Error reading new video file.', 'error');
        URL.revokeObjectURL(objectUrl);
      };
    } catch (err) {
      console.error(err);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      showToast('Please enter a video title.', 'error');
      return;
    }

    setSaving(true);
    setUploadProgress(0);
    setStatusMessage('Saving details...');

    try {
      let finalVideoUrl = existingVideoUrl;
      let finalThumbnailUrl = existingThumbnailUrl;

      // 1. If new files are selected, upload them first
      if ((videoFile && videoFile.size > 0) || (thumbnailFile && thumbnailFile.size > 0)) {
        setStatusMessage('Uploading files...');
        
        const uploadData = new FormData();
        if (videoFile) uploadData.append('video', videoFile);
        if (thumbnailFile) uploadData.append('thumbnail', thumbnailFile);

        const urls = await new Promise<{ videoUrl?: string; thumbnailUrl?: string }>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', '/api/upload');

          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              const percentage = Math.round((event.loaded / event.total) * 100);
              setUploadProgress(percentage);
            }
          };

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try {
                resolve(JSON.parse(xhr.responseText));
              } catch {
                reject(new Error('Parse error on upload response.'));
              }
            } else {
              try {
                const res = JSON.parse(xhr.responseText);
                reject(new Error(res.error || 'File upload failed.'));
              } catch {
                reject(new Error('Upload failed.'));
              }
            }
          };

          xhr.onerror = () => reject(new Error('Network error during upload.'));
          xhr.send(uploadData);
        });

        if (urls.videoUrl) finalVideoUrl = urls.videoUrl;
        if (urls.thumbnailUrl) finalThumbnailUrl = urls.thumbnailUrl;
      }

      setStatusMessage('Saving video updates to database...');

      // 2. Submit database updates
      const dbRes = await fetch(`/api/videos/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category: category.trim() || null,
          tags: tags.trim(),
          videoUrl: finalVideoUrl,
          thumbnailUrl: finalThumbnailUrl,
          duration,
          published,
        }),
      });

      const dbData = await dbRes.json();
      if (!dbRes.ok) {
        throw new Error(dbData.error || 'Failed to update video record.');
      }

      showToast('Video details updated successfully!', 'success');
      setStatusMessage('Updates saved! Redirecting...');

      setTimeout(() => {
        router.push('/admin/dashboard');
        router.refresh();
      }, 1000);

    } catch (err: any) {
      console.error('[Edit Submit] Error:', err);
      showToast(err.message || 'An error occurred while saving.', 'error');
      setSaving(false);
      setUploadProgress(0);
      setStatusMessage('');
    }
  };

  if (checkingSession || fetchingData) {
    return (
      <div className={styles.container} style={{ textAlign: 'center', marginTop: '100px' }}>
        <p style={{ color: 'var(--text-muted)' }}>Loading video details...</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Toast Notification */}
      {toast && (
        <div className="toast-container">
          <div className={`toast ${toast.type === 'success' ? 'success' : toast.type === 'error' ? 'error' : 'info'}`}>
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      <Link href="/admin/dashboard" className={styles.backLink}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
        </svg>
        Back to Dashboard
      </Link>

      <div className={styles.formCard}>
        <div className={styles.titleArea}>
          <h1 className={styles.title}>Edit Video Details</h1>
          <p className={styles.subtitle}>Modify description, category, tags, or replace media files</p>
        </div>

        <form onSubmit={handleFormSubmit} className={styles.form}>
          
          {/* Replace Video File (Optional) */}
          <div className={styles.formGroup}>
            <label className={styles.label}>Replace Video File (Optional)</label>
            <input
              type="file"
              ref={videoInputRef}
              accept="video/mp4,video/mkv,video/webm,video/quicktime"
              style={{ display: 'none' }}
              onChange={(e) => e.target.files && handleVideoSelect(e.target.files[0])}
              disabled={saving}
            />
            {videoFile ? (
              <div className={styles.selectedFileInfo}>
                <div style={{ overflow: 'hidden' }}>
                  <p className={styles.fileName}>New: {videoFile.name}</p>
                  <p className={styles.fileSize}>
                    {(videoFile.size / (1024 * 1024)).toFixed(2)} MB 
                    {duration > 0 && ` | duration: ${Math.round(duration)}s`}
                  </p>
                </div>
                <span className={styles.removeFileBtn} onClick={() => !saving && setVideoFile(null)}>Cancel</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div 
                  className={styles.fileUploadZone}
                  onClick={() => videoInputRef.current?.click()}
                  style={{ padding: '16px' }}
                >
                  <p className={styles.fileUploadText}>
                    Click to <strong>replace video file</strong>
                  </p>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  Current file: {existingVideoUrl}
                </span>
              </div>
            )}
          </div>

          {/* Replace Thumbnail File (Optional) */}
          <div className={styles.formGroup}>
            <label className={styles.label}>Replace Thumbnail Image (Optional)</label>
            <input
              type="file"
              ref={thumbnailInputRef}
              accept="image/jpeg,image/png,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => e.target.files && setThumbnailFile(e.target.files[0])}
              disabled={saving}
            />
            {thumbnailFile ? (
              <div className={styles.selectedFileInfo}>
                <div style={{ overflow: 'hidden' }}>
                  <p className={styles.fileName}>New: {thumbnailFile.name}</p>
                  <p className={styles.fileSize}>{(thumbnailFile.size / 1024).toFixed(1)} KB</p>
                </div>
                <span className={styles.removeFileBtn} onClick={() => !saving && setThumbnailFile(null)}>Cancel</span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div 
                  className={styles.fileUploadZone}
                  onClick={() => thumbnailInputRef.current?.click()}
                  style={{ padding: '16px' }}
                >
                  <p className={styles.fileUploadText}>
                    Click to <strong>replace thumbnail image</strong>
                  </p>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  Current image: {existingThumbnailUrl}
                </span>
              </div>
            )}
          </div>

          {/* Title Field */}
          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="title">Video Title</label>
            <input
              className={styles.input}
              type="text"
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={saving}
              placeholder="Enter video title"
              required
            />
          </div>

          {/* Description Field */}
          <div className={styles.formGroup}>
            <label className={styles.label} htmlFor="description">Description</label>
            <textarea
              className={styles.textarea}
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={saving}
              placeholder="Provide a description of this video"
            />
          </div>

          {/* Category & Tags Row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="category">Category</label>
              <input
                className={styles.input}
                type="text"
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={saving}
                placeholder="e.g. Travel, Tech"
              />
            </div>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="tags">Tags (Comma-separated)</label>
              <input
                className={styles.input}
                type="text"
                id="tags"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                disabled={saving}
                placeholder="e.g. vlog, summer"
              />
            </div>
          </div>

          {/* Publish Toggle switch */}
          <div className={styles.checkboxGroup}>
            <label className={styles.label} style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                disabled={saving}
                style={{ width: '18px', height: '18px', cursor: 'pointer' }}
              />
              <div>
                <p style={{ fontWeight: 'bold' }}>Published</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  If unchecked, this video will be saved as a draft and hidden from visitors.
                </p>
              </div>
            </label>
          </div>

          {/* Real-time upload progress indicators */}
          {saving && uploadProgress > 0 && (
            <div className={styles.progressContainer}>
              <div className={styles.progressLabelRow}>
                <span>{statusMessage}</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className={styles.progressBarTrack}>
                <div 
                  className={styles.progressBarFill} 
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Form controls row */}
          <div className={styles.actionsRow}>
            <Link href="/admin/dashboard" className={styles.cancelBtn}>
              Cancel
            </Link>
            <button 
              className={styles.submitBtn} 
              type="submit" 
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
