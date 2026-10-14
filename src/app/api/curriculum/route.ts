import { curriculumCacheHeaders, publicCurriculumCatalog } from "@/lib/curriculum-data-server";

export const dynamic = "force-static";

export function GET() {
  return Response.json(publicCurriculumCatalog, { headers: curriculumCacheHeaders });
}
