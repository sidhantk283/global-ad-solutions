import { NextResponse } from "next/server";
import { getStaffSession } from "@/lib/auth";
import { attachmentDisposition, hasFileSignature } from "@/lib/download";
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

  const started = Date.now();
  let stage = "load";
  try {
    const bundle = await loadProposalBundle(id);
    if (!bundle) return NextResponse.json({ error: "Proposal not found" }, { status: 404 });

    stage = "prepare";
    const prepared = await prepareProposal(bundle);
    const preparedAt = Date.now();

    stage = "render";
    const buffer = new Uint8Array(format === "pdf" ? await renderProposalPdf(prepared) : await renderProposalPptx(prepared));
    if (!hasFileSignature(buffer, format)) throw new Error(`Rendered ${format} is empty or invalid (${buffer.length} bytes)`);

    console.info(
      `proposal ${format} ok`,
      JSON.stringify({ id, sites: bundle.sites.length, bytes: buffer.length, prepareMs: preparedAt - started, renderMs: Date.now() - preparedAt }),
    );
    const filename = `${slugifyFilename(`${bundle.proposal.code}-v${bundle.proposal.version}-${bundle.client.company}`)}.${format}`;
    return new NextResponse(buffer, {
      headers: {
        "Content-Type": TYPES[format],
        "Content-Disposition": attachmentDisposition(filename),
        "Content-Length": String(buffer.length),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    const ref = crypto.randomUUID().slice(0, 8);
    console.error(`proposal ${format} export failed`, JSON.stringify({ ref, id, stage, ms: Date.now() - started }), err);
    const detail = (err instanceof Error ? err.message : String(err)).slice(0, 200);
    return NextResponse.json(
      { error: `Could not generate the ${format.toUpperCase()} (${stage} step failed: ${detail}). Reference ${ref}.`, ref },
      { status: 500 },
    );
  }
}
