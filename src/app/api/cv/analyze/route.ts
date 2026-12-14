import { NextRequest, NextResponse } from "next/server";
import {
  extractCVProfileFromText,
  extractTextFromCVFile,
  recommendFormationsForProfile,
} from "@/lib/cv-analyzer";
import {
  DEFAULT_CV_PREFERENCES,
  type CVMatchPreferences,
  type CVProfile,
} from "@/types/cv";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") ?? "";

    // Mode 1: Multipart file upload (PDF / DOCX / TXT)
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const rawPrefs = formData.get("preferences");

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "File CV belum dipilih." },
          { status: 400 }
        );
      }

      if (file.size === 0) {
        return NextResponse.json(
          { error: "File CV kosong." },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: "Ukuran file maksimal 5 MB." },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const extractedText = await extractTextFromCVFile(
        buffer,
        file.name,
        file.type
      );

      if (extractedText.length < 30) {
        return NextResponse.json(
          {
            error:
              "Teks tidak dapat dibaca dari file ini (kemungkinan PDF hasil scan gambar). Coba unggah PDF berbasis teks/ATS atau tempel teks CV Anda di tab 'Tempel Teks'.",
          },
          { status: 422 }
        );
      }

      let prefs: CVMatchPreferences = DEFAULT_CV_PREFERENCES;
      if (typeof rawPrefs === "string" && rawPrefs) {
        try {
          prefs = { ...DEFAULT_CV_PREFERENCES, ...JSON.parse(rawPrefs) };
        } catch {
          prefs = DEFAULT_CV_PREFERENCES;
        }
      }

      const profile = await extractCVProfileFromText(extractedText, file.name);
      const result = await recommendFormationsForProfile(profile, prefs, 20, 0);
      return NextResponse.json(result);
    }

    // Mode 2: JSON payload (pasted CV text OR edited CVProfile re-matching / load-more)
    const body = (await request.json()) as {
      text?: string;
      profile?: CVProfile;
      preferences?: Partial<CVMatchPreferences>;
      limit?: number;
      offset?: number;
    };

    const prefs: CVMatchPreferences = {
      ...DEFAULT_CV_PREFERENCES,
      ...(body.preferences ?? {}),
    };
    const limit = typeof body.limit === "number" ? body.limit : 20;
    const offset = typeof body.offset === "number" ? body.offset : 0;

    if (body.profile) {
      const result = await recommendFormationsForProfile(
        body.profile,
        prefs,
        limit,
        offset
      );
      return NextResponse.json(result);
    }

    if (typeof body.text === "string" && body.text.trim().length >= 20) {
      const profile = await extractCVProfileFromText(
        body.text.trim(),
        "Teks CV"
      );
      const result = await recommendFormationsForProfile(
        profile,
        prefs,
        limit,
        0
      );
      return NextResponse.json(result);
    }

    return NextResponse.json(
      { error: "Kirim file CV atau tempel teks CV minimal 20 karakter." },
      { status: 400 }
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Terjadi kesalahan saat memproses CV.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
