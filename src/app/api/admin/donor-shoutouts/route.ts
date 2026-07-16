import { NextResponse } from "next/server";
import { adminApiError, validateAdminMutationRequest } from "@/lib/admin-api";
import { requireAdmin } from "@/lib/admin-auth";
import { createDonorShoutout, listAdminDonorShoutouts } from "@/lib/content-store";
import { validateDonorShoutoutInput } from "@/lib/content-validation";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({ shoutouts: await listAdminDonorShoutouts() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return adminApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    validateAdminMutationRequest(request);
    const input = validateDonorShoutoutInput(await request.json());
    return NextResponse.json({ shoutout: await createDonorShoutout(input, admin.$id) }, { status: 201 });
  } catch (error) {
    return adminApiError(error);
  }
}
