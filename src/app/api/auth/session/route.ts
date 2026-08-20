import { NextResponse } from 'next/server';
import { verifyAdminSession } from '@/lib/auth';

export async function GET() {
  try {
    const isAuthenticated = await verifyAdminSession();
    return NextResponse.json({ authenticated: isAuthenticated });
  } catch (error) {
    console.error('[API Auth Session] Error during session verification:', error);
    return NextResponse.json({ authenticated: false });
  }
}
