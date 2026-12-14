import { NextRequest, NextResponse } from "next/server";
import {
  getFormationRequirements,
  getFormationsByIds,
  queryFormations,
} from "@/lib/formations-service";
import { searchParamsToFilters } from "@/lib/utils";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;

  // Fetch detailed document requirements for a single formation (Detail Modal)
  const reqId = searchParams.get("requirementsFor");
  if (reqId) {
    const persyaratan = await getFormationRequirements(reqId.trim());
    return NextResponse.json(
      { persyaratan },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  }

  // Support fetching specific IDs (used for shareable /compare?ids=a,b,c links)
  const rawIds = searchParams.get("ids");
  if (rawIds) {
    const ids = rawIds
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
      .slice(0, 10);
    const data = await getFormationsByIds(ids);
    return NextResponse.json(
      { data },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  }

  const filters = searchParamsToFilters(searchParams);
  const limitParam = Number(searchParams.get("limit") ?? "");
  if (Number.isFinite(limitParam) && limitParam >= 1 && limitParam <= 100) {
    filters.limit = Math.floor(limitParam);
  }

  const result = await queryFormations(filters);

  return NextResponse.json(result, {
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}
