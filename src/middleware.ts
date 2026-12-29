import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasStaffAccess } from "@/lib/admin-auth";
import { canAccessAdminPath } from "@/lib/admin-permissions";

function loginRedirect(request: NextRequest) {
  const url = new URL("/login", request.url);
  const current = request.nextUrl.pathname + request.nextUrl.search;
  url.searchParams.set("next", current);
  return NextResponse.redirect(url);
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isThailandMission =
    path === "/mission/thailand-2027" || path.startsWith("/mission/thailand-2027/");
  let response = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return isThailandMission ? loginRedirect(request) : response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isThailandMission) {
    if (!user || user.is_anonymous) return loginRedirect(request);
    // 발음 묶음은 주소에 버전이 있어 라우트가 정한 캐시를 그대로 쓴다.
    if (!path.startsWith("/mission/thailand-2027/handbook/audio/")) {
      response.headers.set("Cache-Control", "private, no-store");
    }
  }

  // Protect member-only pages
  if (path.startsWith("/groups") && !user) {
    return loginRedirect(request);
  }

  if (path.startsWith("/profile") && !user) {
    return loginRedirect(request);
  }

  if (path.startsWith("/boards") && !user) {
    return loginRedirect(request);
  }

  // Protect admin pages
  if (path.startsWith("/admin")) {
    if (!user) {
      return loginRedirect(request);
    }
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    const role = (profile as { role?: string } | null)?.role;
    if (!hasStaffAccess(role)) {
      return NextResponse.redirect(new URL("/?notice=no_admin", request.url));
    }
    // 경로별 최소 권한 검증 (admin/master/staff 등급).
    // UI 가 탭을 숨기더라도 직접 URL 입력 시 차단되는 진짜 보안 경계.
    if (!canAccessAdminPath(role, path)) {
      return NextResponse.redirect(
        new URL("/admin?notice=no_permission", request.url),
      );
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/mission/thailand-2027/:path*",
    "/groups/:path*",
    "/admin/:path*",
    "/profile/:path*",
    "/boards/:path*",
  ],
};
