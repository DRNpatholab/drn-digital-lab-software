
import "server-only";

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { getDrnSession } from "@/lib/server/getSession";

interface MasterSettingsInput {
  upi_id: string;
  upi_qr_data_url: string;
  simple_monthly_price: number;
  simple_quarterly_price: number;
  simple_half_yearly_price: number;
  simple_yearly_price: number;
  pro_monthly_price: number;
  pro_quarterly_price: number;
  pro_half_yearly_price: number;
  pro_yearly_price: number;
  credits_pack_size: number;
  credits_pack_price: number;
  machine_yearly_price: number;
  simple_free_billing_limit: number;
}

function numeric(
  value: unknown,
  fallback: number,
  minimum = 0
): number {
  const parsed = Number(value);

  return Number.isFinite(parsed) && parsed >= minimum
    ? parsed
    : fallback;
}

export async function POST(request: Request) {
  try {
    // 1. Verify Master Admin session
    const session = await getDrnSession();

    if (!session || session.role !== "super_admin") {
      return NextResponse.json(
        { ok: false, error: "Master Admin session required." },
        { status: 401 }
      );
    }

    // 2. Verify Admin PIN cookie
    const cookieStore = await cookies();

    if (cookieStore.get("drn_admin_pin_ok")?.value !== "1") {
      return NextResponse.json(
        {
          ok: false,
          error: "Admin PIN verification required. Please verify your PIN again.",
        },
        { status: 403 }
      );
    }

    // 3. Check server-side database credentials
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        {
          ok: false,
          error: "Server database configuration is incomplete. Check server environment variables.",
        },
        { status: 500 }
      );
    }

    // 4. Read and validate submitted settings
    const input = (await request.json()) as Partial<MasterSettingsInput>;

    const config: MasterSettingsInput = {
      upi_id: String(input.upi_id || "drndigitallab@upi").trim(),
      upi_qr_data_url: String(input.upi_qr_data_url || ""),

      simple_monthly_price: numeric(input.simple_monthly_price, 499),
      simple_quarterly_price: numeric(input.simple_quarterly_price, 1299),
      simple_half_yearly_price: numeric(input.simple_half_yearly_price, 2499),
      simple_yearly_price: numeric(input.simple_yearly_price, 4499),

      pro_monthly_price: numeric(input.pro_monthly_price, 799),
      pro_quarterly_price: numeric(input.pro_quarterly_price, 2199),
      pro_half_yearly_price: numeric(input.pro_half_yearly_price, 4199),
      pro_yearly_price: numeric(input.pro_yearly_price, 7499),

      credits_pack_size: Math.floor(
        numeric(input.credits_pack_size, 100, 1)
      ),
      credits_pack_price: numeric(input.credits_pack_price, 299),
      machine_yearly_price: numeric(input.machine_yearly_price, 2499),

      simple_free_billing_limit: Math.floor(
        numeric(input.simple_free_billing_limit, 500, 1)
      ),
    };

    // 5. Create server-only Supabase client
    const supabase = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // 6. Save Master Admin settings
    const masterSave = await supabase
      .from("master_settings")
      .upsert(
        {
          id: 1,
          ...config,
        },
        { onConflict: "id" }
      );

    if (masterSave.error) {
      console.error(
        "Master settings save failed:",
        masterSave.error.message
      );

      return NextResponse.json(
        {
          ok: false,
          error: `Master settings save failed: ${masterSave.error.message}`,
        },
        { status: 500 }
      );
    }

    // 7. Synchronize global Lab Dashboard settings
    const platformPayload = {
      id: "global",
      upi_id: config.upi_id,
      merchant_name: "DRN DIGITAL LAB SOFTWARE",
      qr_image_url: config.upi_qr_data_url || null,

      plan_monthly_price: config.simple_monthly_price,
      plan_quarterly_price: config.simple_quarterly_price,
      plan_halfyearly_price: config.simple_half_yearly_price,
      plan_yearly_price: config.simple_yearly_price,

      starter_monthly_limit: config.simple_free_billing_limit,

      credit_pack_entries: config.credits_pack_size,
      credit_pack_price: config.credits_pack_price,

      pro_monthly_price: config.pro_monthly_price,
      pro_quarterly_price: config.pro_quarterly_price,
      pro_halfyearly_price: config.pro_half_yearly_price,
      pro_yearly_price: config.pro_yearly_price,
    };

    const platformSave = await supabase
      .from("platform_settings")
      .upsert(platformPayload, { onConflict: "id" });

    if (platformSave.error) {
      console.error(
        "Platform settings sync failed:",
        platformSave.error.message
      );

      return NextResponse.json(
        {
          ok: false,
          error: `Master settings were saved, but Lab Dashboard sync failed: ${platformSave.error.message}`,
        },
        { status: 500 }
      );
    }

    // 8. Return success
    return NextResponse.json({
      ok: true,
      simple_free_billing_limit:
        config.simple_free_billing_limit,
    });

  } catch (error) {
    console.error("Save platform settings API error:", error);

    return NextResponse.json(
      {
        ok: false,
        error: "Unable to save settings. Check the server logs and try again.",
      },
      { status: 500 }
    );
  }
}
