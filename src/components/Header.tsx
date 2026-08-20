'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import styles from './Header.module.css';

export default function Header() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);

  // Sync the query parameter with state
  useEffect(() => {
    setSearchQuery(searchParams.get('search') || '');
  }, [searchParams]);

  // Check if admin is authenticated
  const checkSession = async () => {
    try {
      const res = await fetch('/api/auth/session');
      const data = await res.json();
      setIsAdmin(data.authenticated);
    } catch (e) {
      setIsAdmin(false);
    }
  };

  useEffect(() => {
    checkSession();
    // Run checks periodically to keep session in sync
    const interval = setInterval(checkSession, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/?search=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      router.push('/');
    }
  };

  const handleLogout = async () => {
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (res.ok) {
        setIsAdmin(false);
        router.push('/admin/login');
        router.refresh();
      }
    } catch (error) {
      console.error('[Header] Logout failed:', error);
    }
  };

  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <div className={styles.logoArea}>
          <Link href="/" className={styles.logo}>
            StreamWave<span className={styles.logoDot}></span>
          </Link>
        </div>

        <form onSubmit={handleSearch} className={styles.searchForm}>
          <input
            type="text"
            placeholder="Search by title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={styles.searchInput}
          />
          <svg
            className={styles.searchIcon}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </form>

        <nav className={styles.navLinks}>
          <Link href="/" className={styles.navLink}>
            Home
          </Link>
          {isAdmin ? (
            <>
              <Link href="/admin/dashboard" className={styles.adminBtn}>
                Dashboard
              </Link>
              <button onClick={handleLogout} className={styles.logoutBtn}>
                Logout
              </button>
            </>
          ) : (
            <Link href="/admin/login" className={styles.navLink}>
              Admin
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
