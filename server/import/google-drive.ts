import { google } from "googleapis";
import { db } from "@/db/client";
import { driveConnections } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

const SCOPES = ["https://www.googleapis.com/auth/drive.readonly"];

export const DEFAULT_ROOT_FOLDER_ID =
  process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID || "1RU0K7aDqa9TzPj88WuEdPrUG-RbodemI";

export function getOAuth2Client() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ||
    `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/auth/google/callback`;

  if (!clientId || !clientSecret) {
    throw new Error(
      "Credenciais do Google OAuth ausentes (GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET)."
    );
  }

  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

export function generateAuthUrl(state?: string): string {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
    state: state || "kenesis_import",
  });
}

export async function exchangeCodeForTokens(code: string) {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);

  const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
  const userInfo = await oauth2.userinfo.get();

  return {
    tokens,
    email: userInfo.data.email || "desconhecido@drive.google.com",
  };
}

export async function getActiveDriveConnection() {
  const [connection] = await db
    .select()
    .from(driveConnections)
    .where(eq(driveConnections.isActive, true))
    .orderBy(desc(driveConnections.createdAt))
    .limit(1);

  return connection || null;
}

export async function getAuthenticatedDriveClient() {
  const connection = await getActiveDriveConnection();
  if (!connection || !connection.refreshToken) {
    throw new Error("Nenhuma conta do Google Drive conectada.");
  }

  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials({
    access_token: connection.accessToken || undefined,
    refresh_token: connection.refreshToken,
    expiry_date: connection.tokenExpiresAt ? connection.tokenExpiresAt.getTime() : undefined,
  });

  // Atualizar token se expirou
  oauth2Client.on("tokens", async (newTokens) => {
    await db
      .update(driveConnections)
      .set({
        accessToken: newTokens.access_token || connection.accessToken,
        tokenExpiresAt: newTokens.expiry_date ? new Date(newTokens.expiry_date) : connection.tokenExpiresAt,
        updatedAt: new Date(),
      })
      .where(eq(driveConnections.id, connection.id));
  });

  return {
    drive: google.drive({ version: "v3", auth: oauth2Client }),
    connection,
  };
}

export type DriveFileInfo = {
  id: string;
  name: string;
  mimeType: string;
  size?: number;
  modifiedTime?: string;
  md5Checksum?: string;
  webViewLink?: string;
  thumbnailLink?: string;
  parents?: string[];
  isFolder: boolean;
};

/**
 * Lista todos os arquivos e pastas sob uma pasta específica do Google Drive
 */
export async function listDriveFolderContents(
  folderId: string = DEFAULT_ROOT_FOLDER_ID
): Promise<DriveFileInfo[]> {
  const { drive } = await getAuthenticatedDriveClient();
  const results: DriveFileInfo[] = [];
  let pageToken: string | undefined = undefined;

  do {
    const res = await drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      fields: "nextPageToken, files(id, name, mimeType, size, modifiedTime, md5Checksum, webViewLink, thumbnailLink, parents)",
      pageSize: 100,
      pageToken,
    });

    const files = res.data.files || [];
    for (const f of files) {
      if (!f.id || !f.name || !f.mimeType) continue;
      results.push({
        id: f.id,
        name: f.name,
        mimeType: f.mimeType,
        size: f.size ? parseInt(f.size, 10) : undefined,
        modifiedTime: f.modifiedTime || undefined,
        md5Checksum: f.md5Checksum || undefined,
        webViewLink: f.webViewLink || undefined,
        thumbnailLink: f.thumbnailLink || undefined,
        parents: f.parents || [],
        isFolder: f.mimeType === "application/vnd.google-apps.folder",
      });
    }

    pageToken = res.data.nextPageToken || undefined;
  } while (pageToken);

  return results;
}

/**
 * Baixa o buffer binário de um arquivo do Google Drive
 */
export async function downloadDriveFileBuffer(fileId: string): Promise<Buffer> {
  const { drive } = await getAuthenticatedDriveClient();
  const response = await drive.files.get(
    { fileId, alt: "media" },
    { responseType: "arraybuffer" }
  );
  return Buffer.from(response.data as ArrayBuffer);
}
