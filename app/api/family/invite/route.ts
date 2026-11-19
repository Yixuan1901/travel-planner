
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

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profileError || profile?.role !== "admin") {
      return NextResponse.json(
        { error: "Only Admin can invite members." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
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

    const { data: existing, error: existingError } =
      await adminClient
        .from("family_invitations")
        .select("id")
        .eq("email", email)
        .eq("status", "pending")
        .limit(1);

    if (existingError) {
      console.error("Invitation lookup failed:", existingError);

      return NextResponse.json(
        {
          error: "Unable to check existing invitations.",
          databaseError: existingError.message,
          code: existingError.code,
          details: existingError.details,
          hint: existingError.hint,
        },
        { status: 500 }
      );
    }

    if (existing && existing.length > 0) {
      return NextResponse.json(
        { error: "This email already has a pending invitation." },
        { status: 409 }
      );
    }

    const origin = new URL(request.url).origin;

    const { error: inviteError } =
      await adminClient.auth.admin.inviteUserByEmail(email, {
        redirectTo: `${origin}/login`,
      });

    if (inviteError) {
      return NextResponse.json(
        { error: inviteError.message },
        { status: 400 }
      );
    }

    const { error: recordError } = await adminClient
      .from("family_invitations")
      .insert({
        email,
        invited_by: user.id,
        status: "pending",
      });

    if (recordError) {
      console.error("Invitation record insert failed:", {
        email,
        code: recordError.code,
        message: recordError.message,
        details: recordError.details,
        hint: recordError.hint,
      });

      return NextResponse.json(
        {
          error: "Invitation email was sent, but the database record could not be saved.",
          databaseError: recordError.message,
          code: recordError.code,
          details: recordError.details,
          hint: recordError.hint,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Invitation sent successfully.",
    });

  } catch (error) {
    console.error("Family invitation API failed:", error);

    return NextResponse.json(
      {
        error: "Something went wrong. Please try again.",
      },
      { status: 500 }
    );
  }
}
