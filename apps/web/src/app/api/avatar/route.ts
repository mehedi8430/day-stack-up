import { NextResponse } from "next/server";
import { serverApi } from "@/lib/api/server";
import { ApiError } from "@/lib/api/request";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const avatar = await serverApi.settings.getAvatar();
    return new NextResponse(avatar.data, {
      status: 200,
      headers: {
        "Content-Type": avatar.mimeType,
        "Content-Length": String(avatar.data.byteLength),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.status === 404)
    ) {
      return new NextResponse(null, { status: error.status });
    }
    return new NextResponse(null, { status: 502 });
  }
}
