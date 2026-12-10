const mongoose = require('mongoose');

const assessmentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  // Company & Facility Data
  companyName: {
    type: String,
    default: 'Industrial Metallurgical Facility'
  },
  plantName: {
    type: String,
    default: 'Integrated Smelting Complex'
  },
  batchId: {
    type: String,
    default: ''
  },
  metalType: {
    type: String,
    enum: ['aluminum', 'copper', 'steel'],
    required: true
  },
  productionRoute: {
    type: String,
    enum: ['primary', 'recycled'],
    default: 'primary'
  },
  oreGrade: {
    type: Number,
    required: true,
    min: 0.0,
    max: 100
  },
  productionCapacity: {
    type: Number,
    required: true
  },
  location: {
    type: String,
    default: 'india'
  },
  processingRoute: {
    type: String,
    default: 'pyrometallurgy'
  },
  // Operational Company Energy & Utilities
  electricityKwh: {
    type: Number,
    default: 0
  },
  thermalEnergyGJ: {
    type: Number,
    default: 0
  },
  renewableSharePct: {
    type: Number,
    default: 0
  },
  energyMix: {
    type: String,
    default: 'mixed_grid'
  },
  // Operational Transport & Logistics
  transportDistanceKm: {
    type: Number,
    default: 400
  },
  transportMode: {
    type: String,
    default: 'rail'
  },
  // Circularity & Lifespan
  recycledContentPct: {
    type: Number,
    default: 0
  },
  recycleRateEOL: {
    type: Number,
    default: 0
  },
  productLifeYrs: {
    type: Number,
    default: 20
  },
  // Water & Waste
  waterIntakeL: {
    type: Number,
    default: 0
  },
  // Carbon & Assurance
  carbonCreditPriceUSD: {
    type: Number,
    default: 18
  },
  dataQualityScore: {
    type: Number,
    default: 2
  },
  notes: String,
  // Full LCIA and LCA Result tree
  results: {
    type: mongoose.Schema.Types.Mixed
  },
  modelUsed: String,
  dataQuality: String,
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Assessment', assessmentSchema);
