/**
 * ECOMINE LCA ENGINE v2.0
 * ISO 14040/44 | IPCC GWP100 | ReCiPe 2016 (H) | UNEP AWARE
 * India-first LCI with CEA grid factors & Company Operational Modeling
 */

// ═══════════════════════════════════════════════════════════════════════════
// PART 1: INDIA-SPECIFIC LCI DATABASE
// ═══════════════════════════════════════════════════════════════════════════

const CEA_GRID_FACTORS = {
  // Indian State-by-State CEA Grid Baseline (kg CO2-eq per kWh - CEA CO2 Baseline DB v20.0)
  chhattisgarh: 1.080,       // Coal-heavy mining & smelting hub
  odisha: 0.920,             // Paper Table III / Case 4 Odisha coal-dominant grid benchmark
  jharkhand: 0.960,          // Heavy coal & blast furnace cluster
  west_bengal: 0.920,        // Thermal power dominant
  madhya_pradesh: 0.880,     // Central grid thermal mix
  maharashtra: 0.760,        // Industrial mixed thermal & renewable
  rajasthan: 0.740,          // High solar capacity integration
  andhra_pradesh: 0.720,     // Coastal mixed thermal/gas/renewables
  gujarat: 0.680,            // Gas & renewable integration
  tamil_nadu: 0.580,         // Wind & solar renewable leader
  karnataka: 0.450,          // High hydro & solar mix
  himachal_pradesh: 0.120,   // Hydro-abundant green grid
  // Indian Zonal & National Benchmarks (CEA v20.0 FY 2023-24)
  india_national: 0.716,     // Paper Table III / Case 4 national grid average
  india_cea_v20: 0.727,      // CEA v20.0 FY 2023-24 weighted system grid (OM 0.962, BM 0.552)
  india_coal_station: 0.969, // Paper Case 1 average Indian coal station factor
  india_coal_belt: 0.820,    // Eastern coal belt aggregate
  india_south: 0.650,        // Southern regional grid average
  india_west: 0.680,         // Western regional grid average
  india_north: 0.730,        // Northern regional grid average
  india_northeast: 0.510,    // North-Eastern hydro grid
  // Global Comparators (for export contrast)
  china: 0.581,
  europe: 0.233,
  nordics: 0.028,
  gcc: 0.542,
  usa: 0.386
};

const COAL_FACTORS = {
  indian_coal_GJ_per_tonne: 19.3,
  indian_coal_co2_kg_per_GJ: 95.8, // Paper Section IV-C: CEA 95.8 g CO2/MJ (NCV, 98% oxidisation)
  imported_coal_co2_kg_per_GJ: 88.0,
  natural_gas_co2_kg_per_GJ: 56.1,
  diesel_co2_kg_per_GJ: 74.1
};

const LOGISTICS_FACTORS = {
  // kg CO2-eq per tonne-km
  road_truck_india: 0.0965,
  rail_india: 0.0165,
  ship_coastal: 0.0110,
  ship_international: 0.0085,
  typical_distances: {
    aluminum: { mine_to_smelter: 450, smelter_to_plant: 280 },
    copper: { mine_to_smelter: 620, smelter_to_plant: 340 },
    steel: { mine_to_smelter: 180, smelter_to_plant: 220 }
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// PART 2: BASE LCI DATA PER METAL
// ═══════════════════════════════════════════════════════════════════════════

const ALUMINIUM_LCI = {
  primary: {
    // Paper Table III: IAI 2019 Life Cycle Inventory (5 Cradle-to-Gate Unit Process Stages)
    // Total Direct Scope 1 = 3,701.81 kg CO2e/t | Total Electricity = 15,280.68 kWh/t
    // Total Thermal = 23,768.70 MJ/t (23.7687 GJ/t) | Total Fresh Water = 11.919 m3/t (11,919 L/t)
    iai5Stages: {
      bauxite_mining: {
        label: "Bauxite Mining",
        direct_co2_kg: 46.39,
        electricity_kWh: 32.74,
        thermal_MJ: 554.68,
        water_L: 3408,
        waste_kg: 5500
      },
      alumina_production: {
        label: "Alumina Production",
        direct_co2_kg: 1736.43,
        electricity_kWh: 44.99,
        thermal_MJ: 21585.44,
        water_L: 6661,
        waste_kg: 1500
      },
      anode_paste: {
        label: "Anode / Paste",
        direct_co2_kg: 211.50,
        electricity_kWh: 105.67,
        thermal_MJ: 1140.73,
        water_L: 68,
        waste_kg: 25
      },
      electrolysis: {
        label: "Electrolysis",
        direct_co2_kg: 1674.40,
        electricity_kWh: 14899.96,
        thermal_MJ: 0.00,
        water_L: 808,
        waste_kg: 45
      },
      casting: {
        label: "Casting",
        direct_co2_kg: 33.09,
        electricity_kWh: 197.32,
        thermal_MJ: 487.85,
        water_L: 974,
        waste_kg: 12
      }
    },
    mining: {
      energy_GJ: 0.672544, // 32.74 kWh * 0.0036 + 0.55468 GJ thermal
      electricity_kWh: 32.74,
      thermal_MJ: 554.68,
      co2_kg_process: 46.39,
      co2_kg_energy: 23.44,
      water_L: 3408,
      waste_kg: 5500,
      description: "Bauxite mining & Bayer preparation (IAI 2019)"
    },
    transport: {
      energy_GJ: 0,
      co2_kg: 0,
      water_L: 0,
      waste_kg: 0,
      mode: "rail",
      distance_km: 0
    },
    smelting: {
      energy_GJ: 76.908402, // (44.99 + 105.67 + 14899.96) kWh * 0.0036 + 22.72617 GJ thermal
      electricity_kWh: 15050.62,
      thermal_MJ: 22726.17,
      co2_kg_process: 3622.33, // Alumina (1736.43) + Anode/Paste (211.50) + Electrolysis (1674.40)
      co2_kg_energy: 10776.24,
      water_L: 7537,
      waste_kg: 1570,
      description: "Alumina refining, anode/paste, and Hall-Heroult electrolysis (IAI 2019)"
    },
    casting: {
      energy_GJ: 1.198202, // 197.32 kWh * 0.0036 + 0.48785 GJ thermal
      electricity_kWh: 197.32,
      thermal_MJ: 487.85,
      co2_kg_process: 33.09,
      co2_kg_energy: 141.28,
      water_L: 974,
      waste_kg: 12,
      description: "Ingot casting (IAI 2019)"
    },
    total_energy_GJ: 78.78,
    total_co2_kg: 14642.78,
    total_water_L: 11919,
    total_waste_kg: 7082
  },
  recycled: {
    mining: { energy_GJ: 0.05, electricity_kWh: 0, co2_kg: 4.0, water_L: 150, waste_kg: 80 },
    transport: { energy_GJ: 0.12, electricity_kWh: 0, co2_kg: 10.2, water_L: 0, waste_kg: 0 },
    smelting: { energy_GJ: 3.2, electricity_kWh: 1833.87, co2_kg_process: 245.8, co2_kg_energy: 0, water_L: 480, waste_kg: 65 },
    casting: { energy_GJ: 1.5, electricity_kWh: 0, co2_kg: 60.0, water_L: 280, waste_kg: 8 },
    total_energy_GJ: 4.87,
    total_co2_kg: 1633.05,
    total_water_L: 910,
    total_waste_kg: 153,
    energy_savings_pct: 91.5,
    co2_savings_pct: 88.8
  }
};

const COPPER_LCI = {
  primary: {
    mining: {
      energy_GJ: 14.5,
      co2_kg: 1180,
      water_L: 8500,
      waste_kg: 98000,
      description: "Open pit mining, crushing, flotation concentration"
    },
    transport: {
      energy_GJ: 0.35,
      co2_kg: 29.5,
      water_L: 0,
      waste_kg: 0,
      mode: "rail",
      distance_km: 620
    },
    smelting: {
      energy_GJ: 18.2,
      co2_kg: 1520,
      water_L: 3200,
      waste_kg: 450,
      description: "Flash smelting, converting, electrorefining"
    },
    casting: {
      energy_GJ: 1.2,
      co2_kg: 98,
      water_L: 450,
      waste_kg: 8,
      description: "Continuous cast rod, wire drawing"
    },
    total_energy_GJ: 34.25,
    total_co2_kg: 2827.5,
    total_water_L: 12150,
    total_waste_kg: 98458
  },
  recycled: {
    mining: { energy_GJ: 0.1, co2_kg: 8.5, water_L: 200, waste_kg: 120 },
    transport: { energy_GJ: 0.15, co2_kg: 12.8, water_L: 0, waste_kg: 0 },
    smelting: { energy_GJ: 4.8, co2_kg: 580, water_L: 950, waste_kg: 85 },
    casting: { energy_GJ: 1.0, co2_kg: 82, water_L: 350, waste_kg: 6 },
    total_energy_GJ: 6.05,
    total_co2_kg: 683.3,
    total_water_L: 1500,
    total_waste_kg: 211,
    energy_savings_pct: 82.3,
    co2_savings_pct: 74.1
  }
};

const STEEL_LCI = {
  primary: {
    mining: {
      energy_GJ: 1.2,
      co2_kg: 98,
      water_L: 620,
      waste_kg: 3200,
      description: "Iron ore mining, sintering, pelletising"
    },
    transport: {
      energy_GJ: 0.22,
      co2_kg: 18.0,
      water_L: 0,
      waste_kg: 0,
      mode: "rail",
      distance_km: 180
    },
    smelting: {
      energy_GJ: 19.5,
      co2_kg_process: 1512,
      co2_kg_energy: 168,
      water_L: 4200,
      waste_kg: 380,
      description: "Coke making, blast furnace, basic oxygen furnace"
    },
    casting: {
      energy_GJ: 2.8,
      co2_kg: 226,
      water_L: 1100,
      waste_kg: 45,
      description: "Continuous casting, hot rolling, finishing"
    },
    total_energy_GJ: 23.72,
    total_co2_kg: 2022,
    total_water_L: 5920,
    total_waste_kg: 3625
  },
  recycled: {
    mining: { energy_GJ: 0.15, co2_kg: 12, water_L: 180, waste_kg: 220 },
    transport: { energy_GJ: 0.18, co2_kg: 14.6, water_L: 0, waste_kg: 0 },
    smelting: { energy_GJ: 7.8, co2_kg: 635, water_L: 1800, waste_kg: 125 },
    casting: { energy_GJ: 2.2, co2_kg: 178, water_L: 850, waste_kg: 32 },
    total_energy_GJ: 10.33,
    total_co2_kg: 839,
    total_water_L: 2830,
    total_waste_kg: 377,
    energy_savings_pct: 56.4,
    co2_savings_pct: 58.5
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// PART 3: LCA & LCIA CALCULATION ENGINE
// ═══════════════════════════════════════════════════════════════════════════

const LCA_ENGINE = {
  getBaseLCI(metalType, productionRoute) {
    const LCI_DB = { aluminum: ALUMINIUM_LCI, copper: COPPER_LCI, steel: STEEL_LCI };
    const lci = LCI_DB[metalType];
    if (!lci) throw new Error(`Unknown metal: ${metalType}`);
    return productionRoute === 'recycled' ? lci.recycled : lci.primary;
  },

  applyCompanyAndRegionalFactors(baseLCI, inputs) {
    const {
      gridZone = 'india_national',
      oreGrade = 2.5,
      productionCapacity = 50000,
      processingRoute = 'pyrometallurgy',
      transportMode = 'rail',
      transportDistanceKm,
      transportDistance,
      electricityKwh,
      thermalEnergyGJ,
      renewableSharePct = 0,
      waterIntakeL,
      recycledContentPct = 0,
      productionRoute = 'primary'
    } = inputs;

    let adjusted = JSON.parse(JSON.stringify(baseLCI));

    // 1. Grid & Renewable Power Mix (Paper Section IV-C & Case 1/4)
    const gridFactor = CEA_GRID_FACTORS[gridZone] || CEA_GRID_FACTORS.india_national;
    const baseGridFactor = CEA_GRID_FACTORS.india_national;
    const renewableFraction = Math.min(100, Math.max(0, parseFloat(renewableSharePct) || 0)) / 100;
    const effectiveGridFactor = gridFactor * (1 - renewableFraction);
    const gridMultiplier = effectiveGridFactor / baseGridFactor;

    const metal = inputs.metalType;
    const referenceGrade = { aluminum: 30, copper: 2.5, steel: 62 };
    const gradeRatio = (oreGrade && parseFloat(oreGrade) > 0)
      ? referenceGrade[metal] / Math.max(parseFloat(oreGrade), 0.1)
      : 1.0;
    const gradeMultiplier = (oreGrade && parseFloat(oreGrade) > 0) ? Math.pow(gradeRatio, 0.6) : 1.0;

    // Economy of scale
    let scaleMultiplier = 1.0;
    if (productionCapacity > 500000) scaleMultiplier = 0.85;
    else if (productionCapacity > 100000) scaleMultiplier = 0.93;
    else if (productionCapacity < 10000) scaleMultiplier = 1.18;

    // Processing technology
    const processFactors = {
      pyrometallurgy: { energy: 1.00, co2: 1.00 },
      hydrometallurgy: { energy: 0.78, co2: 0.82 },
      hybrid: { energy: 0.89, co2: 0.91 },
      eaf: { energy: 0.75, co2: 0.72 },
      advanced: { energy: 0.65, co2: 0.50 }
    };
    const pf = processFactors[processingRoute] || processFactors.pyrometallurgy;

    // Special handling for IAI 5-stage Primary Aluminium LCI (Table III & Case 4)
    if (adjusted.iai5Stages) {
      const stages5 = adjusted.iai5Stages;

      // Apply ore grade to bauxite mining when non-reference grade is provided
      if (gradeMultiplier !== 1.0) {
        stages5.bauxite_mining.direct_co2_kg *= gradeMultiplier;
        stages5.bauxite_mining.electricity_kWh *= gradeMultiplier;
        stages5.bauxite_mining.thermal_MJ *= gradeMultiplier;
        stages5.bauxite_mining.waste_kg *= gradeMultiplier;
      }

      // Apply scale & processing technology factors to electrolysis
      stages5.electrolysis.electricity_kWh *= scaleMultiplier * pf.energy;
      stages5.electrolysis.direct_co2_kg *= pf.co2;

      // Apply direct company electricity/thermal/water overrides if provided
      if (electricityKwh && parseFloat(electricityKwh) > 0) {
        stages5.electrolysis.electricity_kWh = parseFloat(electricityKwh);
      }
      if (thermalEnergyGJ && parseFloat(thermalEnergyGJ) > 0) {
        stages5.alumina_production.thermal_MJ = parseFloat(thermalEnergyGJ) * 1000;
        stages5.alumina_production.direct_co2_kg = parseFloat(thermalEnergyGJ) * COAL_FACTORS.indian_coal_co2_kg_per_GJ * 0.75;
      }
      if (waterIntakeL && parseFloat(waterIntakeL) > 0) {
        stages5.electrolysis.water_L = parseFloat(waterIntakeL);
      }

      // Compute Scope 2 per stage from effective CEA grid factor
      Object.keys(stages5).forEach((key) => {
        const st = stages5[key];
        st.scope2_co2_kg = st.electricity_kWh * effectiveGridFactor;
        st.total_co2_kg = st.direct_co2_kg + st.scope2_co2_kg;
        st.energy_GJ = (st.electricity_kWh * 0.0036) + (st.thermal_MJ / 1000);
      });

      // Blend with recycled secondary aluminum when recycledContentPct > 0 on primary route (Case 4 What-If)
      const scrapShare = (productionRoute === 'primary')
        ? Math.min(100, Math.max(0, parseFloat(recycledContentPct) || 0)) / 100
        : 0;

      if (scrapShare > 0) {
        const sec = ALUMINIUM_LCI.recycled;
        const secDirectTotal = (sec.mining.co2_kg || 0) + (sec.transport.co2_kg || 0) + (sec.smelting.co2_kg_process || 0) + (sec.casting.co2_kg || 0);
        const secElecTotal = sec.smelting.electricity_kWh || 1833.87;
        const secScope2Total = secElecTotal * effectiveGridFactor;
        const secEnergyTotal = sec.total_energy_GJ || 4.87;
        const secWaterTotal = sec.total_water_L || 910;
        const secWasteTotal = sec.total_waste_kg || 153;

        // Proportionally blend each stage across the 5 IAI unit processes so totals match exact weighted blend
        const primDirectSum = Object.values(stages5).reduce((s, st) => s + st.direct_co2_kg, 0);
        const primElecSum = Object.values(stages5).reduce((s, st) => s + st.electricity_kWh, 0);
        const primEnergySum = Object.values(stages5).reduce((s, st) => s + st.energy_GJ, 0);
        const primWaterSum = Object.values(stages5).reduce((s, st) => s + st.water_L, 0);
        const primWasteSum = Object.values(stages5).reduce((s, st) => s + st.waste_kg, 0);

        const targetDirect = (1 - scrapShare) * primDirectSum + scrapShare * secDirectTotal;
        const targetElec = (1 - scrapShare) * primElecSum + scrapShare * secElecTotal;
        const targetEnergy = (1 - scrapShare) * primEnergySum + scrapShare * secEnergyTotal;
        const targetWater = (1 - scrapShare) * primWaterSum + scrapShare * secWaterTotal;
        const targetWaste = (1 - scrapShare) * primWasteSum + scrapShare * secWasteTotal;

        const dirRatio = targetDirect / Math.max(1e-9, primDirectSum);
        const elecRatio = targetElec / Math.max(1e-9, primElecSum);
        const enRatio = targetEnergy / Math.max(1e-9, primEnergySum);
        const watRatio = targetWater / Math.max(1e-9, primWaterSum);
        const wstRatio = targetWaste / Math.max(1e-9, primWasteSum);

        Object.keys(stages5).forEach((key) => {
          const st = stages5[key];
          st.direct_co2_kg *= dirRatio;
          st.electricity_kWh *= elecRatio;
          st.scope2_co2_kg = st.electricity_kWh * effectiveGridFactor;
          st.total_co2_kg = st.direct_co2_kg + st.scope2_co2_kg;
          st.energy_GJ *= enRatio;
          st.water_L *= watRatio;
          st.waste_kg *= wstRatio;
        });
      }

      // Sync 4-stage compatibility views (`mining`, `smelting`, `casting`, `transport`)
      const bm = stages5.bauxite_mining;
      const al = stages5.alumina_production;
      const an = stages5.anode_paste;
      const el = stages5.electrolysis;
      const ca = stages5.casting;

      adjusted.mining = {
        energy_GJ: bm.energy_GJ,
        electricity_kWh: bm.electricity_kWh,
        co2_kg_process: bm.direct_co2_kg,
        co2_kg_energy: bm.scope2_co2_kg,
        water_L: bm.water_L,
        waste_kg: bm.waste_kg
      };
      adjusted.smelting = {
        energy_GJ: al.energy_GJ + an.energy_GJ + el.energy_GJ,
        electricity_kWh: al.electricity_kWh + an.electricity_kWh + el.electricity_kWh,
        co2_kg_process: al.direct_co2_kg + an.direct_co2_kg + el.direct_co2_kg,
        co2_kg_energy: al.scope2_co2_kg + an.scope2_co2_kg + el.scope2_co2_kg,
        water_L: al.water_L + an.water_L + el.water_L,
        waste_kg: al.waste_kg + an.waste_kg + el.waste_kg
      };
      adjusted.casting = {
        energy_GJ: ca.energy_GJ,
        electricity_kWh: ca.electricity_kWh,
        co2_kg_process: ca.direct_co2_kg,
        co2_kg_energy: ca.scope2_co2_kg,
        water_L: ca.water_L,
        waste_kg: ca.waste_kg
      };

      // Only add explicit inbound freight if caller supplied transportDistanceKm
      const explicitDist = parseFloat(transportDistanceKm) || parseFloat(transportDistance);
      if (explicitDist && explicitDist > 0) {
        const modeKey = transportMode?.toLowerCase().includes('road') ? 'road_truck_india' :
                        (transportMode?.toLowerCase().includes('ship') ? 'ship_coastal' : 'rail_india');
        const emFactor = LOGISTICS_FACTORS[modeKey] || LOGISTICS_FACTORS.rail_india;
        adjusted.transport.co2_kg = explicitDist * emFactor;
        adjusted.transport.energy_GJ = explicitDist * 0.000200;
      } else {
        adjusted.transport = { energy_GJ: 0, co2_kg: 0, water_L: 0, waste_kg: 0 };
      }

      return adjusted;
    }

    // Standard 4-stage LCI calculation (Recycled Aluminium, Copper, Steel)
    // Direct company electricity input (kWh/t)
    if (electricityKwh && parseFloat(electricityKwh) > 0) {
      adjusted.smelting.co2_kg_energy = parseFloat(electricityKwh) * effectiveGridFactor;
      adjusted.smelting.energy_GJ = (adjusted.smelting.energy_GJ * 0.4) + (parseFloat(electricityKwh) * 0.0036);
    } else if (adjusted.smelting.electricity_kWh && adjusted.smelting.electricity_kWh > 0) {
      adjusted.smelting.co2_kg_energy = adjusted.smelting.electricity_kWh * effectiveGridFactor;
    } else {
      adjusted.smelting.co2_kg_energy = (adjusted.smelting.co2_kg_energy || 0) * gridMultiplier;
    }

    // Direct company thermal energy input (GJ/t)
    if (thermalEnergyGJ && parseFloat(thermalEnergyGJ) > 0) {
      adjusted.smelting.energy_GJ = (adjusted.smelting.energy_GJ * 0.5) + parseFloat(thermalEnergyGJ);
      adjusted.smelting.co2_kg_process = parseFloat(thermalEnergyGJ) * COAL_FACTORS.indian_coal_co2_kg_per_GJ * 0.75;
    }

    // Direct company water consumption input (L/t)
    if (waterIntakeL && parseFloat(waterIntakeL) > 0) {
      adjusted.smelting.water_L = parseFloat(waterIntakeL);
    }

    // 2. Ore grade adjustment
    if (oreGrade && parseFloat(oreGrade) > 0) {
      adjusted.mining.energy_GJ *= gradeMultiplier;
      adjusted.mining.co2_kg *= gradeMultiplier;
      adjusted.mining.waste_kg *= gradeMultiplier;
    }

    // 3. Economy of scale
    adjusted.smelting.energy_GJ *= scaleMultiplier;

    // 4. Processing technology (avoid double-counting co2_kg + co2_kg_process/energy)
    adjusted.smelting.energy_GJ *= pf.energy;
    const hasSplitSmelting = Boolean(adjusted.smelting.co2_kg_process || adjusted.smelting.co2_kg_energy);
    if (hasSplitSmelting) {
      adjusted.smelting.co2_kg_process = (adjusted.smelting.co2_kg_process || 0) * pf.co2;
      adjusted.smelting.co2_kg_energy = (adjusted.smelting.co2_kg_energy || 0) * pf.co2;
      adjusted.smelting.co2_kg = 0;
    } else {
      const scaledSmelting = (adjusted.smelting.co2_kg || 0) * pf.co2;
      adjusted.smelting.co2_kg = 0;
      adjusted.smelting.co2_kg_process = parseFloat((scaledSmelting * 0.35).toFixed(2));
      adjusted.smelting.co2_kg_energy = parseFloat((scaledSmelting * 0.65).toFixed(2));
    }

    // 5. Logistics & Freight
    const dist = parseFloat(transportDistanceKm) || parseFloat(transportDistance) || LOGISTICS_FACTORS.typical_distances[metal]?.mine_to_smelter || 400;
    const modeKey = transportMode?.toLowerCase().includes('road') ? 'road_truck_india' :
                    (transportMode?.toLowerCase().includes('ship') ? 'ship_coastal' : 'rail_india');
    const emFactor = LOGISTICS_FACTORS[modeKey] || LOGISTICS_FACTORS.rail_india;
    adjusted.transport.co2_kg = dist * emFactor;
    adjusted.transport.energy_GJ = dist * 0.000200;

    return adjusted;
  },

  aggregateStages(adjustedLCI) {
    const stages = ['mining', 'transport', 'smelting', 'casting'];
    let totals = {
      energy_GJ: 0,
      co2_kg: 0,
      direct_co2_kg: 0,
      scope2_co2_kg: 0,
      electricity_kWh: 0,
      water_L: 0,
      waste_kg: 0
    };
    const stageBreakdown = {};

    stages.forEach(stage => {
      if (!adjustedLCI[stage]) return;
      const s = adjustedLCI[stage];
      const stageDirectCO2 = (s.co2_kg || 0) + (s.co2_kg_process || 0);
      const stageScope2CO2 = (s.co2_kg_energy || 0);
      const stageCO2 = stageDirectCO2 + stageScope2CO2;
      totals.energy_GJ += s.energy_GJ || 0;
      totals.direct_co2_kg += stageDirectCO2;
      totals.scope2_co2_kg += stageScope2CO2;
      totals.electricity_kWh += s.electricity_kWh || 0;
      totals.co2_kg += stageCO2;
      totals.water_L += s.water_L || 0;
      totals.waste_kg += s.waste_kg || 0;
      stageBreakdown[stage] = {
        energy_GJ: parseFloat((s.energy_GJ || 0).toFixed(3)),
        co2_kg: parseFloat(stageCO2.toFixed(2)),
        direct_co2_kg: parseFloat(stageDirectCO2.toFixed(2)),
        scope2_co2_kg: parseFloat(stageScope2CO2.toFixed(2)),
        water_L: Math.round(s.water_L || 0),
        waste_kg: Math.round(s.waste_kg || 0),
        contribution_pct: 0
      };
    });

    totals.co2_kg = parseFloat(totals.co2_kg.toFixed(2));
    totals.direct_co2_kg = parseFloat(totals.direct_co2_kg.toFixed(2));
    totals.scope2_co2_kg = parseFloat(totals.scope2_co2_kg.toFixed(2));
    totals.energy_GJ = parseFloat(totals.energy_GJ.toFixed(2));
    totals.electricity_kWh = parseFloat(totals.electricity_kWh.toFixed(2));

    Object.keys(stageBreakdown).forEach(stage => {
      stageBreakdown[stage].contribution_pct = parseFloat(
        ((stageBreakdown[stage].co2_kg / Math.max(1, totals.co2_kg)) * 100).toFixed(1)
      );
    });

    let detailedStages = null;
    if (adjustedLCI.iai5Stages) {
      detailedStages = {};
      Object.entries(adjustedLCI.iai5Stages).forEach(([key, st]) => {
        detailedStages[key] = {
          label: st.label,
          direct_co2_kg: parseFloat(st.direct_co2_kg.toFixed(2)),
          electricity_kWh: parseFloat(st.electricity_kWh.toFixed(2)),
          scope2_co2_kg: parseFloat(st.scope2_co2_kg.toFixed(2)),
          total_co2_kg: parseFloat(st.total_co2_kg.toFixed(2)),
          thermal_MJ: parseFloat(st.thermal_MJ.toFixed(2)),
          water_L: Math.round(st.water_L)
        };
      });
    }

    return { totals, stageBreakdown, detailedStages };
  },



  

  // ── CORE LCIA METHODOLOGY ──────────────────────────────────────────────
  runLCIA(totals, inputs) {
    const gwp = totals.co2_kg;
    const waterScarcityFactor = 2.8; // AWARE scarcity factor for industrial India
    const water_scarcity = (totals.water_L / 1000) * waterScarcityFactor;
    const energy_GJ = totals.energy_GJ || 20;

    // ISO 14044 / ReCiPe 2016 Midpoint (H) Characterization
    const acidification = gwp * 0.0028; // kg SO2-eq
    const freshwater_eutrophication = (totals.waste_kg * 0.00012) + (gwp * 0.00004); // kg P-eq
    const marine_eutrophication = gwp * 0.00035; // kg N-eq
    const photochemical_ozone = gwp * 0.0018; // kg NMVOC-eq
    const metal_depletion = (totals.waste_kg * 0.045) + (inputs.oreGrade ? (100 / Math.max(inputs.oreGrade, 0.5)) * 0.8 : 12); // kg Fe-eq
    const fossil_depletion = energy_GJ * 840; // MJ fossil energy
    const particulate_matter = gwp * 0.00085; // kg PM2.5-eq

    // Endpoint Damage Modeling
    const daly_estimate = (gwp * 0.0000085) + (particulate_matter * 0.00062);
    const biodiversity_loss = (gwp * 0.0000000028) + (acidification * 0.000000015);
    const resource_depletion = (fossil_depletion * 0.0012) + (metal_depletion * 0.45);

    return {
      standard: 'ISO 14040/44:2006',
      methodology: 'ReCiPe 2016 Midpoint (H) | UNEP-SETAC AWARE | IPCC AR6 GWP100',
      functional_unit: '1.0 Tonne Finished Metal Output (Cradle-to-Gate)',
      midpoint: {
        climate_change_GWP100_kgCO2eq: parseFloat(gwp.toFixed(1)),
        water_scarcity_AWARE_m3eq: parseFloat(water_scarcity.toFixed(2)),
        acidification_kgSO2eq: parseFloat(acidification.toFixed(3)),
        freshwater_eutrophication_kgPeq: parseFloat(freshwater_eutrophication.toFixed(4)),
        marine_eutrophication_kgNeq: parseFloat(marine_eutrophication.toFixed(4)),
        photochemical_ozone_kgNMVOCeq: parseFloat(photochemical_ozone.toFixed(3)),
        metal_depletion_kgFeEq: parseFloat(metal_depletion.toFixed(1)),
        fossil_depletion_MJ: parseFloat(fossil_depletion.toFixed(1)),
        particulate_matter_kgPM25eq: parseFloat(particulate_matter.toFixed(3))
      },
      endpoint: {
        human_health_DALY: parseFloat(daly_estimate.toFixed(6)),
        biodiversity_loss_species_yr: parseFloat(biodiversity_loss.toExponential(3)),
        resource_depletion_USD: parseFloat(resource_depletion.toFixed(2))
      }
    };
  },

  calculateCircularity(inputs, totals) {
    const {
      recycledContentPct = 0,
      reusedContentPct = 0,
      recycleRateEOL = 0,
      reuseRateEOL = 0,
      recyclingEfficiencyEOL = 1.0,
      recyclingEfficiencyFeedstock = 1.0,
      utilityFactor = 1.0,
      metalType = 'aluminum'
    } = inputs;

    // Ellen MacArthur Foundation MCI Equations (Paper Section IV-F, Eq. 2-5)
    const M = 1.0;
    const FR = Math.min(1, Math.max(0, parseFloat(recycledContentPct) / 100));
    const FU = Math.min(1, Math.max(0, parseFloat(reusedContentPct) / 100));
    const CR = Math.min(1, Math.max(0, parseFloat(recycleRateEOL) / 100));
    const CU = Math.min(1, Math.max(0, parseFloat(reuseRateEOL) / 100));
    const EC = Math.min(1, Math.max(0.01, parseFloat(recyclingEfficiencyEOL)));
    const EF = Math.min(1, Math.max(0.01, parseFloat(recyclingEfficiencyFeedstock)));
    const X = Math.max(0.1, parseFloat(utilityFactor) || 1.0);

    const V = M * Math.max(0, 1 - FR - FU);
    const W0 = M * Math.max(0, 1 - CR - CU);
    const WC = M * (1 - EC) * CR;
    const WF = (M * (1 - EF) * FR) / EF;
    const W = W0 + (WF + WC) / 2;
    const LFI_raw = (V + W) / (2 * M + (WF - WC) / 2);
    const LFI = Math.min(1, Math.max(0, LFI_raw));
    const MCI = parseFloat(Math.max(0, 1 - LFI * (0.9 / X)).toFixed(4));

    const co2AvoidedByRecycling = totals.co2_kg * FR * 0.85;
    const scrapValueUSD = totals.waste_kg * 0.35;
    const CPI = parseFloat((scrapValueUSD / (totals.co2_kg * 0.08 + 1)).toFixed(2));

    // Recommendation for Reuse / Waste Valorization Hierarchy (from PPT Slide 3)
    const WASTE_VALORIZATION_HIERARCHY = {
      aluminum: {
        secondary: ['Ingots', 'Billets', 'Extrusion Sheets', 'Beverage Cans', 'Automotive / Aerospace Components'],
        tertiary: ['Road Sub-base Additives', 'Cement Clinker Mineralizer', 'Aluminium Pigments', 'Packaging Foils', 'Heat Exchanger Tubes']
      },
      copper: {
        secondary: ['High-conductivity Wires', 'Power Transmission Cables', 'Electric Motors', 'Plumbing Pipes', 'Cathode Sheets'],
        tertiary: ['Heavy Concrete Aggregates', 'Cement Pozzolana', 'PCB Scrap Recovery', 'Brass / Bronze Castings', 'Decorative Alloys']
      },
      steel: {
        secondary: ['EAF Billet Charges', 'Reinforcement Rebar', 'Structural Sections', 'Automotive Stampings'],
        tertiary: ['Blast Furnace Slag Cement (GGBS)', 'Asphalt Paving Aggregate', 'Soil Mineral Conditioner', 'Geotechnical Fill']
      }
    };

    const wasteRecommendations = WASTE_VALORIZATION_HIERARCHY[metalType] || WASTE_VALORIZATION_HIERARCHY.aluminum;

    return {
      MCI,
      LFI: parseFloat(LFI.toFixed(4)),
      CPI,
      co2AvoidedByRecycling: parseFloat(co2AvoidedByRecycling.toFixed(1)),
      wasteValorization: wasteRecommendations
    };
  },

  calculateUncertainty(totals, dataQualityScore) {
    const uncertaintyPct = { 1: 0.05, 2: 0.08, 3: 0.12, 4: 0.18, 5: 0.25 };
    const u = uncertaintyPct[dataQualityScore] || 0.10;
    return {
      co2_range: [
        parseFloat((totals.co2_kg * (1 - u)).toFixed(1)),
        parseFloat((totals.co2_kg * (1 + u)).toFixed(1))
      ],
      energy_range: [
        parseFloat((totals.energy_GJ * (1 - u)).toFixed(2)),
        parseFloat((totals.energy_GJ * (1 + u)).toFixed(2))
      ],
      confidence_pct: parseFloat(((1 - u) * 100).toFixed(1)),
      data_quality_score: dataQualityScore
    };
  },

  calculateFinancials(totals, inputs) {
    const {
      productionCapacity = 50000,
      carbonCreditPriceUSD = 18,
      metalType = 'aluminum',
      cbamCertificatePriceEUR = 85,
      eurToInr = 90
    } = inputs;
    const energyCostUSD = totals.energy_GJ * 277.78 * 0.084;

    // EU CBAM Tariff (Paper Section IV-E & Case 2/4):
    // Direct emissions counted against sector benchmark (Al = 1.514 t, Steel = 1.370 t, Cu = 1.150 t)
    // Reference certificate price = EUR 85/t CO2, 1 EUR = INR 90
    const directBenchmarks = { aluminum: 1.514, steel: 1.370, copper: 1.150 };
    const indiaDefaultValues = { aluminum: 14.64, steel: 4.28, copper: 3.10 };
    const directCO2Tonnes = (totals.direct_co2_kg !== undefined ? totals.direct_co2_kg : totals.co2_kg) / 1000;
    const embeddedCO2Tonnes = totals.co2_kg / 1000;
    const benchmark = directBenchmarks[metalType] ?? 1.514;
    const taxableEmissions = Math.max(0, directCO2Tonnes - benchmark);

    const cbamCostPerTonneEUR = taxableEmissions * cbamCertificatePriceEUR;
    const cbamCostPerTonneINR = cbamCostPerTonneEUR * eurToInr;
    const cbamCostPerTonneUSD = taxableEmissions * (cbamCertificatePriceEUR * 1.088235); // €85 ≈ $92.50

    const indiaDefaultBase = indiaDefaultValues[metalType] ?? 4.28;
    const annualEnergyCostUSD = energyCostUSD * productionCapacity;
    const annualCbamCostUSD = cbamCostPerTonneUSD * productionCapacity;
    const carbonCreditRevenueUSD = embeddedCO2Tonnes * parseFloat(carbonCreditPriceUSD || 18);

    const sebiBrsrConsultantSavingsINR = 4500000; // ₹45 Lakhs median
    const cbamExposureINR = Math.round(cbamCostPerTonneINR * productionCapacity);
    const scrapCircularityRevenueINR = Math.round((inputs.recycledContentPct || 15) * 0.01 * 250000000);

    return {
      per_tonne_USD: {
        energy_cost: parseFloat(energyCostUSD.toFixed(2)),
        cbam_cost: parseFloat(cbamCostPerTonneUSD.toFixed(2)),
        carbon_credit_revenue: parseFloat(carbonCreditRevenueUSD.toFixed(2))
      },
      per_tonne_EUR: {
        cbam_cost: parseFloat(cbamCostPerTonneEUR.toFixed(2)),
        taxable_direct_emissions_t: parseFloat(taxableEmissions.toFixed(3)),
        direct_benchmark_t: benchmark
      },
      per_tonne_INR: {
        cbam_cost: parseFloat(cbamCostPerTonneINR.toFixed(2))
      },
      india_default_cbam: {
        base_tCO2_per_t: indiaDefaultBase,
        markup_2026_10pct: parseFloat((indiaDefaultBase * 1.10).toFixed(3)),
        markup_2027_20pct: parseFloat((indiaDefaultBase * 1.20).toFixed(3)),
        markup_2028_30pct: parseFloat((indiaDefaultBase * 1.30).toFixed(3))
      },
      annual_USD: {
        energy_cost: Math.round(annualEnergyCostUSD),
        cbam_exposure: Math.round(annualCbamCostUSD),
        cbam_exposure_INR: cbamExposureINR,
        consultant_savings_INR: sebiBrsrConsultantSavingsINR,
        scrap_circularity_revenue_INR: scrapCircularityRevenueINR
      },
      roi_months: parseFloat((Math.max(2.4, 28 - (inputs.recycledContentPct || 0) * 0.2)).toFixed(1))
    };
  },

  generateRecommendations(totals, stageBreakdown, inputs) {
    const recs = [];
    if (stageBreakdown.smelting && stageBreakdown.smelting.contribution_pct > 60) {
      recs.push({
        priority: 'HIGH',
        stage: 'smelting',
        message: `SMELTING contributes ${stageBreakdown.smelting.contribution_pct}% of total CO₂. Adopting waste heat recovery or renewable power reduces emissions fastest.`,
        potential_saving_pct: 28
      });
    }

    if ((parseFloat(inputs.renewableSharePct) || 0) < 50) {
      recs.push({
        priority: 'HIGH',
        stage: 'smelting',
        message: 'Contracting captive solar/wind PPA to achieve 50%+ renewable mix directly cuts Scope 2 emissions and mitigates EU CBAM export levies.',
        potential_saving_pct: 35
      });
    }

    if ((inputs.recycledContentPct || 0) < 40) {
      const metalSavings = { aluminum: 91.5, copper: 73.6, steel: 56.4 };
      recs.push({
        priority: 'MEDIUM',
        stage: 'circular',
        message: `Increasing recycled scrap blend to 40% will yield up to ${metalSavings[inputs.metalType] || 60}% primary energy savings.`,
        potential_saving_pct: 24
      });
    }

    return recs;
  },

  runFullLCA(inputs) {
    const {
      metalType,
      productionRoute = 'primary',
      dataQualityScore = 2
    } = inputs;

    const baseLCI = this.getBaseLCI(metalType, productionRoute);
    const adjustedLCI = this.applyCompanyAndRegionalFactors(baseLCI, inputs);
    const { totals, stageBreakdown, detailedStages } = this.aggregateStages(adjustedLCI);
    const lcia = this.runLCIA(totals, inputs);
    const circularity = this.calculateCircularity(inputs, totals);
    const uncertainty = this.calculateUncertainty(totals, dataQualityScore);
    const financials = this.calculateFinancials(totals, inputs);
    const recommendations = this.generateRecommendations(totals, stageBreakdown, inputs);

    const isoMetadata = {
      standard: 'ISO 14040/44:2006',
      functional_unit: `1.0 Tonne of ${metalType} (${productionRoute})`,
      system_boundary: 'Cradle-to-gate (Modules A1-A3)',
      allocation_method: 'Recycled content method',
      lcia_methods: ['ReCiPe 2016 Midpoint (H)', 'IPCC AR6 GWP100', 'UNEP AWARE', 'CML Baseline'],
      geography: inputs.gridZone || 'india',
      reference_year: 2024,
      cbam_ready: true,
      sebi_brsr_ready: true
    };

    return {
      isoMetadata,
      inventory: detailedStages
        ? { totals, stageBreakdown, detailedStages }
        : { totals, stageBreakdown },
      lcia,
      circularity,
      uncertainty,
      financials,
      recommendations,
      company: {
        companyName: inputs.companyName || 'Industrial Metallurgical Facility',
        plantName: inputs.plantName || 'Integrated Smelting Complex',
        batchId: inputs.batchId || ''
      },
      modelUsed: 'ECOMINE Parametric LCA/LCIA Engine v2.0 (ISO 14040/44)',
      dataQuality: ['Audited Primary Data', 'Verified Engineering Data', 'Regional Benchmark', 'Estimated', 'Screening'][dataQualityScore - 1] || 'Verified Engineering Data',
      calculatedAt: new Date().toISOString()
    };
  }
};

module.exports = LCA_ENGINE;
