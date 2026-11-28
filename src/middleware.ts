import { NextResponse, type NextRequest } from "next/server";

// 公開するときは、自社のログインの後ろに置いてください。
// とりあえずの鍵として APP_BASIC_AUTH="user:password" を入れると Basic 認証がかかります。
// Webhook（/api/webhook）は署名で確かめるので、認証の外にあります。
export function middleware(req: NextRequest) {
  const expected = process.env.APP_BASIC_AUTH;
  if (!expected || req.nextUrl.pathname === "/api/webhook") return NextResponse.next();
  const header = req.headers.get("authorization") ?? "";
  const given = header.startsWith("Basic ") ? atob(header.slice(6)) : "";
  if (given === expected) return NextResponse.next();
  return new NextResponse("認証が必要です", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="tooon-shifts", charset="UTF-8"' },
  });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
