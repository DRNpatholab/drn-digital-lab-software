import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      id,
      email,
      password,
      lab_name,
      owner_name,
      username,
      address,
      phone,
      tech_name,
      plan,
      plan_tier,
      status,
      subscription_status,
      is_active,
      monthly_limit,
      extra_credits,
      expiry_date,
      subscription_ends_at,
      machine_interface_active,
    } = body;

    if (!lab_name) {
      return NextResponse.json(
        { error: 'lab_name is required.' },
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
    const cleanEmail = String(email || '').trim();
    const cleanPassword = String(password || '').trim();

    if (cleanEmail && cleanPassword) {
      if (serviceRoleKey) {
        const { data: authData, error: authError } =
          await adminClient.auth.admin.createUser({
            email: cleanEmail,
            password: cleanPassword,
            email_confirm: true,
          });

        if (authError) {
          // If email already exists in Auth, continue so public.labs can still be created/updated
          const msgLower = authError.message.toLowerCase();
          if (!msgLower.includes('already') && !msgLower.includes('exists')) {
            return NextResponse.json({ error: authError.message }, { status: 400 });
          }
        } else {
          userId = authData.user?.id || null;
        }
      } else {
        const { data: signUpData, error: signUpError } =
          await adminClient.auth.signUp({
            email: cleanEmail,
            password: cleanPassword,
          });

        if (signUpError) {
          const msgLower = signUpError.message.toLowerCase();
          if (!msgLower.includes('already') && !msgLower.includes('exists')) {
            return NextResponse.json({ error: signUpError.message }, { status: 400 });
          }
        } else {
          userId = signUpData.user?.id || null;
        }
      }
    }

    const normalizedLabName = String(lab_name).trim().toUpperCase();
    const normalizedUsername = String(username || cleanEmail || '').trim();

    const profilePayload: Record<string, any> = {
      ...(userId ? { id: userId, owner_id: userId } : {}),
      lab_name: normalizedLabName,
      owner_name: String(owner_name || '').trim(),
      username: normalizedUsername,
      address: String(address || '').trim(),
      phone: String(phone || '').trim(),
      email: cleanEmail,
      tech_name: String(tech_name || '').trim(),
    };

    let { data: labRow, error: labError } = await adminClient
      .from('lab_profiles')
      .upsert(profilePayload, { onConflict: 'email' })
      .select()
      .maybeSingle();

    if (labError) {
      const fallbackResult = await adminClient
        .from('lab_profiles')
        .insert({
          ...(userId ? { owner_id: userId } : {}),
          lab_name: normalizedLabName,
          address: profilePayload.address,
          phone: profilePayload.phone,
          email: profilePayload.email,
          tech_name: profilePayload.tech_name,
        })
        .select()
        .maybeSingle();
      labRow = fallbackResult.data;
      labError = fallbackResult.error;
    }

    // Upsert into public.labs so mobile /admin and /lab login across devices see the lab
    const labsRecord: Record<string, any> = {
      ...(id ? { id: String(id) } : userId ? { id: userId } : {}),
      lab_name: normalizedLabName,
      owner_name: String(owner_name || '').trim(),
      username: normalizedUsername,
      password: cleanPassword || undefined,
      phone: String(phone || '').trim(),
      email: cleanEmail,
      address: String(address || '').trim(),
      plan: plan || 'simple',
      plan_tier: plan_tier || plan || 'simple',
      status: status || 'active',
      subscription_status: subscription_status || status || 'active',
      is_active: is_active !== undefined ? Boolean(is_active) : true,
      monthly_limit: Number(monthly_limit ?? 500),
      extra_credits: Number(extra_credits ?? 0),
      expiry_date: expiry_date || subscription_ends_at || null,
      subscription_ends_at: subscription_ends_at || expiry_date || null,
      machine_interface_active: Boolean(machine_interface_active),
    };

    Object.keys(labsRecord).forEach((k) => {
      if (labsRecord[k] === undefined) delete labsRecord[k];
    });

    let syncedLabRow: any = null;
    if (labsRecord.id) {
      const { data: upsertedById, error: upsertIdErr } = await adminClient
        .from('labs')
        .upsert(labsRecord, { onConflict: 'id' })
        .select()
        .maybeSingle();

      if (!upsertIdErr && upsertedById) {
        syncedLabRow = upsertedById;
      } else {
        // Fallback if optional columns don't exist in public.labs schema
        const minimalLab: Record<string, any> = {
          id: labsRecord.id,
          lab_name: normalizedLabName,
          owner_name: labsRecord.owner_name,
          phone: labsRecord.phone,
        };
        const { data: minRow } = await adminClient
          .from('labs')
          .upsert(minimalLab, { onConflict: 'id' })
          .select()
          .maybeSingle();
        syncedLabRow = minRow || labsRecord;
      }
    } else {
      const { data: insertedLab } = await adminClient
        .from('labs')
        .insert(labsRecord)
        .select()
        .maybeSingle();
      syncedLabRow = insertedLab || labsRecord;
    }

    return NextResponse.json({
      success: true,
      lab: syncedLabRow || labRow,
      profile: labRow,
      userId,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Server error creating client lab.' },
      { status: 500 }
    );
  }
}