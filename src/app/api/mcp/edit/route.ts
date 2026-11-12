import { mcpGet, mcpPost } from "@/lib/mcp/http";

export const runtime = "nodejs";

export function GET(request: Request) { return mcpGet(request, "edit"); }
export const DELETE = GET;
export function POST(request: Request) { return mcpPost(request, "edit"); }
