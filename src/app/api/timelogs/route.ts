import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const userIdFilter = searchParams.get('userId');
    const projectIdFilter = searchParams.get('projectId');

    let whereClause: any = {};

    if (session.role === 'EMPLOYEE') {
      whereClause.userId = session.userId;
    } else if (session.role === 'ADMIN') {
      if (userIdFilter) {
        whereClause.userId = userIdFilter;
      }
      if (projectIdFilter) {
        whereClause.projectId = projectIdFilter;
      }
    }

    const timeLogs = await prisma.timeLog.findMany({
      where: whereClause,
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        startTime: 'desc',
      },
    });

    return NextResponse.json(timeLogs);
  } catch (error: any) {
    console.error('Fetch time logs error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { projectId, description, startTime, endTime, isLive, breakMinutes } = body;

    // Validation
    if (!projectId || !description || !startTime || !endTime) {
      return NextResponse.json(
        { error: 'Project, description, start time, and end time are required' },
        { status: 400 }
      );
    }

    const start = new Date(startTime);
    const end = new Date(endTime);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return NextResponse.json(
        { error: 'Invalid date formats' },
        { status: 400 }
      );
    }

    if (end < start) {
      return NextResponse.json(
        { error: 'End time cannot be before start time' },
        { status: 400 }
      );
    }

    // Verify project exists
    const projectExists = await prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!projectExists) {
      return NextResponse.json(
        { error: 'Project not found' },
        { status: 404 }
      );
    }

    // Calculate duration in minutes (minimum 1 minute) after subtracting breaks
    const rawMinutes = Math.round((end.getTime() - start.getTime()) / 60000);
    const breakMin = parseInt(breakMinutes, 10) || 0;
    const durationInMinutes = Math.max(1, rawMinutes - breakMin);

    // Live tracking logs are pre-approved; manual past logs require manager approval (PENDING)
    const status = isLive ? 'APPROVED' : 'PENDING';

    const timeLog = await prisma.timeLog.create({
      data: {
        userId: session.userId,
        projectId,
        description: description.trim(),
        startTime: start,
        endTime: end,
        durationInMinutes,
        status,
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    return NextResponse.json(timeLog, { status: 201 });
  } catch (error: any) {
    console.error('Create time log error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
