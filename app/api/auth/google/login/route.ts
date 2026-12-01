import { getCurrentUser } from "@/server/auth";
import { generateAuthUrl } from "@/server/import/google-drive";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  // Permitir apenas para admin / master ou quem tem import.sync
  if (!user.isMaster && !user.permissions.includes("import.sync") && user.role !== "admin") {
    return NextResponse.redirect(
      new URL("/admin/import?error=permission_denied", request.url)
    );
  }

  try {
    const authUrl = generateAuthUrl(user.id);
    return NextResponse.redirect(authUrl);
  } catch (err: any) {
    console.error("Erro ao gerar URL OAuth do Google Drive:", err);
    return NextResponse.redirect(
      new URL(
        `/admin/import?error=${encodeURIComponent(
          err.message || "config_error"
        )}`,
        request.url
      )
    );
  }
}
