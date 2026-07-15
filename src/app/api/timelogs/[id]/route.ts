import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const timeLog = await prisma.timeLog.findUnique({
      where: { id },
    });

    if (!timeLog) {
      return NextResponse.json({ error: 'Time log not found' }, { status: 404 });
    }

    const body = await request.json();

    // 1. If user is ADMIN, they can update the status
    if (session.role === 'ADMIN') {
      const { status } = body;
      if (!status || !['APPROVED', 'REJECTED', 'PENDING'].includes(status)) {
        return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
      }

      const updated = await prisma.timeLog.update({
        where: { id },
        data: { status },
        include: {
          project: true,
          user: {
            select: { id: true, name: true, email: true },
          },
        },
      });
      return NextResponse.json(updated);
    }

    // 2. If user is EMPLOYEE, they can update their own PENDING logs
    if (session.role === 'EMPLOYEE') {
      if (timeLog.userId !== session.userId) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      if (timeLog.status !== 'PENDING') {
        return NextResponse.json(
          { error: 'Cannot modify a time log that has already been reviewed by an Admin' },
          { status: 400 }
        );
      }

      const { projectId, description, startTime, endTime } = body;

      const updateData: any = {};
      if (projectId) {
        const project = await prisma.project.findUnique({ where: { id: projectId } });
        if (!project) return NextResponse.json({ error: 'Project not found' }, { status: 404 });
        updateData.projectId = projectId;
      }
      if (description !== undefined) {
        updateData.description = description.trim();
      }

      let start = timeLog.startTime;
      let end = timeLog.endTime;

      if (startTime) {
        start = new Date(startTime);
        if (isNaN(start.getTime())) return NextResponse.json({ error: 'Invalid start time' }, { status: 400 });
        updateData.startTime = start;
      }
      if (endTime) {
        end = new Date(endTime);
        if (isNaN(end.getTime())) return NextResponse.json({ error: 'Invalid end time' }, { status: 400 });
        updateData.endTime = end;
      }

      if (startTime || endTime) {
        if (end < start) {
          return NextResponse.json({ error: 'End time cannot be before start time' }, { status: 400 });
        }
        updateData.durationInMinutes = Math.max(1, Math.round((end.getTime() - start.getTime()) / 60000));
      }

      const updated = await prisma.timeLog.update({
        where: { id },
        data: updateData,
        include: {
          project: true,
        },
      });
      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  } catch (error: any) {
    console.error('Update time log error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const timeLog = await prisma.timeLog.findUnique({
      where: { id },
    });

    if (!timeLog) {
      return NextResponse.json({ error: 'Time log not found' }, { status: 404 });
    }

    // Admins can delete anything
    if (session.role === 'ADMIN') {
      await prisma.timeLog.delete({ where: { id } });
      return NextResponse.json({ success: true, message: 'Time log deleted successfully' });
    }

    // Employees can delete only their own PENDING logs
    if (session.role === 'EMPLOYEE') {
      if (timeLog.userId !== session.userId) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      if (timeLog.status !== 'PENDING') {
        return NextResponse.json(
          { error: 'Cannot delete a time log that has already been reviewed by an Admin' },
          { status: 400 }
        );
      }

      await prisma.timeLog.delete({ where: { id } });
      return NextResponse.json({ success: true, message: 'Time log deleted successfully' });
    }

    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  } catch (error: any) {
    console.error('Delete time log error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
