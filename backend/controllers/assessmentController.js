const Assessment = require('../models/Assessment');
const LCA_ENGINE = require('../utils/lcaEngine');
const ML_PREDICTOR = require('../utils/mlPredictorBridge');

// Location to grid zone mapper
function mapLocationToGrid(location) {
  const map = {
    'india': 'india_national',
    'india_coal_belt': 'india_coal_belt',
    'india_jharkhand': 'india_coal_belt',
    'india_odisha': 'india_coal_belt',
    'india_chhattisgarh': 'india_coal_belt',
    'india_south': 'india_south',
    'india_karnataka': 'india_south',
    'india_tamilnadu': 'india_south',
    'india_west': 'india_west',
    'india_gujarat': 'india_west',
    'india_maharashtra': 'india_west',
    'india_north': 'india_north',
    'india_up': 'india_north',
    'india_rajasthan': 'india_north',
    'india_northeast': 'india_northeast',
    'china': 'china',
    'europe': 'europe',
    'eu': 'europe',
    'nordics': 'nordics',
    'gcc': 'gcc',
    'usa': 'usa',
    'us': 'usa'
  };
  return map[location?.toLowerCase()] || 'india_national';
}

// Create Assessment with Full LCA & LCIA Engine
exports.createAssessment = async (req, res) => {
  try {
    const lcaInputs = {
      // Company & Plant Identification
      companyName: req.body.companyName || 'Industrial Metallurgical Facility',
      plantName: req.body.plantName || 'Integrated Smelting Complex',
      batchId: req.body.batchId || '',
      metalType: req.body.metalType,
      productionRoute: req.body.productionRoute || 'primary',
      oreGrade: parseFloat(req.body.oreGrade || 2.5),
      gridZone: mapLocationToGrid(req.body.location),
      location: req.body.location || 'india',
      transportMode: req.body.transportMode || 'rail',
      transportDistanceKm: parseFloat(req.body.transportDistanceKm || req.body.transportDistance || 400),
      processingRoute: req.body.processingRoute || 'pyrometallurgy',
      productionCapacity: parseInt(req.body.productionCapacity || 50000),
      // Company Operational Data
      electricityKwh: parseFloat(req.body.electricityKwh || 0),
      thermalEnergyGJ: parseFloat(req.body.thermalEnergyGJ || 0),
      renewableSharePct: parseFloat(req.body.renewableSharePct || 0),
      waterIntakeL: parseFloat(req.body.waterIntakeL || 0),
      // Circularity & Carbon Economics
      recycledContentPct: parseFloat(req.body.recycledContentPct || 0),
      recycleRateEOL: parseFloat(req.body.recycleRateEOL || 0),
      productLifeYrs: parseInt(req.body.productLifeYrs || 20),
      dataQualityScore: parseInt(req.body.dataQualityScore || 2),
      carbonCreditPriceUSD: parseFloat(req.body.carbonCreditPriceUSD || 18)
    };

    // Run standard LCA & LCIA calculation
    const lcaResult = LCA_ENGINE.runFullLCA(lcaInputs);

    // Primary: Augment with ML predictions if available
    try {
      const gridFactors = {
        india_national: 0.716, india_coal_belt: 0.820, india_south: 0.650, 
        india_west: 0.680, india_north: 0.730, india_northeast: 0.510,
        china: 0.581, europe: 0.233, nordics: 0.028, gcc: 0.542, usa: 0.386
      };
      lcaInputs.gridFactor = gridFactors[lcaInputs.gridZone] || 0.716;

      const mlPredictions = await ML_PREDICTOR.predict(lcaInputs);
      
      if (mlPredictions && mlPredictions.co2_kg) {
        lcaResult.inventory.totals.co2_kg = mlPredictions.co2_kg.predicted;
        lcaResult.inventory.totals.energy_GJ = mlPredictions.energy_GJ.predicted;
        lcaResult.inventory.totals.water_L = mlPredictions.water_L.predicted;
        
        // Re-calculate LCIA based on calibrated predictions
        lcaResult.lcia = LCA_ENGINE.runLCIA(lcaResult.inventory.totals, lcaInputs);
        lcaResult.uncertainty.co2_range = [mlPredictions.co2_kg.ci_low, mlPredictions.co2_kg.ci_high];
        lcaResult.uncertainty.confidence_pct = mlPredictions.co2_kg.confidence_pct;
        lcaResult.modelUsed = 'ML Predictive Engine (RandomForest/GBM) + India LCI';
      }
    } catch (mlError) {
      console.warn('ML Prediction fallback to standard LCA/LCIA engine:', mlError.message);
    }

    const assessment = new Assessment({
      userId: req.userId,
      companyName: lcaInputs.companyName,
      plantName: lcaInputs.plantName,
      batchId: lcaInputs.batchId,
      metalType: lcaInputs.metalType,
      productionRoute: lcaInputs.productionRoute,
      oreGrade: lcaInputs.oreGrade,
      productionCapacity: lcaInputs.productionCapacity,
      location: lcaInputs.location,
      processingRoute: lcaInputs.processingRoute,
      electricityKwh: lcaInputs.electricityKwh,
      thermalEnergyGJ: lcaInputs.thermalEnergyGJ,
      renewableSharePct: lcaInputs.renewableSharePct,
      transportDistanceKm: lcaInputs.transportDistanceKm,
      transportMode: lcaInputs.transportMode,
      recycledContentPct: lcaInputs.recycledContentPct,
      recycleRateEOL: lcaInputs.recycleRateEOL,
      productLifeYrs: lcaInputs.productLifeYrs,
      waterIntakeL: lcaInputs.waterIntakeL,
      carbonCreditPriceUSD: lcaInputs.carbonCreditPriceUSD,
      dataQualityScore: lcaInputs.dataQualityScore,
      results: lcaResult,
      modelUsed: lcaResult.modelUsed,
      dataQuality: lcaResult.dataQuality
    });

    await assessment.save();
    res.status(201).json(assessment);
  } catch (error) {
    console.error('LCA Calculation Error:', error);
    res.status(500).json({ error: 'Assessment calculation error: ' + error.message });
  }
};

// Get All Assessments for user
exports.getAssessments = async (req, res) => {
  try {
    const assessments = await Assessment.find({ userId: req.userId }).sort({ createdAt: -1 });
    res.json(assessments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Get Single Assessment
exports.getAssessmentById = async (req, res) => {
  try {
    const assessment = await Assessment.findOne({
      _id: req.params.id,
      userId: req.userId
    });
    if (!assessment) return res.status(404).json({ error: 'Assessment not found' });
    res.json(assessment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
exports.getAssessment = exports.getAssessmentById;

// Delete Assessment
exports.deleteAssessment = async (req, res) => {
  try {
    const assessment = await Assessment.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId
    });
    if (!assessment) return res.status(404).json({ error: 'Assessment not found' });
    res.json({ message: 'Assessment removed successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// Export Assessment as ISO/CBAM Report Data
exports.exportAssessment = async (req, res) => {
  try {
    const assessment = await Assessment.findOne({
      _id: req.params.id,
      userId: req.userId
    });
    if (!assessment) return res.status(404).json({ error: 'Assessment not found' });
    res.json(assessment);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
