import "server-only";
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { BRAND } from "@/lib/brand";
import { formatDate, formatDateRange, formatINRPlain, formatNumber } from "@/lib/format";
import { locationLabel } from "@/lib/hoarding-view";
import type { ImageAsset } from "./assets";
import type { PreparedProposal } from "./prepare";
import type { StaticMap } from "./static-map";

Font.registerHyphenationCallback((word) => [word]);

const NAVY = "#0a0a0a";
const NAVY_SOFT = "#3d3d3d";
const GOLD = "#fc040c";
const LIGHT = "#f7f7f7";
const MUTED = "#5a5a5a";

const s = StyleSheet.create({
  page: { fontFamily: "Helvetica", fontSize: 10, color: NAVY, padding: 40, paddingBottom: 56 },
  serif: { fontFamily: "Helvetica-Bold" },
  eyebrow: { fontSize: 8, letterSpacing: 2, color: GOLD, fontFamily: "Helvetica-Bold", textTransform: "uppercase" },
  h1: { fontFamily: "Helvetica-Bold", fontSize: 26, marginTop: 6 },
  h2: { fontFamily: "Helvetica-Bold", fontSize: 18, marginTop: 4 },
  rule: { width: 48, height: 2, backgroundColor: GOLD, marginVertical: 12 },
  footer: {
    position: "absolute",
    left: 40,
    right: 40,
    bottom: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: MUTED,
    borderTopWidth: 0.5,
    borderTopColor: "#e6e6e6",
    paddingTop: 6,
  },
  label: { fontSize: 7.5, color: MUTED, textTransform: "uppercase", letterSpacing: 1 },
  value: { fontSize: 10.5, fontFamily: "Helvetica-Bold", marginTop: 2 },
  tableHead: { flexDirection: "row", backgroundColor: NAVY, color: "#fff", fontFamily: "Helvetica-Bold", fontSize: 8.5 },
  tableRow: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#ececec", fontSize: 9 },
  cell: { paddingVertical: 6, paddingHorizontal: 6 },
});

function Img({ asset, style }: { asset: ImageAsset; style: Record<string, unknown> }) {
  // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt prop
  return <Image src={{ data: asset.data, format: asset.format }} style={{ objectFit: "cover", ...style }} />;
}

function PhotoBox({ asset, width, height, label }: { asset: ImageAsset | null; width: number; height: number; label?: string }) {
  if (asset) return <Img asset={asset} style={{ width, height }} />;
  return (
    <View style={{ width, height, backgroundColor: NAVY, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: GOLD, fontFamily: "Helvetica-Bold", fontSize: 14 }}>{label ?? "Photo on request"}</Text>
    </View>
  );
}

function MapView({ map, width }: { map: StaticMap | null; width: number }) {
  if (!map) {
    return (
      <View style={{ width, height: width * 0.6, backgroundColor: LIGHT, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: MUTED, fontSize: 9 }}>Map location on request</Text>
      </View>
    );
  }
  const scale = width / map.widthPx;
  const tile = 256 * scale;
  return (
    <View style={{ width, height: map.heightPx * scale, position: "relative", overflow: "hidden", backgroundColor: LIGHT, borderWidth: 0.5, borderColor: "#e6e6e6" }}>
      {map.tiles.map((t) =>
        t.image ? (
          <Img key={`${t.col}-${t.row}`} asset={t.image} style={{ position: "absolute", left: t.col * tile, top: t.row * tile, width: tile, height: tile, objectFit: "fill" }} />
        ) : null,
      )}
      {map.pins.map((p) => (
        <View
          key={`${p.label}-${p.x}`}
          style={{
            position: "absolute",
            left: p.x * scale - 9,
            top: p.y * scale - 9,
            width: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: NAVY,
            borderWidth: 2,
            borderColor: GOLD,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: "#fff", fontSize: 7.5, fontFamily: "Helvetica-Bold" }}>{p.label}</Text>
        </View>
      ))}
      <Text style={{ position: "absolute", right: 3, bottom: 2, fontSize: 5.5, color: "#555" }}>© OpenStreetMap contributors</Text>
    </View>
  );
}

function Footer({ text, code }: { text: string; code: string }) {
  return (
    <View style={s.footer} fixed>
      <Text>{text}</Text>
      <Text render={({ pageNumber, totalPages }) => `${code}  ·  ${pageNumber} / ${totalPages}`} />
    </View>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ width: "50%", marginBottom: 10 }}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.value}>{value || "—"}</Text>
    </View>
  );
}

export function ProposalPdf({ p }: { p: PreparedProposal }) {
  const { proposal, client, settings, sites, totals } = p;
  const code = `${proposal.code} v${proposal.version}`;

  return (
    <Document title={`${proposal.title} – ${client.company}`} author={settings.company_name} subject="Outdoor advertising proposal">
      {/* Cover */}
      <Page size="A4" orientation="landscape" style={{ backgroundColor: NAVY, color: "#fff", flexDirection: "row" }}>
        <View style={{ width: "52%", padding: 48, justifyContent: "space-between" }}>
          <View>
            {p.logo ? (
              <Img asset={p.logo} style={{ width: 170, height: (170 * p.logo.height) / p.logo.width, objectFit: "contain" }} />
            ) : (
              <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 16 }}>{settings.company_name}</Text>
            )}
            <Text style={{ ...s.eyebrow, marginTop: 8 }}>{BRAND.services} · Goa</Text>
          </View>
          <View>
            <Text style={s.eyebrow}>Campaign proposal</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 34, marginTop: 10, lineHeight: 1.15 }}>{proposal.title}</Text>
            <View style={s.rule} />
            <Text style={{ fontSize: 13 }}>Prepared for {client.company}</Text>
            {client.contact_name ? <Text style={{ fontSize: 10, color: "#e6e6e6", marginTop: 4 }}>Attn: {client.contact_name}</Text> : null}
            <Text style={{ fontSize: 10, color: "#e6e6e6", marginTop: 14 }}>
              Campaign: {formatDateRange(proposal.start_date, proposal.end_date)} · {sites.length} site{sites.length === 1 ? "" : "s"}
            </Text>
          </View>
          <Text style={{ fontSize: 8, color: "#a3a3a3" }}>
            {code} · Issued {formatDate(proposal.sent_at ?? proposal.created_at)}
          </Text>
        </View>
        <View style={{ width: "48%", position: "relative" }}>
          <PhotoBox asset={p.coverPhoto} width={404} height={595.28} label=" " />
          <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, backgroundColor: GOLD }} />
        </View>
      </Page>

      {/* Overview */}
      <Page size="A4" orientation="landscape" style={s.page}>
        <View style={{ flexDirection: "row", gap: 28 }}>
          <View style={{ width: 300 }}>
            <Text style={s.eyebrow}>Overview</Text>
            <Text style={s.h1}>Your campaign at a glance</Text>
            <View style={s.rule} />
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              <Detail label="Client" value={client.company} />
              <Detail label="Campaign period" value={formatDateRange(proposal.start_date, proposal.end_date)} />
              <Detail label="Duration" value={`${totals.days} days`} />
              <Detail label="Sites" value={String(sites.length)} />
              <Detail label="Total area" value={`${formatNumber(sites.reduce((a, x) => a + x.hoarding.area_sqft, 0))} sq.ft`} />
              <Detail label="Estimated value" value={formatINRPlain(totals.total)} />
            </View>
            {proposal.brief ? (
              <View style={{ marginTop: 6 }}>
                <Text style={s.label}>Brief</Text>
                <Text style={{ marginTop: 3, lineHeight: 1.4 }}>{proposal.brief}</Text>
              </View>
            ) : null}
            {proposal.notes ? (
              <View style={{ marginTop: 10 }}>
                <Text style={s.label}>Why these sites</Text>
                <Text style={{ marginTop: 3, lineHeight: 1.4 }}>{proposal.notes}</Text>
              </View>
            ) : null}
          </View>
          <View style={{ flex: 1 }}>
            <MapView map={p.overviewMap} width={432} />
            <View style={{ marginTop: 10 }}>
              {sites.map((x) => (
                <Text key={x.hoarding.id} style={{ fontSize: 8.5, marginBottom: 2 }}>
                  <Text style={{ fontFamily: "Helvetica-Bold", color: GOLD }}>{x.index}. </Text>
                  {x.hoarding.code} – {x.hoarding.name}, {locationLabel(x.hoarding)}
                </Text>
              ))}
            </View>
          </View>
        </View>
        <Footer text={settings.proposal_footer} code={code} />
      </Page>

      {/* One page per site */}
      {sites.map((x) => (
        <Page key={x.hoarding.id} size="A4" orientation="landscape" style={s.page}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
            <View>
              <Text style={s.eyebrow}>Site {x.index} of {sites.length} · {x.hoarding.code}</Text>
              <Text style={s.h2}>{x.hoarding.name}</Text>
              <Text style={{ color: MUTED, marginTop: 2 }}>{x.hoarding.address || locationLabel(x.hoarding)}</Text>
            </View>
            <View style={{ backgroundColor: NAVY, paddingVertical: 8, paddingHorizontal: 14 }}>
              <Text style={{ color: "#e6e6e6", fontSize: 7.5 }}>MONTHLY RENTAL</Text>
              <Text style={{ color: "#fff", fontFamily: "Helvetica-Bold", fontSize: 14, marginTop: 2 }}>{formatINRPlain(x.monthlyRate)}</Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 20, marginTop: 14 }}>
            <View style={{ width: 470 }}>
              <PhotoBox asset={x.photo} width={470} height={300} label={x.hoarding.code} />
              {x.extraPhoto ? <Img asset={x.extraPhoto} style={{ width: 470, height: 110, marginTop: 6 }} /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                <Detail label="Size (W × H)" value={`${formatNumber(x.hoarding.width_ft)} × ${formatNumber(x.hoarding.height_ft)} ft`} />
                <Detail label="Area" value={`${formatNumber(x.hoarding.area_sqft)} sq.ft`} />
                <Detail label="Area / district" value={locationLabel(x.hoarding)} />
                <Detail label="Road" value={x.hoarding.road} />
                <Detail label="Illumination" value={x.hoarding.illumination} />
                <Detail label={`Campaign (${totals.days} days)`} value={formatINRPlain(x.amount)} />
              </View>
              <MapView map={x.map} width={272} />
              {x.hoarding.visibility_notes || x.hoarding.landmarks ? (
                <Text style={{ fontSize: 8.5, marginTop: 8, lineHeight: 1.35, color: NAVY_SOFT }}>
                  {[x.hoarding.visibility_notes, x.hoarding.landmarks && `Landmarks: ${x.hoarding.landmarks}`].filter(Boolean).join("\n")}
                </Text>
              ) : null}
              {x.note ? <Text style={{ fontSize: 9, marginTop: 6, fontFamily: "Helvetica-Oblique" }}>{x.note}</Text> : null}
            </View>
          </View>
          <Footer text={settings.proposal_footer} code={code} />
        </Page>
      ))}

      {/* Pricing & terms */}
      <Page size="A4" orientation="landscape" style={s.page}>
        <Text style={s.eyebrow}>Investment</Text>
        <Text style={s.h1}>Pricing summary</Text>
        <View style={s.rule} />
        <View style={s.tableHead}>
          <Text style={[s.cell, { width: 30 }]}>#</Text>
          <Text style={[s.cell, { width: 70 }]}>ID</Text>
          <Text style={[s.cell, { flex: 1 }]}>Site</Text>
          <Text style={[s.cell, { width: 90 }]}>Size</Text>
          <Text style={[s.cell, { width: 90, textAlign: "right" }]}>Rate / month</Text>
          <Text style={[s.cell, { width: 50, textAlign: "right" }]}>GST</Text>
          <Text style={[s.cell, { width: 100, textAlign: "right" }]}>Amount</Text>
        </View>
        {sites.map((x) => (
          <View key={x.hoarding.id} style={s.tableRow} wrap={false}>
            <Text style={[s.cell, { width: 30 }]}>{x.index}</Text>
            <Text style={[s.cell, { width: 70 }]}>{x.hoarding.code}</Text>
            <Text style={[s.cell, { flex: 1 }]}>{x.hoarding.name}, {locationLabel(x.hoarding)}</Text>
            <Text style={[s.cell, { width: 90 }]}>{formatNumber(x.hoarding.width_ft)} × {formatNumber(x.hoarding.height_ft)} ft</Text>
            <Text style={[s.cell, { width: 90, textAlign: "right" }]}>{formatINRPlain(x.monthlyRate)}</Text>
            <Text style={[s.cell, { width: 50, textAlign: "right" }]}>{formatNumber(x.gstPercent)}%</Text>
            <Text style={[s.cell, { width: 100, textAlign: "right" }]}>{formatINRPlain(x.amount)}</Text>
          </View>
        ))}
        <View style={{ alignSelf: "flex-end", width: 260, marginTop: 12 }}>
          {[
            ["Campaign period", formatDateRange(proposal.start_date, proposal.end_date)],
            ["Duration", `${totals.days} days (${formatNumber(totals.months)} months)`],
            ["Rental subtotal", formatINRPlain(totals.subtotal)],
            ["GST", formatINRPlain(totals.gst)],
          ].map(([k, v]) => (
            <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 }}>
              <Text style={{ color: MUTED }}>{k}</Text>
              <Text>{v}</Text>
            </View>
          ))}
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4, paddingTop: 6, borderTopWidth: 1, borderTopColor: GOLD }}>
            <Text style={{ fontFamily: "Helvetica-Bold" }}>Estimated total</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 12 }}>{formatINRPlain(totals.total)}</Text>
          </View>
        </View>
        <View style={{ marginTop: 22, flexDirection: "row", gap: 30 }} wrap={false}>
          <View style={{ flex: 1.4 }}>
            <Text style={s.label}>Terms & notes</Text>
            <Text style={{ marginTop: 4, fontSize: 8.5, lineHeight: 1.45, color: NAVY_SOFT }}>{settings.proposal_terms}</Text>
            <Text style={{ marginTop: 6, fontSize: 8, color: MUTED }}>
              Amounts are pro-rata on a 30-day month. GST charged as applicable. This proposal does not constitute a booking.
            </Text>
          </View>
          <View style={{ flex: 1, backgroundColor: LIGHT, padding: 14 }}>
            <Text style={s.label}>Contact</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 13, marginTop: 4 }}>{settings.company_name}</Text>
            {settings.contact_person ? (
              <Text style={{ marginTop: 3, fontFamily: "Helvetica-Bold" }}>
                {settings.contact_person}
                {settings.contact_title ? <Text style={{ fontFamily: "Helvetica", color: MUTED }}> · {settings.contact_title}</Text> : null}
              </Text>
            ) : null}
            {settings.phone ? <Text style={{ marginTop: 3 }}>{settings.phone}</Text> : null}
            {settings.email ? <Text style={{ marginTop: 2 }}>{settings.email}</Text> : null}
            <Text style={{ marginTop: 2, color: MUTED }}>{settings.address}</Text>
          </View>
        </View>
        <Footer text={settings.proposal_footer} code={code} />
      </Page>
    </Document>
  );
}

export async function renderProposalPdf(p: PreparedProposal) {
  return renderToBuffer(<ProposalPdf p={p} />);
}
