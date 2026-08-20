import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const category = searchParams.get('category') || '';
    const tag = searchParams.get('tag') || '';
    
    // Check if the current session is an admin
    const isAdmin = await verifyAdminSession();

    // Build the query where clause
    const where: any = {};

    // Non-admins can only see published videos
    if (!isAdmin) {
      where.published = true;
    }

    // Filter by title search term
    if (search) {
      where.title = {
        contains: search,
      };
    }

    // Filter by category
    if (category) {
      where.category = category;
    }

    const videos = await prisma.video.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
    });

    // Client-side tag filtering (or we can filter tags in JavaScript to support CSV matching)
    let filteredVideos = videos;
    if (tag) {
      const lowerTag = tag.toLowerCase();
      filteredVideos = videos.filter(video => 
        video.tags.split(',').map((t: string) => t.trim().toLowerCase()).includes(lowerTag)
      );
    }

    return NextResponse.json({ success: true, videos: filteredVideos });
  } catch (error) {
    console.error('[API Videos GET] Error fetching videos:', error);
    return NextResponse.json(
      { error: 'Internal server error while fetching videos.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    // Require admin session
    const isAdmin = await verifyAdminSession();
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Unauthorized. Admin access required.' },
        { status: 401 }
      );
    }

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

    // Validate fields
    if (!title || !videoUrl || !thumbnailUrl) {
      return NextResponse.json(
        { error: 'Title, video file, and thumbnail image are required.' },
        { status: 400 }
      );
    }

    const video = await prisma.video.create({
      data: {
        title,
        description: description || '',
        videoUrl,
        thumbnailUrl,
        category: category || null,
        tags: tags || '',
        duration: duration ? parseFloat(duration) : 0.0,
        published: published || false,
      },
    });

    return NextResponse.json({ success: true, video });
  } catch (error) {
    console.error('[API Videos POST] Error creating video record:', error);
    return NextResponse.json(
      { error: 'Internal server error while creating video.' },
      { status: 500 }
    );
  }
}
