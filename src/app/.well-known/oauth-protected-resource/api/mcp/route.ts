import { mcpResourceMetadata } from "@/lib/mcp/config";

export function GET() {
  return mcpResourceMetadata("standard");
}
