
import { NextResponse } from "next/server";
import { createClient } from "../../../../utils/supabase/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        { error: "Please log in first." },
        { status: 401 }
      );
    }

    const { data: adminProfile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profileError || adminProfile?.role !== "admin") {
      return NextResponse.json(
        { error: "Only Admin can manage member accounts." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const memberId =
      typeof body.memberId === "string" ? body.memberId : "";
    const isActive = body.isActive;

    if (!memberId || typeof isActive !== "boolean") {
      return NextResponse.json(
        { error: "Invalid member details." },
        { status: 400 }
      );
    }

    if (memberId === user.id) {
      return NextResponse.json(
        { error: "Admin cannot suspend their own account." },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secretKey = process.env.SUPABASE_SECRET_KEY;

    if (!supabaseUrl || !secretKey) {
      return NextResponse.json(
        { error: "Server configuration is incomplete." },
        { status: 500 }
      );
    }

    const adminClient = createAdminClient(
      supabaseUrl,
      secretKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    const { data, error } = await adminClient
      .from("profiles")
      .update({ is_active: isActive })
      .eq("id", memberId)
      .eq("role", "member")
      .select("id")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Member not found or cannot be changed." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      isActive,
    });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
