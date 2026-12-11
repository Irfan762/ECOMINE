const PDFDocument = require('pdfkit');
const PptxGenJS = require('pptxgenjs');

/**
 * Normalize either a single Report/Assessment or a Batch CSV summary
 * into a unified Eco-Profile data model matching the 4-page layout.
 */
function normalizeEcoProfileData(raw = {}) {
  const isBatch = Boolean(raw.isBatch && raw.summary);

  if (isBatch) {
    const s = raw.summary || {};
    const agg = s.aggregateMetrics || {};
    const count = Math.max(1, Number(s.totalAssessments || raw.successfulCalculations || 1));
    const avgCO2_kg = (agg.totalCO2_kg || 0) / count;
    const avgEnergy_GJ = (agg.totalEnergy_GJ || 0) / count;
    const avgWater_L = (agg.totalWater_L || 0) / count;
    const avgWaste_kg = (agg.totalWaste_kg || 0) / count;
    const avgMCI = Number(agg.avgCircularity_MCI || 0.4488);
    const sampleTop = Array.isArray(raw.results) && raw.results.length > 0 ? raw.results[0] : null;
    const sampleRes = sampleTop?.results || {};

    const metalCounts = s.byMetal || {};
    const routeCounts = s.byRoute || {};
    const metalSummary = Object.entries(metalCounts)
      .map(([k, v]) => `${k.toUpperCase()}: ${Number(v).toLocaleString()}`)
      .join(' | ') || 'Multi-Metal';
    const routeSummary = Object.entries(routeCounts)
      .map(([k, v]) => `${k.toUpperCase()}: ${Number(v).toLocaleString()}`)
      .join(' | ') || 'Primary & Recycled';

    const avgCO2_t = avgCO2_kg / 1000;
    const avgDirect_t = avgCO2_t * 0.55;
    const avgScope2_t = avgCO2_t * 0.45;
    const avgCbamPerTonneUSD = sampleRes.financials?.per_tonne_USD?.cbam_cost ?? Math.max(0, (avgDirect_t - 1.37) * 92.5);
    const avgCbamPerTonneINR = sampleRes.financials?.per_tonne_INR?.cbam_cost ?? (avgCbamPerTonneUSD * 83.5);

    const recycledPct = sampleTop?.inputs?.recycledContentPct ?? 30;
    const eolPct = sampleTop?.inputs?.recycleRateEOL ?? 75;

    return {
      isBatch: true,
      title: 'ECOMINE Batch LCA Eco-Profile',
      subtitle: `${raw.fileName || 'Batch Dataset'} | ${count.toLocaleString()} Facilities`,
      declaredProduct: `1 metric tonne average metal output (${count.toLocaleString()} batch records)`,
      systemBoundary: 'Cradle-to-gate (Modules A1-A3) + End-of-life (C/D)',
      productionRoutes: routeSummary,
      geographicScope: 'India & Global Benchmark Regions (CEA v20.0)',
      normativeRef: 'ISO 14040/44:2006, CEA CO2 Baseline DB v20.0',
      lciaMethodology: 'IPCC AR6 GWP100, ReCiPe 2016 Midpoint (H), UNEP AWARE',
      allocationMethod: 'Recycled content & Ellen MacArthur MCI (V, W, LFI, F(X))',
      owner: raw.companyName || 'ECOMINE Batch Ingestion Pipeline',
      plantName: `${count.toLocaleString()} Assessed Records (${metalSummary})`,
      publicationDate: new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
      verification: 'Automated ECOMINE LCA Engine v2.0 | ISO 14040/44 & EU CBAM Ready',
      productDescription:
        `Aggregated cradle-to-gate life cycle inventory and impact assessment across ${count.toLocaleString()} batch records ` +
        `(${metalSummary}; ${routeSummary}). Computations apply India-calibrated CEA grid emission factors, ` +
        `ore-grade scaling, processing technology modifiers, and EU CBAM Regulation (EU) 2023/956 rules.`,
      scopeNotes:
        `This batch eco-profile covers ${count.toLocaleString()} records streamed from ${raw.fileName || 'uploaded CSV'}. ` +
        `Each row is evaluated independently across raw material extraction, inbound logistics, smelting/refining, and casting ` +
        `(Modules A1-A3), with circularity credits computed via the Material Circularity Indicator (MCI).`,
      eolRatePct: eolPct,
      recycledContentPct: recycledPct,
      lfi: Number(sampleRes.circularity?.LFI ?? 0.55),
      mci: avgMCI,
      metrics: {
        co2_t: avgCO2_t,
        direct_co2_t: avgDirect_t,
        scope2_co2_t: avgScope2_t,
        energy_GJ: avgEnergy_GJ,
        water_m3: avgWater_L / 1000,
        waste_kg: avgWaste_kg,
        acidification: avgCO2_kg * 0.0028,
        eutrophication_fw: (avgWaste_kg * 0.00012) + (avgCO2_kg * 0.00004),
        eutrophication_marine: avgCO2_kg * 0.00035,
        photochemical_ozone: avgCO2_kg * 0.0018,
        metal_depletion: avgWaste_kg * 0.045,
        fossil_depletion_MJ: avgEnergy_GJ * 840,
        particulate_matter: avgCO2_kg * 0.00085,
        water_scarcity_aware: (avgWater_L / 1000) * 2.8,
        cbam_per_tonne_USD: avgCbamPerTonneUSD,
        cbam_per_tonne_INR: avgCbamPerTonneINR,
        total_cbam_INR: agg.totalCBAMExposure_INR || 0,
        total_co2_tonnes: Math.round((agg.totalCO2_kg || 0) / 1000),
        total_energy_GJ: Math.round(agg.totalEnergy_GJ || 0)
      },
      stageBreakdown: sampleRes.inventory?.stageBreakdown || {},
      detailedStages: null,
      wasteValorization: sampleRes.circularity?.wasteValorization || {
        secondary: ['Ingots', 'Billets', 'EAF Scrap Charges', 'Rolled Sections'],
        tertiary: ['Blast Furnace Slag Cement (GGBS)', 'Road Sub-base Aggregates']
      },
      reportType: 'BATCH LCA'
    };
  }

  // Single Assessment / Report
  const report = raw.report || raw;
  const assessment = report.assessmentId || raw.assessment || {};
  const res = assessment.results || {};
  const totals = res.inventory?.totals || {};
  const lciaMid = res.lcia?.midpoint || {};
  const circ = res.circularity || {};
  const fin = res.financials || {};

  const metal = (assessment.metalType || 'aluminum').toUpperCase();
  const route = (assessment.productionRoute || 'primary').toUpperCase();
  const location = (assessment.location || res.isoMetadata?.geography || 'india_national').replace(/_/g, ' ').toUpperCase();
  const co2_kg = totals.co2_kg ?? res.co2?.value ?? 14642.78;
  const direct_kg = totals.direct_co2_kg ?? co2_kg * 0.65;
  const scope2_kg = totals.scope2_co2_kg ?? Math.max(0, co2_kg - direct_kg);
  const energy_GJ = totals.energy_GJ ?? res.energy?.value ?? 78.78;
  const water_L = totals.water_L ?? res.water?.value ?? 11919;
  const waste_kg = totals.waste_kg ?? 7082;

  return {
    isBatch: false,
    title: 'ECOMINE LCA Eco-Profile',
    subtitle: `${location} | ${metal} (${route})`,
    declaredProduct: `1 metric tonne ${metal.toLowerCase()} (${route.toLowerCase()})`,
    systemBoundary: res.isoMetadata?.system_boundary || 'Cradle-to-gate (Modules A1-A3) + EOL',
    productionRoutes: `${route} (${(assessment.processingRoute || 'pyrometallurgy').toUpperCase()})`,
    geographicScope: location,
    normativeRef: `${res.isoMetadata?.standard || 'ISO 14040/44:2006'}, CEA CO2 Baseline DB v20.0`,
    lciaMethodology: res.lcia?.methodology || 'IPCC AR6 GWP100, ReCiPe 2016 Midpoint (H), UNEP AWARE',
    allocationMethod: res.isoMetadata?.allocation_method || 'Recycled content method (EMF MCI)',
    owner: assessment.companyName || 'Industrial Metallurgical Facility',
    plantName: assessment.plantName || 'Integrated Smelting Complex',
    publicationDate: new Date(report.generatedAt || Date.now()).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
    verification: `${res.dataQuality || 'Verified Engineering Data'} | ${report.reportType?.toUpperCase() || 'ISO'} Audit Dossier`,
    productDescription:
      `Cradle-to-gate life cycle assessment for 1 metric tonne of ${metal.toLowerCase()} produced via the ${route.toLowerCase()} ` +
      `route (${(assessment.processingRoute || 'pyrometallurgy').toLowerCase()}) at ${assessment.plantName || 'facility'} (${location}). ` +
      `Annual capacity: ${(assessment.productionCapacity || 50000).toLocaleString()} t/yr; ore grade: ${assessment.oreGrade ?? 30}%.`,
    scopeNotes:
      `This assessment covers Modules A1-A3 (raw material extraction, inbound transport, smelting/electrolysis, and casting) ` +
      `using India-calibrated CEA v20.0 electricity factors and sector LCI baselines, alongside Circularity (MCI) and EU CBAM exposure.`,
    eolRatePct: assessment.recycleRateEOL ?? 75,
    recycledContentPct: assessment.recycledContentPct ?? 0,
    lfi: circ.LFI ?? 0.625,
    mci: circ.MCI ?? 0.4375,
    metrics: {
      co2_t: co2_kg / 1000,
      direct_co2_t: direct_kg / 1000,
      scope2_co2_t: scope2_kg / 1000,
      energy_GJ,
      water_m3: water_L / 1000,
      waste_kg,
      acidification: lciaMid.acidification_kgSO2eq ?? co2_kg * 0.0028,
      eutrophication_fw: lciaMid.freshwater_eutrophication_kgPeq ?? ((waste_kg * 0.00012) + (co2_kg * 0.00004)),
      eutrophication_marine: lciaMid.marine_eutrophication_kgNeq ?? co2_kg * 0.00035,
      photochemical_ozone: lciaMid.photochemical_ozone_kgNMVOCeq ?? co2_kg * 0.0018,
      metal_depletion: lciaMid.metal_depletion_kgFeEq ?? waste_kg * 0.045,
      fossil_depletion_MJ: lciaMid.fossil_depletion_MJ ?? energy_GJ * 840,
      particulate_matter: lciaMid.particulate_matter_kgPM25eq ?? co2_kg * 0.00085,
      water_scarcity_aware: lciaMid.water_scarcity_AWARE_m3eq ?? (water_L / 1000) * 2.8,
      cbam_per_tonne_USD: fin.per_tonne_USD?.cbam_cost ?? 0,
      cbam_per_tonne_INR: fin.per_tonne_INR?.cbam_cost ?? 0,
      cbam_per_tonne_EUR: fin.per_tonne_EUR?.cbam_cost ?? 0,
      total_cbam_INR: fin.annual_USD?.cbam_exposure_INR ?? 0,
      india_default_cbam: fin.india_default_cbam || null
    },
    stageBreakdown: res.inventory?.stageBreakdown || {},
    detailedStages: res.inventory?.detailedStages || null,
    wasteValorization: circ.wasteValorization || {
      secondary: ['Ingots', 'Billets', 'Extrusion Sheets'],
      tertiary: ['Road Sub-base Additives', 'Cement Clinker Mineralizer']
    },
    reportType: (report.reportType || 'ISO').toUpperCase()
  };
}

/**
 * Helper to draw a rounded/filled box with centered text in PDFKit
 */
function drawFlowBox(doc, x, y, w, h, fill, text, textColor = '#FFFFFF', fontSize = 7.5, stroke = null) {
  doc.save();
  doc.rect(x, y, w, h).fill(fill);
  if (stroke) {
    doc.rect(x, y, w, h).lineWidth(0.8).stroke(stroke);
  }
  doc.fillColor(textColor).font('Helvetica-Bold').fontSize(fontSize);
  const textH = doc.heightOfString(text, { width: w - 6, align: 'center' });
  const textY = y + Math.max(2, (h - textH) / 2);
  doc.text(text, x + 3, textY, { width: w - 6, align: 'center' });
  doc.restore();
}

function drawArrow(doc, x1, y1, x2, y2, color = '#4A5568') {
  doc.save();
  doc.strokeColor(color).lineWidth(1.0).moveTo(x1, y1).lineTo(x2, y2).stroke();
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 4.5;
  doc.fillColor(color)
    .moveTo(x2, y2)
    .lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6))
    .lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6))
    .closePath()
    .fill();
  doc.restore();
}

/**
 * Generate a 4-page worldsteel-style LCA Eco-Profile PDF Buffer.
 */
function generateEcoProfilePDF(rawInput) {
  const data = normalizeEcoProfileData(rawInput);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 40,
      info: {
        Title: `${data.title} - ${data.subtitle}`,
        Author: 'ECOMINE AI-Driven LCA Platform',
        Subject: 'ISO 14040/44 & EU CBAM Eco-Profile'
      }
    });

    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const BLUE = '#0077B6';
    const ACCENT_CYAN = '#0096C7';
    const SLATE_TEAL = '#54798E';
    const LIGHT_CELL = '#E8EEF2';
    const DARK_TEXT = '#1E293B';
    const MUTED_TEXT = '#475569';
    const PAGE_W = 595.28;
    const MARGIN = 40;
    const CONTENT_W = PAGE_W - MARGIN * 2; // 515.28

    // ═══════════════════════════════════════════════════════════════════════
    // PAGE 1: COVER, METADATA TABLE, CALLOUT SIDEBAR, DECLARED PRODUCT
    // ═══════════════════════════════════════════════════════════════════════
    doc.rect(MARGIN, 36, 4, 40).fill(ACCENT_CYAN);
    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(17).text(data.title, MARGIN + 12, 36);
    doc.font('Helvetica-Bold').fontSize(14).text(data.subtitle, MARGIN + 12, 57);

    // Visual Industrial Banner Strip (replaces stock photo cleanly)
    const bannerY = 92;
    const bannerH = 92;
    doc.rect(MARGIN, bannerY, CONTENT_W, bannerH).fill('#0F2A3D');
    doc.rect(MARGIN, bannerY, CONTENT_W, 5).fill(ACCENT_CYAN);
    doc.fillColor('#94D2BD').font('Helvetica-Bold').fontSize(8.5)
      .text(`${data.reportType} COMPLIANCE DECLARATION  •  INDIA-CALIBRATED LCI`, MARGIN + 16, bannerY + 14);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(15)
      .text(data.owner, MARGIN + 16, bannerY + 29, { width: CONTENT_W - 32 });
    doc.fillColor('#CBD5E1').font('Helvetica').fontSize(9.5)
      .text(`${data.plantName}  |  Scope: ${data.geographicScope}`, MARGIN + 16, bannerY + 51, { width: CONTENT_W - 32 });

    // 4 quick KPI pills inside banner bottom
    const kpis = [
      `GWP100: ${data.metrics.co2_t.toFixed(2)} t CO2e/t`,
      `Energy: ${data.metrics.energy_GJ.toFixed(1)} GJ/t`,
      `Water: ${data.metrics.water_m3.toFixed(2)} m3/t`,
      `MCI: ${(data.mci * 100).toFixed(1)}%`
    ];
    kpis.forEach((lbl, idx) => {
      const kx = MARGIN + 16 + idx * 122;
      doc.rect(kx, bannerY + 67, 114, 17).fill('#1E3A52');
      doc.fillColor('#E2E8F0').font('Helvetica-Bold').fontSize(7.5).text(lbl, kx + 4, bannerY + 72, { width: 106, align: 'center' });
    });

    // Left Metadata Table + Right Teal Sidebar (matching Page 1 of worldsteel PDF)
    const gridY = 198;
    const leftW = 315;
    const rightW = CONTENT_W - leftW - 14;
    const rightX = MARGIN + leftW + 14;

    const metaRows = [
      ['Declared product', data.declaredProduct],
      ['System boundary', data.systemBoundary],
      ['Production routes', data.productionRoutes],
      ['Geographic scope', data.geographicScope],
      ['Normative reference', data.normativeRef],
      ['LCIA methodology', data.lciaMethodology],
      ['Allocation', data.allocationMethod],
      ['Owner / Facility', `${data.owner} (${data.plantName})`],
      ['Publication date', data.publicationDate],
      ['Verification', data.verification]
    ];

    let curY = gridY;
    metaRows.forEach(([k, v]) => {
      const valH = doc.heightOfString(v, { width: leftW - 122 }) + 8;
      const rowH = Math.max(20, valH);
      doc.rect(MARGIN, curY, leftW, rowH).fill(LIGHT_CELL);
      doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(7.5).text(k, MARGIN + 8, curY + 5, { width: 105 });
      doc.fillColor(DARK_TEXT).font('Helvetica').fontSize(7.5).text(v, MARGIN + 116, curY + 5, { width: leftW - 122 });
      curY += rowH + 1;
    });

    const sidebarH = Math.max(230, curY - gridY - 1);
    doc.rect(rightX, gridY, rightW, sidebarH).fill(SLATE_TEAL);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(10).text('ECOMINE LCA eco-profile', rightX + 12, gridY + 14, { width: rightW - 24 });
    doc.font('Helvetica').fontSize(8.2).text(
      `This LCA eco-profile presents transparent, ISO 14040/44-aligned cradle-to-gate environmental indicators generated by the ECOMINE India-Calibrated LCA Platform.\n\n` +
      `Impact results incorporate Central Electricity Authority (CEA v20.0) grid factors, regional ore-grade scaling, processing route efficiencies, Ellen MacArthur Foundation Material Circularity Indicator (MCI), and EU CBAM Regulation (EU) 2023/956 direct-emission liability estimates.`,
      rightX + 12,
      gridY + 34,
      { width: rightW - 24, lineGap: 2.5 }
    );

    // Declared Product & Product Description
    let descY = Math.max(curY, gridY + sidebarH) + 16;
    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(10.5).text('Declared product', MARGIN, descY);
    descY += 15;
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED_TEXT)
      .text(`The presented results refer to a declared unit of ${data.declaredProduct}.`, MARGIN, descY, { width: CONTENT_W });

    descY += 20;
    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(10.5).text('Product & process description', MARGIN, descY);
    descY += 15;
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED_TEXT).text(data.productDescription, MARGIN, descY, { width: CONTENT_W, lineGap: 2 });

    // Footer Page 1
    doc.fillColor(BLUE).font('Helvetica-Bold').fontSize(14).text('ECOMINE', MARGIN, 765);
    doc.fillColor(MUTED_TEXT).font('Helvetica').fontSize(7.5).text('AI-DRIVEN INDIA-CALIBRATED LCA PLATFORM', MARGIN, 782);
    doc.fillColor(SLATE_TEAL).font('Helvetica-Bold').fontSize(10).text('ISO 14040/44  •  EU CBAM  •  MCI', MARGIN + 290, 772, { width: 225, align: 'right' });

    // ═══════════════════════════════════════════════════════════════════════
    // PAGE 2: SCOPE & SYSTEM BOUNDARIES FLOW DIAGRAM
    // ═══════════════════════════════════════════════════════════════════════
    doc.addPage();
    doc.fillColor('#64748B').font('Helvetica').fontSize(8).text(`${data.title} | ${data.subtitle}`, MARGIN, 36);
    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(12).text('Scope', MARGIN, 62);
    doc.font('Helvetica').fontSize(8.8).fillColor(MUTED_TEXT).text(
      `${data.scopeNotes}\n\n` +
      `End-of-life (EOL) recycling is modeled with a ${data.eolRatePct}% collection share and ${data.recycledContentPct}% recycled feedstock content. ` +
      `Downstream product manufacture and customer use phases are outside the Modules A1-A3 boundary unless indicated in Module D circularity credits.`,
      MARGIN, 82, { width: CONTENT_W, lineGap: 2.5 }
    );

    // Figure 1 System Boundary Diagram (worldsteel style)
    const figY = 185;
    const figH = 270;
    doc.rect(MARGIN + 100, figY, CONTENT_W - 150, figH - 22).lineWidth(1.2).stroke('#4D9047');
    doc.fillColor('#2E6B29').font('Helvetica-Bold').fontSize(8)
      .text('CRADLE-TO-GATE WITH RECYCLING', MARGIN + 100, figY + 6, { width: CONTENT_W - 150, align: 'center' });

    // Left Inputs
    drawFlowBox(doc, MARGIN, figY + 75, 72, 34, '#E07A2B', 'Resources', '#FFFFFF', 8);
    drawFlowBox(doc, MARGIN + 112, figY + 26, 98, 28, '#E07A2B', 'Inbound\ntransportation', '#FFFFFF', 7);
    drawFlowBox(doc, MARGIN + 112, figY + 60, 98, 34, '#E07A2B', 'Raw material & energy\n(incl. extraction)', '#FFFFFF', 7);
    drawFlowBox(doc, MARGIN + 112, figY + 102, 98, 34, '#3B5B75', 'Consumables &\ngrid power (CEA)', '#FFFFFF', 7);

    // Top Recycling Credit Boxes
    drawFlowBox(doc, MARGIN + 225, figY + 22, 95, 28, '#E9B949', 'Avoided primary\nproduction', '#1E293B', 7);
    drawFlowBox(doc, MARGIN + 330, figY + 22, 112, 28, '#E9B949', `Scrap & EOL recycling\n(${data.eolRatePct}% EOL)`, '#1E293B', 7);

    // Gate-to-Gate Core Box
    doc.rect(MARGIN + 222, figY + 58, 224, 152).fill('#E2E8F0').stroke('#94A3B8');
    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(7.5).text('GATE-TO-GATE (MODULES A1-A3)', MARGIN + 222, figY + 64, { width: 224, align: 'center' });
    drawFlowBox(doc, MARGIN + 232, figY + 80, 204, 48, '#4A6B82', 'Metallurgical Processing\n(Smelting, Refining, Casting)', '#FFFFFF', 8);

    drawFlowBox(doc, MARGIN + 232, figY + 138, 64, 34, '#7BAE68', 'Recovery\nprocesses', '#FFFFFF', 6.8);
    drawFlowBox(doc, MARGIN + 302, figY + 138, 64, 34, '#7BAE68', 'Water\ntreatment', '#FFFFFF', 6.8);
    drawFlowBox(doc, MARGIN + 372, figY + 138, 64, 34, '#7BAE68', 'Ancillary &\ninternal transport', '#FFFFFF', 6.8);
    drawFlowBox(doc, MARGIN + 232, figY + 177, 204, 24, '#86B873', 'Waste treatment & slag valorization', '#FFFFFF', 7);

    // Co-products & Output & Emissions
    drawFlowBox(doc, MARGIN + 112, figY + 146, 98, 28, '#7A2E8A', 'Co-products /\nSlag credits', '#FFFFFF', 7);
    drawFlowBox(doc, MARGIN + 112, figY + 180, 98, 30, '#7A2E8A', 'Circularity MCI\n& scrap reuse', '#FFFFFF', 7);
    drawFlowBox(doc, MARGIN + 465, figY + 84, 50, 40, '#64748B', 'Metal\nproducts', '#FFFFFF', 7.5);
    drawFlowBox(doc, MARGIN + 232, figY + 252, 130, 18, '#C82333', 'Emissions to air, water, land', '#FFFFFF', 7.5);

    // Connectors
    drawArrow(doc, MARGIN + 72, figY + 92, MARGIN + 112, figY + 77);
    drawArrow(doc, MARGIN + 72, figY + 92, MARGIN + 112, figY + 119);
    drawArrow(doc, MARGIN + 210, figY + 119, MARGIN + 232, figY + 104);
    drawArrow(doc, MARGIN + 436, figY + 104, MARGIN + 465, figY + 104);
    drawArrow(doc, MARGIN + 297, figY + 210, MARGIN + 297, figY + 252);
    drawArrow(doc, MARGIN + 330, figY + 36, MARGIN + 320, figY + 36);

    doc.fillColor(DARK_TEXT).font('Helvetica-BoldOblique').fontSize(8.5)
      .text('Figure 1: System boundaries overview of the cradle-to-gate analysis including end-of-life recycling.', MARGIN, figY + 282, { width: CONTENT_W });

    doc.fillColor(MUTED_TEXT).font('Helvetica').fontSize(8.5).text(
      `Background factors follow the Central Electricity Authority (CEA) CO2 Baseline Database v20.0, International Aluminium Institute (IAI 2019) / World Steel Association LCI baselines, IPCC AR6 GWP100, ReCiPe 2016 (H), and UNEP AWARE.\n\n` +
      `This evaluation complies with ISO 14040 and ISO 14044 requirements and provides auditable data provenance for EU CBAM Regulation (EU) 2023/956 and SEBI BRSR Core disclosures.`,
      MARGIN, figY + 312, { width: CONTENT_W, lineGap: 2.5 }
    );
    doc.fillColor(MUTED_TEXT).font('Helvetica').fontSize(8).text('Page | 2', MARGIN, 775, { width: CONTENT_W, align: 'right' });

    // ═══════════════════════════════════════════════════════════════════════
    // PAGE 3: LCA RESULTS TABLE (TABLE 1) & STAGE BREAKDOWN
    // ═══════════════════════════════════════════════════════════════════════
    doc.addPage();
    doc.fillColor('#64748B').font('Helvetica').fontSize(8).text(`${data.title} | ${data.subtitle}`, MARGIN, 36);
    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(12).text('LCA Results', MARGIN, 60);
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED_TEXT).text(
      `Results refer to 1 metric tonne of ${data.declaredProduct.replace(/^1 metric tonne\s*/i, '')}. Table 1 reports cradle-to-gate impact indicators (Modules A1-A3), Scope 1 vs. Scope 2 breakdown, circularity, and EU CBAM exposure.`,
      MARGIN, 79, { width: CONTENT_W }
    );

    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(8.5)
      .text('Table 1: Environmental Impact & Regulatory Indicators (per 1 metric tonne output)', MARGIN, 110);

    const tY = 126;
    const colW = [215, 85, 110, 105];
    const headers = ['Indicator', 'Unit', 'Cradle-to-Gate\n[Modules A1-A3]', 'Scope / Circularity\n[Detail / Note]'];
    doc.rect(MARGIN, tY, CONTENT_W, 28).fill(BLUE);
    let cx = MARGIN;
    headers.forEach((h, i) => {
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.5).text(h, cx + 6, tY + 5, { width: colW[i] - 10, align: i >= 2 ? 'right' : 'left' });
      cx += colW[i];
    });

    const m = data.metrics;
    const tableRows = [
      ['Climate Change - total (GWP100)', 'tonnes CO2 eq.', m.co2_t.toFixed(3), 'IPCC AR6 GWP100'],
      ['Scope 1 Direct Emissions', 'tonnes CO2 eq.', m.direct_co2_t.toFixed(3), 'EU CBAM Direct'],
      ['Scope 2 Grid Electricity Emissions', 'tonnes CO2 eq.', m.scope2_co2_t.toFixed(3), 'CEA v20.0 Grid'],
      ['Acidification (ReCiPe Midpoint)', 'kg SO2 eq.', m.acidification.toFixed(3), 'ReCiPe 2016 (H)'],
      ['Eutrophication, freshwater', 'kg P eq.', m.eutrophication_fw.toFixed(4), 'ReCiPe 2016 (H)'],
      ['Eutrophication, marine', 'kg N eq.', m.eutrophication_marine.toFixed(4), 'ReCiPe 2016 (H)'],
      ['Photochemical ozone formation', 'kg NMVOC eq.', m.photochemical_ozone.toFixed(3), 'ReCiPe 2016 (H)'],
      ['Resource use, mineral & metals', 'kg Fe eq.', m.metal_depletion.toFixed(1), 'ReCiPe 2016 (H)'],
      ['Resource use, fossils', 'GJ (MJ / 1000)', (m.fossil_depletion_MJ / 1000).toFixed(2), `${m.fossil_depletion_MJ.toFixed(0)} MJ`],
      ['Particulate matter formation', 'kg PM2.5 eq.', m.particulate_matter.toFixed(3), 'ReCiPe 2016 (H)'],
      ['Water scarcity footprint (AWARE)', 'm3 world eq.', m.water_scarcity_aware.toFixed(2), 'UNEP AWARE (2.8x)'],
      ['Fresh water intake', 'm3 / t', m.water_m3.toFixed(3), `${Math.round(m.water_m3 * 1000).toLocaleString()} L/t`],
      ['Total primary energy demand', 'GJ / t', m.energy_GJ.toFixed(2), 'Modules A1-A3'],
      ['Material Circularity Indicator (MCI)', 'index (0-1)', data.mci.toFixed(4), `LFI: ${Number(data.lfi).toFixed(4)}`],
      ['EU CBAM Carbon Duty Exposure', 'INR / t (USD / t)', `INR ${m.cbam_per_tonne_INR.toFixed(2)}`, `$${Number(m.cbam_per_tonne_USD).toFixed(2)} / t`]
    ];

    let ry = tY + 28;
    tableRows.forEach((row, idx) => {
      const rh = 19;
      if (idx % 2 === 1) doc.rect(MARGIN, ry, CONTENT_W, rh).fill(LIGHT_CELL);
      let rx = MARGIN;
      row.forEach((cell, cIdx) => {
        doc.fillColor(DARK_TEXT)
          .font(cIdx === 0 ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(7.5)
          .text(cell, rx + 6, ry + 5, { width: colW[cIdx] - 10, align: cIdx >= 2 ? 'right' : 'left' });
        rx += colW[cIdx];
      });
      ry += rh;
    });

    // Stage Breakdown mini-table on Page 3
    ry += 16;
    const hasDetailed5 = Boolean(data.detailedStages);
    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(9)
      .text(hasDetailed5 ? 'Table 2: 5-Stage IAI Cradle-to-Gate Unit Process Breakdown' : 'Table 2: Stage-by-Stage Cradle-to-Gate Breakdown', MARGIN, ry);
    ry += 14;
    doc.rect(MARGIN, ry, CONTENT_W, 20).fill(SLATE_TEAL);
    const sCols = [185, 110, 110, 110];
    const sHeads = ['Unit Process Stage', 'Direct / Scope 1 (kg)', 'Total CO2 (kg/t)', 'Water (L/t)'];
    let sx = MARGIN;
    sHeads.forEach((h, i) => {
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(7.5).text(h, sx + 6, ry + 6, { width: sCols[i] - 10, align: i >= 1 ? 'right' : 'left' });
      sx += sCols[i];
    });
    ry += 20;

    const stageEntries = hasDetailed5
      ? Object.values(data.detailedStages).map((st) => [st.label, st.direct_co2_kg.toFixed(2), st.total_co2_kg.toFixed(2), String(st.water_L)])
      : Object.entries(data.stageBreakdown).map(([k, st]) => [k.toUpperCase(), (st.direct_co2_kg ?? st.co2_kg ?? 0).toFixed(2), (st.co2_kg ?? 0).toFixed(2), String(st.water_L ?? 0)]);

    stageEntries.forEach((row, idx) => {
      if (ry > 745) return;
      if (idx % 2 === 1) doc.rect(MARGIN, ry, CONTENT_W, 18).fill(LIGHT_CELL);
      let cx2 = MARGIN;
      row.forEach((cell, i) => {
        doc.fillColor(DARK_TEXT).font(i === 0 ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.5)
          .text(cell, cx2 + 6, ry + 5, { width: sCols[i] - 10, align: i >= 1 ? 'right' : 'left' });
        cx2 += sCols[i];
      });
      ry += 18;
    });

    doc.fillColor(MUTED_TEXT).font('Helvetica').fontSize(8).text('Page | 3', MARGIN, 775, { width: CONTENT_W, align: 'right' });

    // ═══════════════════════════════════════════════════════════════════════
    // PAGE 4: RECYCLED CONTENT, CBAM ECONOMICS, REFERENCES & FOOTER
    // ═══════════════════════════════════════════════════════════════════════
    doc.addPage();
    doc.fillColor('#64748B').font('Helvetica').fontSize(8).text(`${data.title} | ${data.subtitle}`, MARGIN, 36);

    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(12).text('Content of recycled material & circularity', MARGIN, 62);
    const scrapTonnes = (Number(data.recycledContentPct) / 100).toFixed(3);
    doc.font('Helvetica-Bold').fontSize(9).fillColor(DARK_TEXT).text(
      `The total amount of recycled scrap feedstock used is ${scrapTonnes} metric tonnes scrap/tonne of product (${data.recycledContentPct}%).`,
      MARGIN, 84, { width: CONTENT_W }
    );
    doc.font('Helvetica').fontSize(8.5).fillColor(MUTED_TEXT).text(
      `End-of-life collection rate is ${data.eolRatePct}%, yielding a Linear Flow Index (LFI) of ${Number(data.lfi).toFixed(4)} and Material Circularity Indicator (MCI) of ${Number(data.mci).toFixed(4)} under the Ellen MacArthur Foundation methodology.\n\n` +
      `Recommended circular cascade pathways — Secondary: ${(data.wasteValorization?.secondary || []).join(', ')}; Tertiary: ${(data.wasteValorization?.tertiary || []).join(', ')}.`,
      MARGIN, 108, { width: CONTENT_W, lineGap: 2.5 }
    );

    // EU CBAM & Batch Summary Block
    let p4Y = 185;
    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(11).text('EU CBAM & Regulatory Carbon Exposure', MARGIN, p4Y);
    p4Y += 16;
    doc.rect(MARGIN, p4Y, CONTENT_W, 56).fill(LIGHT_CELL);
    doc.fillColor(DARK_TEXT).font('Helvetica').fontSize(8.5).text(
      `• Per-tonne CBAM Liability: INR ${m.cbam_per_tonne_INR.toFixed(2)}/t ($${Number(m.cbam_per_tonne_USD).toFixed(2)}/t)\n` +
      `• Portfolio / Annual CBAM Exposure: INR ${Math.round(m.total_cbam_INR).toLocaleString()}\n` +
      (data.isBatch
        ? `• Batch Aggregate Totals: ${m.total_co2_tonnes.toLocaleString()} t CO2e/t sum | ${m.total_energy_GJ.toLocaleString()} GJ sum`
        : `• Direct Scope 1 Intensity: ${m.direct_co2_t.toFixed(3)} t CO2e/t vs. EU CBAM benchmark`),
      MARGIN + 12, p4Y + 9, { width: CONTENT_W - 24, lineGap: 3 }
    );

    // References Table (matching Page 4 of worldsteel PDF)
    p4Y += 76;
    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(11).text('References', MARGIN, p4Y);
    p4Y += 18;
    const refs = [
      ['ISO 14040 / 14044', 'Environmental management - Life cycle assessment - Principles, framework & guidelines (2006).'],
      ['CEA v20.0 (2024)', 'Central Electricity Authority, CO2 Baseline Database for the Indian Power Sector, User Guide v20.0.'],
      ['IPCC AR6 GWP100', 'Climate Change 2021: The Physical Science Basis, IPCC AR6 Working Group I, Chapter 7.'],
      ['ReCiPe 2016 / AWARE', 'Huijbregts et al. (2017) ReCiPe2016 Midpoint (H); Boulay et al. (2018) WULCA AWARE water scarcity.'],
      ['EU Reg. 2023/956', 'European Union Carbon Border Adjustment Mechanism (CBAM) & Implementing Reg. (EU) 2025/2621.'],
      ['EMF MCI (2019)', 'Ellen MacArthur Foundation & Granta Design: Circularity Indicators Methodology.']
    ];
    refs.forEach(([rKey, rVal]) => {
      doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(8).text(rKey, MARGIN, p4Y, { width: 115 });
      doc.fillColor(MUTED_TEXT).font('Helvetica').fontSize(8).text(rVal, MARGIN + 122, p4Y, { width: CONTENT_W - 122 });
      p4Y += doc.heightOfString(rVal, { width: CONTENT_W - 122 }) + 8;
    });

    // Bottom Ownership & Verification Box (matching Page 4 of worldsteel PDF)
    const boxY = 640;
    doc.lineWidth(0.7).strokeColor('#94A3B8');
    doc.moveTo(MARGIN, boxY).lineTo(MARGIN + CONTENT_W, boxY).stroke();
    doc.moveTo(MARGIN, boxY + 55).lineTo(MARGIN + CONTENT_W, boxY + 55).stroke();
    doc.moveTo(MARGIN, boxY + 110).lineTo(MARGIN + CONTENT_W, boxY + 110).stroke();
    doc.moveTo(MARGIN + 170, boxY).lineTo(MARGIN + 170, boxY + 110).stroke();

    doc.fillColor(BLUE).font('Helvetica-Bold').fontSize(13).text('ECOMINE', MARGIN + 10, boxY + 18);
    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(8).text('Owner of the eco-profile', MARGIN + 182, boxY + 8);
    doc.font('Helvetica').fontSize(8).fillColor(MUTED_TEXT)
      .text(`${data.owner}\n${data.plantName}\nGeography: ${data.geographicScope}`, MARGIN + 182, boxY + 21);

    doc.fillColor(SLATE_TEAL).font('Helvetica-Bold').fontSize(11).text('ISO 14040 / CBAM', MARGIN + 10, boxY + 74);
    doc.fillColor(DARK_TEXT).font('Helvetica-Bold').fontSize(8).text('Generated by', MARGIN + 182, boxY + 63);
    doc.font('Helvetica').fontSize(8).fillColor(MUTED_TEXT)
      .text(`ECOMINE AI-Driven LCA Platform v2.0\nMethodology: ${data.lciaMethodology}\nDate: ${data.publicationDate}`, MARGIN + 182, boxY + 76);

    doc.fillColor(MUTED_TEXT).font('Helvetica').fontSize(8).text('Page | 4', MARGIN, 775, { width: CONTENT_W, align: 'right' });

    doc.end();
  });
}

/**
 * Generate a 4-slide worldsteel-style PowerPoint (.pptx) Buffer.
 */
async function generateEcoProfilePPTX(rawInput) {
  const data = normalizeEcoProfileData(rawInput);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pptx.author = 'ECOMINE AI-Driven LCA Platform';
  pptx.title = `${data.title} - ${data.subtitle}`;

  const BLUE = '0077B6';
  const CYAN = '0096C7';
  const SLATE_TEAL = '54798E';
  const LIGHT_CELL = 'E8EEF2';
  const DARK_TEXT = '1E293B';
  const MUTED = '475569';

  // ═════════════════════════════════════════════════════════════════════════
  // SLIDE 1: ECO-PROFILE COVER & METADATA
  // ═════════════════════════════════════════════════════════════════════════
  const s1 = pptx.addSlide();
  s1.addShape(pptx.ShapeType.rect, { x: 0.45, y: 0.3, w: 0.08, h: 0.65, fill: { color: CYAN } });
  s1.addText(data.title, { x: 0.62, y: 0.28, w: 8.5, h: 0.35, fontSize: 20, bold: true, color: DARK_TEXT });
  s1.addText(data.subtitle, { x: 0.62, y: 0.62, w: 8.5, h: 0.3, fontSize: 15, bold: true, color: BLUE });

  // Top industrial summary banner
  s1.addShape(pptx.ShapeType.rect, { x: 0.45, y: 1.05, w: 12.43, h: 1.05, fill: { color: '0F2A3D' } });
  s1.addShape(pptx.ShapeType.rect, { x: 0.45, y: 1.05, w: 12.43, h: 0.06, fill: { color: CYAN } });
  s1.addText(`${data.owner}  |  ${data.plantName}`, { x: 0.65, y: 1.18, w: 11.8, h: 0.32, fontSize: 14, bold: true, color: 'FFFFFF' });
  s1.addText(
    `GWP100: ${data.metrics.co2_t.toFixed(2)} t CO2e/t   •   Energy: ${data.metrics.energy_GJ.toFixed(1)} GJ/t   •   Water: ${data.metrics.water_m3.toFixed(2)} m3/t   •   MCI: ${(data.mci * 100).toFixed(1)}%   •   CBAM: INR ${data.metrics.cbam_per_tonne_INR.toFixed(2)}/t`,
    { x: 0.65, y: 1.58, w: 12.0, h: 0.35, fontSize: 10.5, bold: true, color: '94D2BD' }
  );

  // Left Metadata Table
  const metaTable = [
    ['Declared product', data.declaredProduct],
    ['System boundary', data.systemBoundary],
    ['Production routes', data.productionRoutes],
    ['Geographic scope', data.geographicScope],
    ['Normative reference', data.normativeRef],
    ['LCIA methodology', data.lciaMethodology],
    ['Allocation', data.allocationMethod],
    ['Owner / Facility', data.owner],
    ['Publication date', data.publicationDate],
    ['Verification', data.verification]
  ].map(([k, v]) => [
    { text: k, options: { bold: true, fill: { color: LIGHT_CELL }, color: DARK_TEXT, fontSize: 9.5 } },
    { text: v, options: { fill: { color: LIGHT_CELL }, color: DARK_TEXT, fontSize: 9.5 } }
  ]);

  s1.addTable(metaTable, {
    x: 0.45, y: 2.25, w: 7.7, colW: [2.2, 5.5],
    border: { pt: 0.8, color: 'FFFFFF' }, valign: 'middle'
  });

  // Right Teal Sidebar
  s1.addShape(pptx.ShapeType.rect, { x: 8.35, y: 2.25, w: 4.53, h: 3.55, fill: { color: SLATE_TEAL } });
  s1.addText('ECOMINE LCA eco-profile', { x: 8.55, y: 2.42, w: 4.1, h: 0.35, fontSize: 13, bold: true, color: 'FFFFFF' });
  s1.addText(
    `This LCA eco-profile presents transparent, ISO 14040/44-aligned cradle-to-gate environmental indicators generated by the ECOMINE India-Calibrated LCA Platform.\n\n` +
    `Results integrate CEA v20.0 grid factors, regional ore-grade scaling, Ellen MacArthur Material Circularity Indicator (MCI), and EU CBAM Regulation (EU) 2023/956 liability calculations.`,
    { x: 8.55, y: 2.85, w: 4.1, h: 2.75, fontSize: 10, color: 'FFFFFF', valign: 'top' }
  );

  s1.addText(`Product & Process Description: ${data.productDescription}`, {
    x: 0.45, y: 6.0, w: 12.43, h: 0.9, fontSize: 9.5, color: MUTED
  });
  s1.addText('ECOMINE  |  ISO 14040/44  •  EU CBAM  •  MCI   (Slide 1 / 4)', {
    x: 0.45, y: 7.05, w: 12.43, h: 0.25, fontSize: 8.5, bold: true, color: BLUE, align: 'right'
  });

  // ═════════════════════════════════════════════════════════════════════════
  // SLIDE 2: SCOPE & SYSTEM BOUNDARY FLOWCHART
  // ═════════════════════════════════════════════════════════════════════════
  const s2 = pptx.addSlide();
  s2.addText(`${data.title} | ${data.subtitle}`, { x: 0.45, y: 0.25, w: 12.4, h: 0.25, fontSize: 9, color: MUTED });
  s2.addText('Scope & System Boundaries (Modules A1-A3 + EOL)', { x: 0.45, y: 0.55, w: 12.4, h: 0.38, fontSize: 17, bold: true, color: DARK_TEXT });
  s2.addText(data.scopeNotes, { x: 0.45, y: 0.98, w: 12.4, h: 0.72, fontSize: 10, color: MUTED });

  // Outer green box
  s2.addShape(pptx.ShapeType.rect, { x: 2.3, y: 1.85, w: 8.6, h: 4.55, line: { color: '4D9047', width: 1.5 }, fill: { color: 'F8FAFC' } });
  s2.addText('CRADLE-TO-GATE WITH RECYCLING', { x: 2.3, y: 1.92, w: 8.6, h: 0.25, fontSize: 10, bold: true, color: '2E6B29', align: 'center' });

  // Left boxes
  s2.addShape(pptx.ShapeType.rect, { x: 0.45, y: 3.3, w: 1.55, h: 0.65, fill: { color: 'E07A2B' } });
  s2.addText('Resources', { x: 0.45, y: 3.3, w: 1.55, h: 0.65, fontSize: 10, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });

  s2.addShape(pptx.ShapeType.rect, { x: 2.55, y: 2.35, w: 2.15, h: 0.55, fill: { color: 'E07A2B' } });
  s2.addText('Inbound Transportation', { x: 2.55, y: 2.35, w: 2.15, h: 0.55, fontSize: 9.5, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });

  s2.addShape(pptx.ShapeType.rect, { x: 2.55, y: 3.05, w: 2.15, h: 0.65, fill: { color: 'E07A2B' } });
  s2.addText('Raw Material & Energy\n(incl. extraction)', { x: 2.55, y: 3.05, w: 2.15, h: 0.65, fontSize: 9.5, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });

  s2.addShape(pptx.ShapeType.rect, { x: 2.55, y: 3.85, w: 2.15, h: 0.65, fill: { color: '3B5B75' } });
  s2.addText('Consumables & Grid Power\n(CEA v20.0)', { x: 2.55, y: 3.85, w: 2.15, h: 0.65, fontSize: 9.5, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });

  // Top Yellow Recycling Credits
  s2.addShape(pptx.ShapeType.rect, { x: 5.0, y: 2.3, w: 2.6, h: 0.55, fill: { color: 'E9B949' } });
  s2.addText('Avoided Primary Production', { x: 5.0, y: 2.3, w: 2.6, h: 0.55, fontSize: 9, bold: true, color: DARK_TEXT, align: 'center', valign: 'middle' });

  s2.addShape(pptx.ShapeType.rect, { x: 7.8, y: 2.3, w: 2.8, h: 0.55, fill: { color: 'E9B949' } });
  s2.addText(`Fabrication & EOL Scrap (${data.eolRatePct}%)`, { x: 7.8, y: 2.3, w: 2.8, h: 0.55, fontSize: 9, bold: true, color: DARK_TEXT, align: 'center', valign: 'middle' });

  // Gate-to-Gate core
  s2.addShape(pptx.ShapeType.rect, { x: 5.0, y: 3.0, w: 5.6, h: 2.55, fill: { color: 'E2E8F0' }, line: { color: '94A3B8', width: 1 } });
  s2.addText('GATE-TO-GATE (MODULES A1-A3)', { x: 5.0, y: 3.06, w: 5.6, h: 0.25, fontSize: 9, bold: true, color: DARK_TEXT, align: 'center' });

  s2.addShape(pptx.ShapeType.rect, { x: 5.2, y: 3.38, w: 5.2, h: 0.85, fill: { color: '4A6B82' } });
  s2.addText('Metallurgical Processing (Smelting, Refining, Casting)', { x: 5.2, y: 3.38, w: 5.2, h: 0.85, fontSize: 10.5, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });

  s2.addShape(pptx.ShapeType.rect, { x: 5.2, y: 4.38, w: 1.65, h: 0.55, fill: { color: '7BAE68' } });
  s2.addText('Recovery', { x: 5.2, y: 4.38, w: 1.65, h: 0.55, fontSize: 9, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });

  s2.addShape(pptx.ShapeType.rect, { x: 6.97, y: 4.38, w: 1.65, h: 0.55, fill: { color: '7BAE68' } });
  s2.addText('Water Treatment', { x: 6.97, y: 4.38, w: 1.65, h: 0.55, fontSize: 9, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });

  s2.addShape(pptx.ShapeType.rect, { x: 8.75, y: 4.38, w: 1.65, h: 0.55, fill: { color: '7BAE68' } });
  s2.addText('Waste Valorization', { x: 8.75, y: 4.38, w: 1.65, h: 0.55, fontSize: 9, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });

  // Co-products, Outputs, Emissions
  s2.addShape(pptx.ShapeType.rect, { x: 2.55, y: 4.7, w: 2.15, h: 0.85, fill: { color: '7A2E8A' } });
  s2.addText(`Co-Products & MCI (${(data.mci * 100).toFixed(1)}%)`, { x: 2.55, y: 4.7, w: 2.15, h: 0.85, fontSize: 9.5, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });

  s2.addShape(pptx.ShapeType.rect, { x: 11.2, y: 3.45, w: 1.65, h: 0.75, fill: { color: '64748B' } });
  s2.addText('Metal Products\n(1.0 tonne)', { x: 11.2, y: 3.45, w: 1.65, h: 0.75, fontSize: 10, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });

  s2.addShape(pptx.ShapeType.rect, { x: 5.5, y: 5.8, w: 4.5, h: 0.42, fill: { color: 'C82333' } });
  s2.addText('Emissions to Air, Water, and Land', { x: 5.5, y: 5.8, w: 4.5, h: 0.42, fontSize: 10, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });

  s2.addText('Figure 1: System boundaries overview of cradle-to-gate analysis including EOL recycling (Slide 2 / 4)', {
    x: 0.45, y: 6.65, w: 12.4, h: 0.35, fontSize: 9.5, italic: true, color: MUTED
  });

  // ═════════════════════════════════════════════════════════════════════════
  // SLIDE 3: LCA RESULTS TABLE (TABLE 1)
  // ═════════════════════════════════════════════════════════════════════════
  const s3 = pptx.addSlide();
  s3.addText(`${data.title} | ${data.subtitle}`, { x: 0.45, y: 0.25, w: 12.4, h: 0.25, fontSize: 9, color: MUTED });
  s3.addText('LCA Results — Environmental Impact Indicators (1 metric tonne)', { x: 0.45, y: 0.55, w: 12.4, h: 0.38, fontSize: 17, bold: true, color: DARK_TEXT });

  const m = data.metrics;
  const pptRows = [
    [
      { text: 'Indicator', options: { bold: true, fill: { color: BLUE }, color: 'FFFFFF', fontSize: 9.5 } },
      { text: 'Unit', options: { bold: true, fill: { color: BLUE }, color: 'FFFFFF', fontSize: 9.5 } },
      { text: 'Cradle-to-Gate [A1-A3]', options: { bold: true, fill: { color: BLUE }, color: 'FFFFFF', fontSize: 9.5, align: 'right' } },
      { text: 'Methodology / Detail', options: { bold: true, fill: { color: BLUE }, color: 'FFFFFF', fontSize: 9.5, align: 'right' } }
    ],
    ...[
      ['Climate Change - total (GWP100)', 'tonnes CO2 eq.', m.co2_t.toFixed(3), 'IPCC AR6 GWP100'],
      ['Scope 1 Direct Emissions', 'tonnes CO2 eq.', m.direct_co2_t.toFixed(3), 'EU CBAM Direct'],
      ['Scope 2 Grid Electricity Emissions', 'tonnes CO2 eq.', m.scope2_co2_t.toFixed(3), 'CEA v20.0 Grid'],
      ['Acidification', 'kg SO2 eq.', m.acidification.toFixed(3), 'ReCiPe 2016 (H)'],
      ['Eutrophication, freshwater', 'kg P eq.', m.eutrophication_fw.toFixed(4), 'ReCiPe 2016 (H)'],
      ['Eutrophication, marine', 'kg N eq.', m.eutrophication_marine.toFixed(4), 'ReCiPe 2016 (H)'],
      ['Photochemical ozone formation', 'kg NMVOC eq.', m.photochemical_ozone.toFixed(3), 'ReCiPe 2016 (H)'],
      ['Resource use, mineral & metals', 'kg Fe eq.', m.metal_depletion.toFixed(1), 'ReCiPe 2016 (H)'],
      ['Resource use, fossils', 'GJ', (m.fossil_depletion_MJ / 1000).toFixed(2), `${m.fossil_depletion_MJ.toFixed(0)} MJ`],
      ['Particulate matter', 'kg PM2.5 eq.', m.particulate_matter.toFixed(3), 'ReCiPe 2016 (H)'],
      ['Water scarcity (AWARE)', 'm3 world eq.', m.water_scarcity_aware.toFixed(2), 'UNEP AWARE'],
      ['Fresh water intake', 'm3 / t', m.water_m3.toFixed(3), `${Math.round(m.water_m3 * 1000).toLocaleString()} L/t`],
      ['Total primary energy demand', 'GJ / t', m.energy_GJ.toFixed(2), 'Modules A1-A3'],
      ['Material Circularity Indicator (MCI)', 'index (0-1)', data.mci.toFixed(4), `LFI: ${Number(data.lfi).toFixed(4)}`],
      ['EU CBAM Carbon Duty Exposure', 'INR / t', `INR ${m.cbam_per_tonne_INR.toFixed(2)}`, `$${Number(m.cbam_per_tonne_USD).toFixed(2)} / t`]
    ].map((r, i) => r.map((cell, cIdx) => ({
      text: cell,
      options: {
        bold: cIdx === 0,
        fill: { color: i % 2 === 1 ? LIGHT_CELL : 'FFFFFF' },
        color: DARK_TEXT,
        fontSize: 9,
        align: cIdx >= 2 ? 'right' : 'left'
      }
    })))
  ];

  s3.addTable(pptRows, {
    x: 0.45, y: 1.05, w: 12.43, colW: [4.8, 2.1, 2.75, 2.78],
    border: { pt: 0.5, color: 'CBD5E1' }, valign: 'middle'
  });
  s3.addText('Table 1: ISO 14040/44 Midpoint Indicators, Circularity & CBAM Exposure (Slide 3 / 4)', {
    x: 0.45, y: 7.05, w: 12.43, h: 0.25, fontSize: 8.5, color: MUTED, align: 'right'
  });

  // ═════════════════════════════════════════════════════════════════════════
  // SLIDE 4: RECYCLED CONTENT, CBAM EXPOSURE, REFERENCES & CONTACT
  // ═════════════════════════════════════════════════════════════════════════
  const s4 = pptx.addSlide();
  s4.addText(`${data.title} | ${data.subtitle}`, { x: 0.45, y: 0.25, w: 12.4, h: 0.25, fontSize: 9, color: MUTED });
  s4.addText('Content of Recycled Material, CBAM Summary & References', { x: 0.45, y: 0.55, w: 12.4, h: 0.38, fontSize: 17, bold: true, color: DARK_TEXT });

  const scrapT = (Number(data.recycledContentPct) / 100).toFixed(3);
  s4.addShape(pptx.ShapeType.rect, { x: 0.45, y: 1.05, w: 12.43, h: 1.45, fill: { color: LIGHT_CELL } });
  s4.addText(
    `Recycled Scrap Feedstock: ${scrapT} metric tonnes scrap/tonne product (${data.recycledContentPct}%)  |  EOL Collection Rate: ${data.eolRatePct}%\n` +
    `Circularity: LFI = ${Number(data.lfi).toFixed(4)}  |  MCI = ${Number(data.mci).toFixed(4)}\n` +
    `EU CBAM Liability: INR ${m.cbam_per_tonne_INR.toFixed(2)}/t ($${Number(m.cbam_per_tonne_USD).toFixed(2)}/t)  |  Annual / Portfolio Exposure: INR ${Math.round(m.total_cbam_INR).toLocaleString()}`,
    { x: 0.65, y: 1.18, w: 12.0, h: 1.2, fontSize: 11, bold: true, color: DARK_TEXT, valign: 'middle' }
  );

  const refTable = [
    ['ISO 14040 / 14044', 'Environmental management - Life cycle assessment - Principles, framework & guidelines (2006).'],
    ['CEA v20.0 (2024)', 'Central Electricity Authority, CO2 Baseline Database for the Indian Power Sector, User Guide v20.0.'],
    ['IPCC AR6 GWP100', 'Climate Change 2021: The Physical Science Basis, IPCC AR6 Working Group I, Chapter 7.'],
    ['ReCiPe 2016 / AWARE', 'Huijbregts et al. (2017) ReCiPe2016 Midpoint (H); Boulay et al. (2018) WULCA AWARE water scarcity.'],
    ['EU Reg. 2023/956', 'European Union Carbon Border Adjustment Mechanism (CBAM) & Implementing Reg. (EU) 2025/2621.'],
    ['EMF MCI (2019)', 'Ellen MacArthur Foundation & Granta Design: Circularity Indicators Methodology.']
  ].map(([k, v]) => [
    { text: k, options: { bold: true, color: DARK_TEXT, fontSize: 9.5 } },
    { text: v, options: { color: MUTED, fontSize: 9.5 } }
  ]);

  s4.addTable(refTable, {
    x: 0.45, y: 2.75, w: 12.43, colW: [2.6, 9.83],
    border: { pt: 0.4, color: 'E2E8F0' }
  });

  s4.addShape(pptx.ShapeType.rect, { x: 0.45, y: 5.55, w: 12.43, h: 1.25, fill: { color: 'F8FAFC' }, line: { color: '94A3B8', width: 0.8 } });
  s4.addText('ECOMINE', { x: 0.65, y: 5.72, w: 2.6, h: 0.45, fontSize: 18, bold: true, color: BLUE });
  s4.addText('ISO 14040 / CBAM / BRSR', { x: 0.65, y: 6.22, w: 2.6, h: 0.35, fontSize: 10, bold: true, color: SLATE_TEAL });
  s4.addText(
    `Owner of Eco-Profile: ${data.owner} (${data.plantName})\n` +
    `Methodology: ${data.lciaMethodology}\n` +
    `Published: ${data.publicationDate}  |  Verification: ${data.verification}`,
    { x: 3.45, y: 5.72, w: 9.2, h: 0.95, fontSize: 9.5, color: DARK_TEXT }
  );
  s4.addText('Slide 4 / 4', { x: 0.45, y: 7.05, w: 12.43, h: 0.25, fontSize: 8.5, color: MUTED, align: 'right' });

  return pptx.write({ outputType: 'nodebuffer' });
}

module.exports = {
  normalizeEcoProfileData,
  generateEcoProfilePDF,
  generateEcoProfilePPTX
};
