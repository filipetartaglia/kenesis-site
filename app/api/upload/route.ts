import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/server/auth";
import { NextRequest, NextResponse } from "next/server";

const MAX_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_BUCKETS = ["properties", "team", "testimonials", "imports"];

function sanitizeFolder(folder: string | null): string | null {
  if (!folder) return null;
  // Apenas letras, números, hífen e underline (evita path traversal e caracteres especiais)
  const cleaned = folder.replace(/[^a-zA-Z0-9_-]/g, "");
  return cleaned.length > 0 ? cleaned : null;
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const rawFolder = formData.get("folder") as string | null;
    const bucket = (formData.get("bucket") as string) || "properties";

    if (!ALLOWED_BUCKETS.includes(bucket)) {
      return NextResponse.json({ error: "Bucket não permitido." }, { status: 400 });
    }

    const folder = sanitizeFolder(rawFolder);

    if (!file) {
      return NextResponse.json({ error: "Nenhum arquivo enviado." }, { status: 400 });
    }

    if (file.size > MAX_SIZE) {
      return NextResponse.json({ error: "Arquivo excede 10MB." }, { status: 400 });
    }

    const allowedTypes = ["image/webp", "image/jpeg", "image/jpg", "image/png", "image/avif"];
    const normalizedType = file.type === "image/jpg" ? "image/jpeg" : (file.type || "image/jpeg");
    if (!allowedTypes.includes(normalizedType)) {
      return NextResponse.json(
        { error: "Formato não suportado. Use WEBP, JPG, PNG ou AVIF." },
        { status: 400 }
      );
    }

    // Gerar um path único dentro do bucket
    const ext = file.name.split(".").pop()?.toLowerCase() || "webp";
    const timestamp = Date.now();
    const safeName = `${timestamp}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const storagePath = folder ? `${folder}/${safeName}` : safeName;

    const supabase = createAdminClient();

    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(storagePath, file, {
        contentType: normalizedType,
        upsert: false,
      });

    if (error) {
      console.error("Supabase Storage error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Gerar URL pública
    const { data: publicUrl } = supabase.storage
      .from(bucket)
      .getPublicUrl(data.path);

    return NextResponse.json({
      path: data.path,        // Caminho relativo (para salvar no banco)
      url: publicUrl.publicUrl // URL pública completa (para preview)
    });
  } catch (e: any) {
    console.error("Upload error:", e);
    return NextResponse.json({ error: "Erro interno no upload." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
    }

    const { path, bucket = "properties" } = await request.json();
    if (!path || typeof path !== "string") {
      return NextResponse.json({ error: "Caminho não informado." }, { status: 400 });
    }

    if (!ALLOWED_BUCKETS.includes(bucket)) {
      return NextResponse.json({ error: "Bucket não permitido." }, { status: 400 });
    }

    // Previne path traversal em deleção
    if (path.includes("..") || path.startsWith("/")) {
      return NextResponse.json({ error: "Caminho de arquivo inválido." }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { error } = await supabase.storage.from(bucket).remove([path]);

    if (error) {
      console.error("Supabase Storage delete error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.error("Delete error:", e);
    return NextResponse.json({ error: "Erro interno ao deletar." }, { status: 500 });
  }
}
