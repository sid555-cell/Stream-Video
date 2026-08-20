import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "StreamWave | Self-Hosted Video Streaming",
  description: "Watch premium uploaded videos instantly without any login or registration.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="app-container">
          <Suspense fallback={
            <header style={{ 
              height: '72px', 
              background: 'rgba(9, 9, 11, 0.8)', 
              borderBottom: '1px solid rgba(255, 255, 255, 0.08)' 
            }}></header>
          }>
            <Header />
          </Suspense>
          <main className="main-content">
            {children}
          </main>
          <footer style={{
            textAlign: 'center',
            padding: '32px 16px',
            borderTop: '1px solid var(--border-color)',
            color: 'var(--text-muted)',
            fontSize: '0.85rem',
            marginTop: 'auto',
            fontFamily: 'var(--font-body)'
          }}>
            <p>&copy; {new Date().getFullYear()} StreamWave. All rights reserved.</p>
          </footer>
        </div>
      </body>
    </html>
  );
}
