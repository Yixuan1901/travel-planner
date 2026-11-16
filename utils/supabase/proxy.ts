
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );

          supabaseResponse = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data, error } = await supabase.auth.getClaims();

  const claims = data?.claims;
  const pathname = request.nextUrl.pathname;

  const isPublicPath =
    pathname === "/login" ||
    pathname === "/forgot-password" ||
    pathname === "/account-suspended" ||
    pathname.startsWith("/auth/");

  // Redirect users who are not logged in
  if ((!claims || error) && !isPublicPath) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";

    return NextResponse.redirect(url);
  }

  // Check whether the logged-in account is active
  if (claims && !isPublicPath) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("is_active")
      .eq("id", claims.sub as string)
      .maybeSingle();

    if (profileError || !profile || !profile.is_active) {
      const url = request.nextUrl.clone();
      url.pathname = "/account-suspended";

      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}

