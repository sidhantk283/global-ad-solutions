import { NextResponse } from "next/server";
import { getStaffSession } from "@/lib/auth";
import { slugifyFilename } from "@/lib/format";
import { loadProposalBundle } from "@/lib/proposal/data";
import { renderProposalPdf } from "@/lib/proposal/pdf";
import { renderProposalPptx } from "@/lib/proposal/pptx";
import { prepareProposal } from "@/lib/proposal/prepare";

export const maxDuration = 60;

const TYPES = {
  pdf: "application/pdf",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
} as const;

export async function GET(_req: Request, ctx: RouteContext<"/api/admin/proposals/[id]/[format]">) {
  const { id, format } = await ctx.params;
  if (format !== "pdf" && format !== "pptx") return NextResponse.json({ error: "Unknown format" }, { status: 404 });

  const session = await getStaffSession();
  if (!session) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });

  const bundle = await loadProposalBundle(id);
  if (!bundle) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    const prepared = await prepareProposal(bundle);
    const buffer = format === "pdf" ? await renderProposalPdf(prepared) : await renderProposalPptx(prepared);
    const filename = `${slugifyFilename(`${bundle.proposal.code}-v${bundle.proposal.version}-${bundle.client.company}`)}.${format}`;
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": TYPES[format],
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error(`proposal ${format} export failed`, err);
    return NextResponse.json({ error: "Could not generate the file. Please try again." }, { status: 500 });
  }
}
