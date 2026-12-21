// app/api/events/[id]/route.js

import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import { normalizeEventUpdate, EventValidationError } from '@/lib/event-validation';

export async function GET(request, { params }) {
  try {
    const { id } = params;

    if (!id) {
      return NextResponse.json(
        { success: false, message: 'Event-ID erforderlich' },
        { status: 400 }
      );
    }

    const event = await prisma.event.findUnique({
      where: { id },
    });

    if (!event) {
      return NextResponse.json(
        { success: false, message: 'Event nicht gefunden' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: event,
    });
  } catch (error) {
    console.error('Error fetching event:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Fehler beim Abrufen des Events',
        error: error.message,
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  try {
    const { id } = params;

    if (!id) {
      return NextResponse.json(
        { success: false, message: 'Event-ID erforderlich' },
        { status: 400 }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, message: 'Ungültiger JSON-Body' }, { status: 400 });
    }

    const data = normalizeEventUpdate(body);

    // Im Bericht genannte Spieler müssen existieren (keine verwaisten Verweise)
    if (data.report) {
      const ids = [
        ...data.report.scorers.map((s) => s.playerId),
        ...data.report.cards.map((c) => c.playerId),
        ...Object.keys(data.report.ratings),
      ];
      const unique = [...new Set(ids)];
      if (unique.length > 0) {
        const found = await prisma.player.count({ where: { id: { in: unique } } });
        if (found !== unique.length) {
          return NextResponse.json({ success: false, message: 'Bericht enthält unbekannte Spieler' }, { status: 400 });
        }
      }
    }

    const event = await prisma.event.update({
      where: { id },
      data,
    });

    return NextResponse.json({
      success: true,
      data: event,
      message: 'Event aktualisiert',
    });
  } catch (error) {
    if (error instanceof EventValidationError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    console.error('Error updating event:', error);

    if (error.code === 'P2025') {
      return NextResponse.json(
        { success: false, message: 'Event nicht gefunden' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: 'Fehler beim Aktualisieren des Events',
        error: error.message,
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = params;

    if (!id) {
      return NextResponse.json(
        { success: false, message: 'Event-ID erforderlich' },
        { status: 400 }
      );
    }

    const event = await prisma.event.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: `Event ${event.title} gelöscht`,
    });
  } catch (error) {
    console.error('Error deleting event:', error);

    if (error.code === 'P2025') {
      return NextResponse.json(
        { success: false, message: 'Event nicht gefunden' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: 'Fehler beim Löschen des Events',
        error: error.message,
      },
      { status: 500 }
    );
  }
}
