import { curriculumCacheHeaders, publicCurriculumPrograms } from "@/lib/curriculum-data-server";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return [...publicCurriculumPrograms.keys()].map((programId) => ({ programId }));
}

export async function GET(_request: Request, context: { params: Promise<{ programId: string }> }) {
  const { programId } = await context.params;
  const program = publicCurriculumPrograms.get(programId);
  if (!program) return Response.json({ error: "Curriculum not found" }, { status: 404 });
  return Response.json(program, { headers: curriculumCacheHeaders });
}
