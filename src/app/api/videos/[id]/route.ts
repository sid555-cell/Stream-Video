import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAdminSession } from '@/lib/auth';
import { unlink } from 'fs/promises';
import path from 'path';

export const dynamic = 'force-dynamic';

/**
 * Utility to safely delete local video/thumbnail files on disk
 */
async function deleteLocalFile(fileUrl: string) {
  if (!fileUrl || !fileUrl.startsWith('/uploads/')) return;
  try {
    const absolutePath = path.join(process.cwd(), 'public', fileUrl);
    await unlink(absolutePath);
    console.log(`[File Cleanup] Deleted file: ${absolutePath}`);
  } catch (error) {
    console.error(`[File Cleanup] Error deleting file: ${fileUrl}`, error);
  }
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const resolvedParams = await params;
    const id = resolvedParams.id;
    
    const video = await prisma.video.findUnique({
      where: { id },
    });

    if (!video) {
      return NextResponse.json({ error: 'Video not found.' }, { status: 404 });
    }

    const isAdmin = await verifyAdminSession();
    // Block viewers from reading unpublished videos
    if (!video.published && !isAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized. Video is not published.' },
        { status: 401 }
      );
    }

    return NextResponse.json({ success: true, video });
  } catch (error) {
    console.error('[API Video GET] Error fetching video:', error);
    return NextResponse.json(
      { error: 'Internal server error while fetching video details.' },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const isAuthorized = await verifyAdminSession();
    if (!isAuthorized) {
      return NextResponse.json(
        { error: 'Unauthorized. Admin access required.' },
        { status: 401 }
      );
    }

    const resolvedParams = await params;
    const id = resolvedParams.id;
    const body = await req.json();
    const { 
      title, 
      description, 
      videoUrl, 
      thumbnailUrl, 
      category, 
      tags, 
      duration, 
      published 
    } = body;

    const existingVideo = await prisma.video.findUnique({
      where: { id },
    });

    if (!existingVideo) {
      return NextResponse.json({ error: 'Video not found.' }, { status: 404 });
    }

    // Clean up old media files if they are being replaced
    if (videoUrl && videoUrl !== existingVideo.videoUrl) {
      await deleteLocalFile(existingVideo.videoUrl);
    }
    if (thumbnailUrl && thumbnailUrl !== existingVideo.thumbnailUrl) {
      await deleteLocalFile(existingVideo.thumbnailUrl);
    }

    const updatedVideo = await prisma.video.update({
      where: { id },
      data: {
        title: title !== undefined ? title : existingVideo.title,
        description: description !== undefined ? description : existingVideo.description,
        videoUrl: videoUrl !== undefined ? videoUrl : existingVideo.videoUrl,
        thumbnailUrl: thumbnailUrl !== undefined ? thumbnailUrl : existingVideo.thumbnailUrl,
        category: category !== undefined ? (category || null) : existingVideo.category,
        tags: tags !== undefined ? tags : existingVideo.tags,
        duration: duration !== undefined ? parseFloat(duration) : existingVideo.duration,
        published: published !== undefined ? published : existingVideo.published,
      },
    });

    return NextResponse.json({ success: true, video: updatedVideo });
  } catch (error) {
    console.error('[API Video PUT] Error updating video details:', error);
    return NextResponse.json(
      { error: 'Internal server error while updating video.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const isAuthorized = await verifyAdminSession();
    if (!isAuthorized) {
      return NextResponse.json(
        { error: 'Unauthorized. Admin access required.' },
        { status: 401 }
      );
    }

    const resolvedParams = await params;
    const id = resolvedParams.id;
    
    const video = await prisma.video.findUnique({
      where: { id },
    });

    if (!video) {
      return NextResponse.json({ error: 'Video not found.' }, { status: 404 });
    }

    // Delete local media files
    await deleteLocalFile(video.videoUrl);
    await deleteLocalFile(video.thumbnailUrl);

    // Delete db record
    await prisma.video.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: 'Video and associated local files deleted successfully.' });
  } catch (error) {
    console.error('[API Video DELETE] Error deleting video:', error);
    return NextResponse.json(
      { error: 'Internal server error while deleting video.' },
      { status: 500 }
    );
  }
}
