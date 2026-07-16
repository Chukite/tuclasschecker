import { NextResponse } from "next/server";
import { adminApiError, validateAdminMutationRequest } from "@/lib/admin-api";
import { requireAdmin } from "@/lib/admin-auth";
import { deleteDonorShoutout, updateDonorShoutout } from "@/lib/content-store";
import { validateDonorShoutoutInput } from "@/lib/content-validation";

function validId(id: string) {
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(id);
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    validateAdminMutationRequest(request);
    const { id } = await context.params;
    if (!validId(id)) return NextResponse.json({ error: "Invalid record." }, { status: 400 });
    const input = validateDonorShoutoutInput(await request.json());
    return NextResponse.json({ shoutout: await updateDonorShoutout(id, input, admin.$id) });
  } catch (error) {
    return adminApiError(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    validateAdminMutationRequest(request, false);
    const { id } = await context.params;
    if (!validId(id)) return NextResponse.json({ error: "Invalid record." }, { status: 400 });
    await deleteDonorShoutout(id);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return adminApiError(error);
  }
}
