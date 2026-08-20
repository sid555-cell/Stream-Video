'use client';

import React, { useRef, useState, useEffect } from 'react';
import styles from './CustomPlayer.module.css';

interface CustomPlayerProps {
  src: string;
  poster: string;
}

export default function CustomPlayer({ src, poster }: CustomPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  // Player States
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1); // 0 to 1
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [bufferedEnd, setBufferedEnd] = useState(0); // in percent
  
  // UI States
  const [showControls, setShowControls] = useState(true);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Mouse idle detection timers
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Reset idle timer and show controls on mouse movement
  const triggerControlsVisibility = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    
    // Only set auto-hide timer if the video is playing
    if (isPlaying) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
        setShowSpeedMenu(false);
      }, 3000);
    }
  };

  useEffect(() => {
    triggerControlsVisibility();
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [isPlaying]);

  // Sync volume state to HTML5 video element
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  // Sync fullscreen change events (e.g. if exited via Esc key)
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
  };

  const handlePlayPauseState = () => {
    if (videoRef.current) {
      setIsPlaying(!videoRef.current.paused);
    }
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    setCurrentTime(videoRef.current.currentTime);
    
    // Update buffered status
    if (videoRef.current.buffered.length > 0 && duration > 0) {
      const end = videoRef.current.buffered.end(videoRef.current.buffered.length - 1);
      setBufferedEnd((end / duration) * 100);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  const handleProgress = () => {
    if (videoRef.current && duration > 0) {
      if (videoRef.current.buffered.length > 0) {
        const end = videoRef.current.buffered.end(videoRef.current.buffered.length - 1);
        setBufferedEnd((end / duration) * 100);
      }
    }
  };

  // Timeline seeking click/drag math helper
  const seekToPosition = (clientX: number) => {
    if (!videoRef.current || !timelineRef.current || duration === 0) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, clickX / rect.width));
    videoRef.current.currentTime = percentage * duration;
    setCurrentTime(percentage * duration);
  };

  const handleTimelineMouseDown = (e: React.MouseEvent) => {
    seekToPosition(e.clientX);
    
    const handleMouseMove = (moveEvent: MouseEvent) => {
      seekToPosition(moveEvent.clientX);
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (val > 0) setIsMuted(false);
  };

  const changeSpeed = (speed: number) => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
      setPlaybackSpeed(speed);
      setShowSpeedMenu(false);
    }
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch((err) => {
        console.error('Error entering fullscreen:', err);
      });
    } else {
      document.exitFullscreen();
    }
  };

  // Scoped Keyboard Shortcuts
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!videoRef.current) return;
    
    // Ignore input focus triggers
    const activeElement = document.activeElement?.tagName;
    if (activeElement === 'INPUT' || activeElement === 'TEXTAREA') return;

    switch (e.key.toLowerCase()) {
      case ' ': // Space: Play/Pause
        e.preventDefault();
        togglePlay();
        triggerControlsVisibility();
        break;
      case 'arrowright': // ArrowRight: Seek forward 10s
        e.preventDefault();
        videoRef.current.currentTime = Math.min(duration, videoRef.current.currentTime + 10);
        triggerControlsVisibility();
        break;
      case 'arrowleft': // ArrowLeft: Seek backward 10s
        e.preventDefault();
        videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
        triggerControlsVisibility();
        break;
      case 'arrowup': // ArrowUp: Volume +10%
        e.preventDefault();
        setVolume(prev => Math.min(1, prev + 0.1));
        setIsMuted(false);
        triggerControlsVisibility();
        break;
      case 'arrowdown': // ArrowDown: Volume -10%
        e.preventDefault();
        setVolume(prev => Math.max(0, prev - 0.1));
        triggerControlsVisibility();
        break;
      case 'm': // M: Mute toggle
        e.preventDefault();
        toggleMute();
        triggerControlsVisibility();
        break;
      case 'f': // F: Fullscreen toggle
        e.preventDefault();
        toggleFullscreen();
        triggerControlsVisibility();
        break;
      default:
        break;
    }
  };

  // Math formatting helpers
  const formatTime = (time: number) => {
    if (isNaN(time) || time <= 0) return '00:00';
    const hrs = Math.floor(time / 3600);
    const mins = Math.floor((time % 3600) / 60);
    const secs = Math.floor(time % 60);

    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div 
      ref={containerRef}
      className={`${styles.playerContainer} ${!showControls && isPlaying ? styles.playerContainerHiddenCursor : ''}`}
      onMouseMove={triggerControlsVisibility}
      onMouseLeave={() => isPlaying && setShowControls(false)}
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      {/* HTML5 Video Element */}
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        className={styles.videoElement}
        onClick={togglePlay}
        onPlay={handlePlayPauseState}
        onPause={handlePlayPauseState}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onProgress={handleProgress}
        playsInline
      />

      {/* Centered Play Button Overlay (when paused) */}
      {!isPlaying && (
        <div className={styles.bigPlayOverlay} onClick={togglePlay}>
          <div className={styles.bigPlayCircle}>
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        </div>
      )}

      {/* Custom Control Bar Overlay */}
      <div className={`${styles.controlsWrapper} ${!showControls && isPlaying ? styles.controlsHidden : ''}`}>
        
        {/* Timeline Slider */}
        <div 
          ref={timelineRef}
          className={styles.timelineContainer}
          onMouseDown={handleTimelineMouseDown}
        >
          <div className={styles.timeline}>
            {/* Buffered Stream Indicator */}
            <div 
              className={styles.bufferFill}
              style={{ width: `${bufferedEnd}%` }}
            />
            {/* Active Progress Stream Fill */}
            <div 
              className={styles.progressFill}
              style={{ width: `${progressPercent}%` }}
            />
            {/* Grabber Scrub Dot */}
            <div 
              className={styles.timelineHandle}
              style={{ left: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Buttons Row */}
        <div className={styles.buttonRow}>
          <div className={styles.leftControls}>
            {/* Play/Pause */}
            <button className={styles.controlBtn} onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'}>
              {isPlaying ? (
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>

            {/* Volume Container */}
            <div className={styles.volumeContainer}>
              <button className={styles.controlBtn} onClick={toggleMute} aria-label="Mute">
                {isMuted || volume === 0 ? (
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.21.05-.42.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z" />
                  </svg>
                ) : volume < 0.5 ? (
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M3 9v6h4l5 5V4L9 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                  </svg>
                )}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className={styles.volumeSlider}
              />
            </div>

            {/* Time Stamp */}
            <div className={styles.timeDisplay}>
              <span>{formatTime(currentTime)}</span>
              <span style={{ margin: '0 4px', color: 'var(--text-muted)' }}>/</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className={styles.rightControls}>
            {/* Speed Rate Control */}
            <div className={styles.speedContainer}>
              <button 
                className={styles.speedBtn} 
                onClick={() => setShowSpeedMenu(!showSpeedMenu)}
              >
                {playbackSpeed === 1 ? 'Speed' : `${playbackSpeed}x`}
              </button>
              
              {showSpeedMenu && (
                <div className={styles.speedMenu}>
                  {[0.5, 1, 1.25, 1.5, 2].map((speed) => (
                    <button
                      key={speed}
                      onClick={() => changeSpeed(speed)}
                      className={`${styles.speedOption} ${playbackSpeed === speed ? styles.speedOptionActive : ''}`}
                    >
                      {speed}x
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Fullscreen Toggle */}
            <button className={styles.controlBtn} onClick={toggleFullscreen} aria-label="Fullscreen">
              {isFullscreen ? (
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z" />
                </svg>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
