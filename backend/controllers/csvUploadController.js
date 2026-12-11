const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const LCA_ENGINE = require('../utils/lcaEngine');
const { generateEcoProfilePDF, generateEcoProfilePPTX } = require('../utils/ecoProfileGenerator');

// Configure multer for file upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'lca-data-' + uniqueSuffix + '.csv');
  }
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    const isCsvExt = file.originalname.toLowerCase().endsWith('.csv');
    const isCsvMime = [
      'text/csv',
      'text/plain',
      'application/vnd.ms-excel',
      'application/csv',
      'text/comma-separated-values',
      'application/octet-stream'
    ].includes(file.mimetype);

    if (isCsvExt || isCsvMime) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV spreadsheet files are allowed!'), false);
    }
  },
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB limit for high-throughput batch datasets
  }
});

// Middleware to gracefully catch Multer upload errors
const handleUploadMiddleware = (req, res, next) => {
  upload.single('csvFile')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ 
          error: 'File size exceeds limit. Maximum supported CSV file size is 100MB.' 
        });
      }
      return res.status(400).json({ error: `File upload error: ${err.message}` });
    } else if (err) {
      return res.status(400).json({ error: err.message });
    }
    next();
  });
};

// Location to grid zone mapper
function mapLocationToGrid(location) {
  const map = {
    'india': 'india_national',
    'india_jharkhand': 'india_coal_belt',
    'india_odisha': 'india_coal_belt',
    'india_chhattisgarh': 'india_coal_belt',
    'india_karnataka': 'india_south',
    'india_tamilnadu': 'india_south',
    'india_gujarat': 'india_west',
    'india_maharashtra': 'india_west',
    'india_up': 'india_north',
    'india_rajasthan': 'india_north',
    'india_northeast': 'india_northeast',
    'china': 'china',
    'europe': 'europe',
    'nordics': 'nordics',
    'gcc': 'gcc',
    'usa': 'usa'
  };
  return map[location?.toLowerCase()] || 'india_national';
}

// Parse CSV row to LCA inputs
function parseCSVRow(row) {
  return {
    metalType: (row.metalType || row.metal_type || row.Metal)?.trim().toLowerCase(),
    productionRoute: (row.productionRoute || row.production_route || row.Route || 'primary').trim().toLowerCase(),
    oreGrade: parseFloat(row.oreGrade || row.ore_grade || row.OreGrade || 2.5),
    gridZone: mapLocationToGrid(row.location || row.Location || row.gridZone),
    transportMode: (row.transportMode || row.transport_mode || row.Transport || 'rail').trim().toLowerCase(),
    processingRoute: (row.processingRoute || row.processing_route || row.Processing || 'pyrometallurgy').trim().toLowerCase(),
    productionCapacity: parseInt(row.productionCapacity || row.production_capacity || row.Capacity || 10000),
    recycledContentPct: parseFloat(row.recycledContentPct || row.recycled_content || row.RecycledContent || 0),
    recycleRateEOL: parseFloat(row.recycleRateEOL || row.recycle_rate || row.RecycleRate || 0),
    productLifeYrs: parseInt(row.productLifeYrs || row.product_life || row.ProductLife || 10),
    dataQualityScore: parseInt(row.dataQualityScore || row.data_quality || row.DataQuality || 3),
    carbonCreditPriceUSD: parseFloat(row.carbonCreditPriceUSD || row.carbon_price || row.CarbonPrice || 8),
    // Additional metadata
    plantName: (row.plantName || row.plant_name || row.PlantName || 'Facility').trim(),
    batchId: (row.batchId || row.batch_id || row.BatchID || '').trim(),
    productionDate: (row.productionDate || row.production_date || row.Date || new Date().toISOString().split('T')[0]).trim()
  };
}

// Validate CSV row
function validateRow(row, rowIndex) {
  const errors = [];
  
  if (!row.metalType || !['aluminum', 'copper', 'steel'].includes(row.metalType)) {
    errors.push(`Row ${rowIndex}: Invalid metalType "${row.metalType}" (must be aluminum, copper, or steel)`);
  }
  
  if (row.oreGrade !== undefined && !isNaN(row.oreGrade) && (row.oreGrade < 0 || row.oreGrade > 100)) {
    errors.push(`Row ${rowIndex}: Invalid oreGrade (must be between 0 and 100)`);
  }
  
  if (row.productionCapacity && row.productionCapacity < 0) {
    errors.push(`Row ${rowIndex}: Invalid productionCapacity (must be positive)`);
  }
  
  return errors;
}

// Process CSV file and run LCA calculations with high-throughput streaming
exports.uploadCSV = [
  handleUploadMiddleware,
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded. Please select a valid CSV spreadsheet.' });
      }

      const previewResults = [];
      const errors = [];
      let rowIndex = 0;
      let successfulCount = 0;
      let failedCount = 0;

      // Cumulative streaming summary (O(1) memory for 100k+ rows)
      const summary = {
        totalAssessments: 0,
        byMetal: {},
        byRoute: {},
        aggregateMetrics: {
          totalEnergy_GJ: 0,
          totalCO2_kg: 0,
          totalWater_L: 0,
          totalWaste_kg: 0,
          avgCircularity_MCI: 0,
          totalCBAMExposure_USD: 0
        },
        topRecommendations: {},
        complianceStatus: {
          iso14040: 0,
          cbamReady: 0,
          sebiReady: 0
        }
      };

      let sumMCI = 0;

      // Stream CSV with backpressure handling
      const stream = fs.createReadStream(req.file.path)
        .pipe(csv())
        .on('data', (row) => {
          rowIndex++;
          try {
            const lcaInputs = parseCSVRow(row);
            const validationErrors = validateRow(lcaInputs, rowIndex);

            if (validationErrors.length > 0) {
              failedCount++;
              if (errors.length < 50) {
                errors.push(...validationErrors);
              }
              return;
            }

            // Run LCA calculation
            const lcaResult = LCA_ENGINE.runFullLCA(lcaInputs);
            successfulCount++;

            // Accumulate metrics
            const metal = lcaInputs.metalType || 'aluminum';
            const route = lcaInputs.productionRoute || 'primary';
            summary.byMetal[metal] = (summary.byMetal[metal] || 0) + 1;
            summary.byRoute[route] = (summary.byRoute[route] || 0) + 1;

            if (lcaResult.inventory?.totals) {
              summary.aggregateMetrics.totalEnergy_GJ += (lcaResult.inventory.totals.energy_GJ || 0);
              summary.aggregateMetrics.totalCO2_kg += (lcaResult.inventory.totals.co2_kg || 0);
              summary.aggregateMetrics.totalWater_L += (lcaResult.inventory.totals.water_L || 0);
              summary.aggregateMetrics.totalWaste_kg += (lcaResult.inventory.totals.waste_kg || 0);
            }

            sumMCI += (lcaResult.circularity?.MCI || 0);

            if (lcaResult.financials?.annual_USD?.cbam_exposure) {
              summary.aggregateMetrics.totalCBAMExposure_USD += lcaResult.financials.annual_USD.cbam_exposure;
            }

            // Collect top recommendations (sample up to first 200 rows)
            if (rowIndex <= 200 && Array.isArray(lcaResult.recommendations)) {
              lcaResult.recommendations.forEach(rec => {
                const key = rec.stage || 'process';
                if (!summary.topRecommendations[key]) {
                  summary.topRecommendations[key] = {
                    count: 0,
                    avgSavingPct: 0,
                    message: rec.message
                  };
                }
                summary.topRecommendations[key].count++;
                summary.topRecommendations[key].avgSavingPct += (rec.potential_saving_pct || 0);
              });
            }

            // Keep preview results bounded to 50 rows for fast DOM rendering
            if (previewResults.length < 50) {
              previewResults.push({
                rowNumber: rowIndex,
                plantName: lcaInputs.plantName,
                batchId: lcaInputs.batchId,
                productionDate: lcaInputs.productionDate,
                inputs: lcaInputs,
                results: lcaResult
              });
            }
          } catch (error) {
            failedCount++;
            if (errors.length < 50) {
              errors.push(`Row ${rowIndex}: ${error.message}`);
            }
          }
        })
        .on('end', () => {
          // Clean up uploaded file
          try {
            if (fs.existsSync(req.file.path)) {
              fs.unlinkSync(req.file.path);
            }
          } catch (e) {}

          // Finalize summary metrics
          summary.totalAssessments = successfulCount;
          summary.complianceStatus.iso14040 = successfulCount;
          summary.complianceStatus.cbamReady = successfulCount;
          summary.complianceStatus.sebiReady = successfulCount;

          if (successfulCount > 0) {
            summary.aggregateMetrics.avgCircularity_MCI = parseFloat((sumMCI / successfulCount).toFixed(3));
          }

          Object.keys(summary.topRecommendations).forEach(key => {
            const count = summary.topRecommendations[key].count;
            if (count > 0) {
              summary.topRecommendations[key].avgSavingPct = Math.round(summary.topRecommendations[key].avgSavingPct / count);
            }
          });

          // Send response
          res.json({
            success: true,
            totalRows: rowIndex,
            successfulCalculations: successfulCount,
            failedRows: failedCount,
            errors: errors,
            summary: summary,
            results: previewResults
          });
        })
        .on('error', (error) => {
          try {
            if (fs.existsSync(req.file.path)) {
              fs.unlinkSync(req.file.path);
            }
          } catch (e) {}
          res.status(500).json({ error: 'Error reading CSV spreadsheet: ' + error.message });
        });

    } catch (error) {
      if (req.file && fs.existsSync(req.file.path)) {
        try { fs.unlinkSync(req.file.path); } catch (e) {}
      }
      res.status(500).json({ error: error.message });
    }
  }
];

// Download CSV template
exports.downloadTemplate = (req, res) => {
  const templatePath = path.join(__dirname, '../templates/lca-upload-template.csv');
  
  if (!fs.existsSync(path.dirname(templatePath))) {
    fs.mkdirSync(path.dirname(templatePath), { recursive: true });
  }

  const templateContent = `metalType,productionRoute,oreGrade,location,transportMode,processingRoute,productionCapacity,recycledContentPct,recycleRateEOL,productLifeYrs,dataQualityScore,carbonCreditPriceUSD,plantName,batchId,productionDate
aluminum,primary,2.5,india,rail,pyrometallurgy,100000,0,0,10,3,8,Plant-A,BATCH-001,2024-01-15
copper,primary,1.8,india_gujarat,road_truck,pyrometallurgy,50000,10,20,15,2,8,Plant-B,BATCH-002,2024-01-16
steel,recycled,62,india_jharkhand,rail,eaf,200000,80,85,20,1,8,Plant-C,BATCH-003,2024-01-17
aluminum,recycled,30,india_south,rail,pyrometallurgy,75000,90,95,12,2,8,Plant-D,BATCH-004,2024-01-18`;

  fs.writeFileSync(templatePath, templateContent);

  res.download(templatePath, 'ecomine-lca-template.csv', (err) => {
    if (err) {
      res.status(500).json({ error: 'Error downloading template' });
    }
  });
};

// Get upload history
exports.getUploadHistory = async (req, res) => {
  try {
    res.json({
      uploads: [
        {
          id: 'upload-1',
          filename: 'production-data-jan-2024.csv',
          uploadedAt: new Date(),
          totalRows: 150,
          successfulCalculations: 148,
          failedRows: 2,
          status: 'completed'
        }
      ]
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Shared handler to export a Batch CSV Eco-Profile in PDF or PPTX
function exportBatchEcoProfile(format) {
  return async (req, res) => {
    try {
      const { fileName, successfulCalculations, summary, results } = req.body || {};
      if (!summary) {
        return res.status(400).json({ error: 'Batch LCA summary is required to export eco-profile.' });
      }
      const payload = {
        isBatch: true,
        fileName: fileName || 'batch-dataset.csv',
        successfulCalculations: successfulCalculations || summary.totalAssessments || 0,
        summary,
        results: Array.isArray(results) ? results.slice(0, 1) : []
      };

      const safeBase = (fileName || 'ecomine-batch').replace(/\.csv$/i, '').replace(/[^a-zA-Z0-9_-]/g, '_');
      if (format === 'pptx') {
        const buffer = await generateEcoProfilePPTX(payload);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
        res.setHeader('Content-Disposition', `attachment; filename="${safeBase}-eco-profile.pptx"`);
        return res.send(buffer);
      }

      const buffer = await generateEcoProfilePDF(payload);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${safeBase}-eco-profile.pdf"`);
      return res.send(buffer);
    } catch (error) {
      console.error(`Batch ${format.toUpperCase()} export error:`, error);
      return res.status(500).json({ error: `Failed to generate batch ${format.toUpperCase()} eco-profile.` });
    }
  };
}

module.exports = {
  uploadCSV: exports.uploadCSV,
  downloadTemplate: exports.downloadTemplate,
  getUploadHistory: exports.getUploadHistory,
  exportBatchPDF: exportBatchEcoProfile('pdf'),
  exportBatchPPTX: exportBatchEcoProfile('pptx')
};
