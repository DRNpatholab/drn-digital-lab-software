import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const enteredPin = String(body?.pin || '').trim();
    const expectedPin = String(process.env.ADMIN_SECRET_PIN || '').trim();

    if (!expectedPin) {
      return NextResponse.json(
        { ok: false, error: 'ADMIN_SECRET_PIN is not configured on the server.' },
        { status: 500 }
      );
    }

    if (!enteredPin || enteredPin !== expectedPin) {
      return NextResponse.json(
        { ok: false, error: 'Incorrect Admin PIN.' },
        { status: 401 }
      );
    }

    const res = NextResponse.json({ ok: true });
    res.cookies.set('drn_admin_pin_ok', '1', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 8,
    });
    return res;
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid request.' },
      { status: 400 }
    );
  }
}