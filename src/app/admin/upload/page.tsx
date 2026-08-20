'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from '../form.module.css';

interface Toast {
  message: string;
  type: 'success' | 'error' | 'info';
}

export default function UploadVideoPage() {
  const router = useRouter();
  
  // Auth state
  const [checkingSession, setCheckingSession] = useState(true);

  // Form Fields State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState('');
  const [published, setPublished] = useState(false);
  const [duration, setDuration] = useState<number>(0);

  // Files State
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);

  // Upload Tracking State
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');

  // Toast notifications State
  const [toast, setToast] = useState<Toast | null>(null);

  // Hidden File Inputs Refs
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

  // Auth redirect check
  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch('/api/auth/session');
        const data = await res.json();
        if (!res.ok || !data.authenticated) {
          router.push('/admin/login');
        }
      } catch (e) {
        router.push('/admin/login');
      } finally {
        setCheckingSession(false);
      }
    };
    checkAuth();
  }, [router]);

  // Read video duration in client browser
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
        console.log(`[Duration Reader] Extracted: ${tempVideo.duration} seconds`);
      };

      tempVideo.onerror = () => {
        showToast('Error reading video file metadata.', 'error');
        URL.revokeObjectURL(objectUrl);
      };
    } catch (err) {
      console.error('Failed to read video duration:', err);
    }

    // Auto-fill title if empty
    if (!title) {
      const baseName = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
      setTitle(baseName);
    }
  };

  const handleThumbnailSelect = (file: File) => {
    if (!file) return;
    setThumbnailFile(file);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!videoFile) {
      showToast('Please select a video file to upload.', 'error');
      return;
    }
    if (!thumbnailFile) {
      showToast('Please select a thumbnail image.', 'error');
      return;
    }
    if (!title.trim()) {
      showToast('Please enter a video title.', 'error');
      return;
    }

    setUploading(true);
    setUploadProgress(0);
    setStatusMessage('Uploading files to server...');

    try {
      // 1. Upload media files via XHR to support progress updates
      const uploadData = new FormData();
      uploadData.append('video', videoFile);
      uploadData.append('thumbnail', thumbnailFile);

      const urls = await new Promise<{ videoUrl: string; thumbnailUrl: string }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/upload');

        // Track upload progress in real-time
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const percentage = Math.round((event.loaded / event.total) * 100);
            setUploadProgress(percentage);
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const res = JSON.parse(xhr.responseText);
              resolve(res);
            } catch (err) {
              reject(new Error('Failed to parse upload server response.'));
            }
          } else {
            try {
              const res = JSON.parse(xhr.responseText);
              reject(new Error(res.error || 'File upload failed.'));
            } catch {
              reject(new Error(`Upload failed with status code ${xhr.status}.`));
            }
          }
        };

        xhr.onerror = () => reject(new Error('Network error during upload.'));
        xhr.send(uploadData);
      });

      setStatusMessage('Creating database record...');

      // 2. Insert video metadata row into database
      const dbRes = await fetch('/api/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category: category.trim() || null,
          tags: tags.trim(),
          videoUrl: urls.videoUrl,
          thumbnailUrl: urls.thumbnailUrl,
          duration,
          published,
        }),
      });

      const dbData = await dbRes.json();
      if (!dbRes.ok) {
        throw new Error(dbData.error || 'Failed to save video details.');
      }

      showToast('Video uploaded and published successfully!', 'success');
      setStatusMessage('Upload complete! Redirecting...');
      
      // Delay redirect to allow the user to read success status
      setTimeout(() => {
        router.push('/admin/dashboard');
        router.refresh();
      }, 1000);

    } catch (error: any) {
      console.error('[Upload Submit] Error:', error);
      showToast(error.message || 'An error occurred during submission.', 'error');
      setUploading(false);
      setUploadProgress(0);
      setStatusMessage('');
    }
  };

  if (checkingSession) {
    return (
      <div className={styles.container} style={{ textAlign: 'center', marginTop: '100px' }}>
        <p style={{ color: 'var(--text-muted)' }}>Checking authorization...</p>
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
          <h1 className={styles.title}>Upload Video</h1>
          <p className={styles.subtitle}>Add a new video and thumbnail image to your streaming platform</p>
        </div>

        <form onSubmit={handleFormSubmit} className={styles.form}>
          
          {/* Drag & Drop Video File select */}
          <div className={styles.formGroup}>
            <label className={styles.label}>Video File</label>
            <input 
              type="file" 
              ref={videoInputRef}
              accept="video/mp4,video/mkv,video/webm,video/quicktime"
              style={{ display: 'none' }}
              onChange={(e) => e.target.files && handleVideoSelect(e.target.files[0])}
              disabled={uploading}
            />
            {videoFile ? (
              <div className={styles.selectedFileInfo}>
                <div style={{ overflow: 'hidden' }}>
                  <p className={styles.fileName}>{videoFile.name}</p>
                  <p className={styles.fileSize}>
                    {(videoFile.size / (1024 * 1024)).toFixed(2)} MB 
                    {duration > 0 && ` | duration: ${Math.round(duration)}s`}
                  </p>
                </div>
                <span 
                  className={styles.removeFileBtn}
                  onClick={() => !uploading && setVideoFile(null)}
                >
                  Change
                </span>
              </div>
            ) : (
              <div 
                className={styles.fileUploadZone}
                onClick={() => videoInputRef.current?.click()}
              >
                <svg className={styles.fileUploadIcon} fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 20.25h12m-7.5-3v-3h3v3m-3-10.5v-3h3v3M12 3v14.25m0 0l-3-3m3 3l3-3" />
                </svg>
                <p className={styles.fileUploadText}>
                  Drag and drop video file, or <strong>browse files</strong>
                </p>
                <p className={styles.fileUploadHint}>Supports MP4, MKV, WEBM, MOV (Max recommended: 500MB)</p>
              </div>
            )}
          </div>

          {/* Drag & Drop Thumbnail File select */}
          <div className={styles.formGroup}>
            <label className={styles.label}>Video Thumbnail</label>
            <input 
              type="file" 
              ref={thumbnailInputRef}
              accept="image/jpeg,image/png,image/webp"
              style={{ display: 'none' }}
              onChange={(e) => e.target.files && handleThumbnailSelect(e.target.files[0])}
              disabled={uploading}
            />
            {thumbnailFile ? (
              <div className={styles.selectedFileInfo}>
                <div style={{ overflow: 'hidden' }}>
                  <p className={styles.fileName}>{thumbnailFile.name}</p>
                  <p className={styles.fileSize}>{(thumbnailFile.size / 1024).toFixed(1)} KB</p>
                </div>
                <span 
                  className={styles.removeFileBtn}
                  onClick={() => !uploading && setThumbnailFile(null)}
                >
                  Change
                </span>
              </div>
            ) : (
              <div 
                className={styles.fileUploadZone}
                onClick={() => thumbnailInputRef.current?.click()}
              >
                <svg className={styles.fileUploadIcon} fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                </svg>
                <p className={styles.fileUploadText}>
                  Drag and drop thumbnail image, or <strong>browse files</strong>
                </p>
                <p className={styles.fileUploadHint}>Supports JPG, PNG, WEBP (Recommended aspect ratio 16:9)</p>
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
              disabled={uploading}
              placeholder="Enter descriptive video title"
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
              disabled={uploading}
              placeholder="Provide a detailed description of this video (supports multi-line text)"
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
                disabled={uploading}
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
                disabled={uploading}
                placeholder="e.g. vlog, summer, tour"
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
                disabled={uploading}
                style={{ width: '18px', height: '18px', cursor: 'pointer' }}
              />
              <div>
                <p style={{ fontWeight: 'bold' }}>Publish Immediately</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  If unchecked, this video will be saved as a draft and hidden from visitors.
                </p>
              </div>
            </label>
          </div>

          {/* Real-time upload progress indicators */}
          {uploading && (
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
              disabled={uploading}
            >
              {uploading ? 'Processing...' : 'Start Upload'}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
