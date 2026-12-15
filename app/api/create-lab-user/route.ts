import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      email,
      password,
      lab_name,
      owner_name,
      username,
      address,
      phone,
      tech_name,
    } = body;

    if (!email || !password || !lab_name) {
      return NextResponse.json(
        { error: 'Email, password, and lab_name are required.' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || (!serviceRoleKey && !anonKey)) {
      return NextResponse.json(
        { error: 'Missing Supabase environment variables in .env.local.' },
        { status: 500 }
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey || anonKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    let userId: string | null = null;

    if (serviceRoleKey) {
      const { data: authData, error: authError } =
        await adminClient.auth.admin.createUser({
          email: String(email).trim(),
          password: String(password).trim(),
          email_confirm: true,
        });

      if (authError) {
        return NextResponse.json({ error: authError.message }, { status: 400 });
      }
      userId = authData.user?.id || null;
    } else {
      const { data: signUpData, error: signUpError } =
        await adminClient.auth.signUp({
          email: String(email).trim(),
          password: String(password).trim(),
        });

      if (signUpError) {
        return NextResponse.json({ error: signUpError.message }, { status: 400 });
      }
      userId = signUpData.user?.id || null;
    }

    const fullPayload: Record<string, any> = {
      owner_id: userId,
      lab_name: String(lab_name).trim().toUpperCase(),
      owner_name: String(owner_name || '').trim(),
      username: String(username || '').trim(),
      address: String(address || '').trim(),
      phone: String(phone || '').trim(),
      email: String(email).trim(),
      tech_name: String(tech_name || '').trim(),
    };

    let { data: labRow, error: labError } = await adminClient
      .from('lab_profiles')
      .insert(fullPayload)
      .select()
      .single();

    if (labError && (owner_name !== undefined || username !== undefined)) {
      const fallbackResult = await adminClient
        .from('lab_profiles')
        .insert({
          owner_id: userId,
          lab_name: fullPayload.lab_name,
          address: fullPayload.address,
          phone: fullPayload.phone,
          email: fullPayload.email,
          tech_name: fullPayload.tech_name,
        })
        .select()
        .single();
      labRow = fallbackResult.data;
      labError = fallbackResult.error;
    }

    if (labError) {
      return NextResponse.json({ error: labError.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, lab: labRow, userId });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Server error creating client lab.' },
      { status: 500 }
    );
  }
}