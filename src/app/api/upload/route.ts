import { NextResponse } from 'next/server';
import { verifyAdminSession } from '@/lib/auth';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';

// Force dynamic route execution (disable static build rendering)
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    // 1. Verify admin authorization
    const isAuthorized = await verifyAdminSession();
    if (!isAuthorized) {
      return NextResponse.json(
        { error: 'Unauthorized. Admin access required.' },
        { status: 401 }
      );
    }

    // 2. Parse form data
    const formData = await req.formData();
    const videoFile = formData.get('video') as File | null;
    const thumbnailFile = formData.get('thumbnail') as File | null;

    const urls: { videoUrl?: string; thumbnailUrl?: string } = {};

    // 3. Handle video upload
    if (videoFile && videoFile.size > 0) {
      const bytes = await videoFile.arrayBuffer();
      const buffer = Buffer.from(bytes);

      const ext = path.extname(videoFile.name) || '.mp4';
      const filename = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}${ext}`;
      const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'videos');
      
      // Ensure directory exists
      await mkdir(uploadDir, { recursive: true });

      const filePath = path.join(uploadDir, filename);
      await writeFile(filePath, buffer);

      urls.videoUrl = `/uploads/videos/${filename}`;
    }

    // 4. Handle thumbnail upload
    if (thumbnailFile && thumbnailFile.size > 0) {
      const bytes = await thumbnailFile.arrayBuffer();
      const buffer = Buffer.from(bytes);

      const ext = path.extname(thumbnailFile.name) || '.jpg';
      const filename = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}${ext}`;
      const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'thumbnails');

      // Ensure directory exists
      await mkdir(uploadDir, { recursive: true });

      const filePath = path.join(uploadDir, filename);
      await writeFile(filePath, buffer);

      urls.thumbnailUrl = `/uploads/thumbnails/${filename}`;
    }

    if (Object.keys(urls).length === 0) {
      return NextResponse.json(
        { error: 'No files uploaded or file is empty.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, ...urls });
  } catch (error) {
    console.error('[API Upload] Error uploading file(s):', error);
    return NextResponse.json(
      { error: 'Internal server error during upload.' },
      { status: 500 }
    );
  }
}
