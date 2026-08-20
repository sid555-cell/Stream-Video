import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'streamwave_fallback_secret_key_12345';

export interface AdminPayload {
  id: string;
  username: string;
}

/**
 * Sign a new JWT token for admin session
 */
export function signToken(payload: AdminPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

/**
 * Verify token authenticity and return decoded payload
 */
export function verifyToken(token: string): AdminPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AdminPayload;
  } catch (error) {
    return null;
  }
}

/**
 * Checks the request cookies for a valid session token
 * Returns true if authenticated, false otherwise
 */
export async function verifyAdminSession(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('admin_session')?.value;
    if (!token) return false;

    const payload = verifyToken(token);
    return payload !== null;
  } catch (error) {
    return false;
  }
}
