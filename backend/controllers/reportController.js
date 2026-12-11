const Report = require('../models/Report');
const Assessment = require('../models/Assessment');
const { generateEcoProfilePDF, generateEcoProfilePPTX } = require('../utils/ecoProfileGenerator');

// Generate Report
exports.generateReport = async (req, res) => {
  try {
    const { assessmentId, reportType } = req.body;

    // Check if assessment exists and belongs to user
    const assessment = await Assessment.findById(assessmentId);
    if (!assessment || assessment.userId.toString() !== req.userId) {
      return res.status(404).json({ error: 'Assessment not found' });
    }

    const report = new Report({
      userId: req.userId,
      assessmentId,
      reportType,
      title: `${reportType.toUpperCase()} Report - ${assessment.metalType}`,
      status: 'pending'
    });

    await report.save();

    // Simulate report generation
    setTimeout(async () => {
      report.status = 'completed';
      report.generatedAt = Date.now();
      report.fileName = `ecomine-${reportType}-${Date.now()}.pdf`;
      report.downloadUrl = `/api/reports/${report._id}/download`;
      await report.save();
    }, 2000);

    res.status(201).json(report);
  } catch (error) {
    // Return mock report if database unavailable
    res.status(201).json({
      _id: 'mock-' + Date.now(),
      title: `${req.body.reportType?.toUpperCase() || 'COMPREHENSIVE'} Report`,
      reportType: req.body.reportType,
      status: 'completed',
      generatedAt: new Date(),
      downloadUrl: '/reports/mock-report',
      message: 'Mock report (database unavailable)'
    });
  }
};

// Get User Reports
exports.getReports = async (req, res) => {
  try {
    const reports = await Report.find({ userId: req.userId })
      .populate('assessmentId')
      .sort({ createdAt: -1 });
    res.json(reports);
  } catch (error) {
    // Return mock reports if database unavailable
    res.json([
      {
        _id: 'mock-report-1',
        title: 'COMPREHENSIVE Report - Aluminum',
        reportType: 'comprehensive',
        status: 'completed',
        generatedAt: new Date(),
        summary: 'Aluminum production shows 15.2 GJ/t energy intensity with 94% confidence level',
        downloadUrl: '/reports/mock-report-1'
      }
    ]);
  }
};

// Get Single Report
exports.getReport = async (req, res) => {
  try {
    const report = await Report.findById(req.params.id);
    if (!report || report.userId.toString() !== req.userId) {
      return res.status(404).json({ error: 'Report not found' });
    }
    res.json(report);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Delete Report
exports.deleteReport = async (req, res) => {
  try {
    if (req.params.id.startsWith('mock-')) {
      return res.json({ message: 'Mock report deleted' });
    }

    const report = await Report.findById(req.params.id);
    if (!report || report.userId.toString() !== req.userId) {
      return res.status(404).json({ error: 'Report not found' });
    }

    await Report.deleteOne({ _id: req.params.id });
    res.json({ message: 'Report deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Shared resolver for PDF and PPTX report downloads
async function resolveReportForDownload(req) {
  if (req.params.id.startsWith('mock-')) {
    let assessment = null;
    try {
      assessment = await Assessment.findOne({ userId: req.userId }).sort({ createdAt: -1 });
    } catch (e) {}

    if (!assessment) {
      assessment = {
        companyName: 'Industrial Metallurgical Facility',
        plantName: 'Integrated Smelting Complex',
        metalType: 'aluminum',
        productionRoute: 'primary',
        oreGrade: 30,
        location: 'india_national',
        results: {
          inventory: {
            totals: { energy_GJ: 78.78, co2_kg: 14642.78, direct_co2_kg: 3701.81, scope2_co2_kg: 10940.97, water_L: 11919, waste_kg: 7082 }
          },
          circularity: { MCI: 0.4375, LFI: 0.625 },
          financials: { per_tonne_USD: { cbam_cost: 202.37 }, per_tonne_INR: { cbam_cost: 16736.75 } }
        }
      };
    }
    return {
      report: {
        _id: req.params.id,
        userId: req.userId,
        reportType: 'iso',
        title: 'ECOMINE LCA Eco-Profile',
        status: 'completed',
        generatedAt: new Date(),
        fileName: 'ecomine-eco-profile.pdf',
        assessmentId: assessment
      }
    };
  }

  const report = await Report.findById(req.params.id).populate('assessmentId');
  if (!report || report.userId.toString() !== req.userId) {
    return { errorStatus: 404, errorMessage: 'Report not found' };
  }
  if (report.status !== 'completed') {
    return { errorStatus: 400, errorMessage: 'Report is not ready for download' };
  }
  return { report };
}

// Download 4-page Eco-Profile PDF
exports.downloadReport = async (req, res) => {
  try {
    const resolved = await resolveReportForDownload(req);
    if (resolved.errorStatus) {
      return res.status(resolved.errorStatus).json({ error: resolved.errorMessage });
    }
    const { report } = resolved;
    const pdfBuffer = await generateEcoProfilePDF(report);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${report.fileName || 'ecomine-eco-profile.pdf'}"`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Download PDF error:', error);
    res.status(500).json({ error: 'Failed to download report PDF' });
  }
};

// Download 4-slide Eco-Profile PowerPoint (.pptx)
exports.downloadReportPPTX = async (req, res) => {
  try {
    const resolved = await resolveReportForDownload(req);
    if (resolved.errorStatus) {
      return res.status(resolved.errorStatus).json({ error: resolved.errorMessage });
    }
    const { report } = resolved;
    const pptxBuffer = await generateEcoProfilePPTX(report);
    const baseName = (report.fileName || 'ecomine-eco-profile.pdf').replace(/\.pdf$/i, '');

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    res.setHeader('Content-Disposition', `attachment; filename="${baseName}.pptx"`);
    res.send(pptxBuffer);
  } catch (error) {
    console.error('Download PPTX error:', error);
    res.status(500).json({ error: 'Failed to download report PPTX' });
  }
};
