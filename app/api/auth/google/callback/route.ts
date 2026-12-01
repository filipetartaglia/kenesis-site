import { db } from "@/db/client";
import { driveConnections } from "@/db/schema";
import { getCurrentUser } from "@/server/auth";
import {
  DEFAULT_ROOT_FOLDER_ID,
  exchangeCodeForTokens,
} from "@/server/import/google-drive";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }

  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  if (error || !code) {
    return NextResponse.redirect(
      new URL(
        `/admin/import?error=${encodeURIComponent(error || "no_code")}`,
        request.url
      )
    );
  }

  try {
    const { tokens, email } = await exchangeCodeForTokens(code);

    // Desativar conexões anteriores se houver
    await db
      .update(driveConnections)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(driveConnections.isActive, true));

    // Inserir nova conexão ativa
    await db.insert(driveConnections).values({
      accountEmail: email,
      accessToken: tokens.access_token || null,
      refreshToken: tokens.refresh_token || null,
      tokenExpiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
      rootFolderId: DEFAULT_ROOT_FOLDER_ID,
      isActive: true,
      createdBy: user.id,
    });

    return NextResponse.redirect(
      new URL("/admin/import?connected=true", request.url)
    );
  } catch (err: any) {
    console.error("Erro no callback OAuth do Google:", err);
    return NextResponse.redirect(
      new URL(
        `/admin/import?error=${encodeURIComponent(
          err.message || "callback_failed"
        )}`,
        request.url
      )
    );
  }
}
