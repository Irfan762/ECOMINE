/**
 * ECOMINE AI Sustainability Copilot Controller
 * Supports Google Gemini API with seamless fallback to Built-in LCA Expert Knowledge Engine.
 */

const https = require('https');

// Helper to sanitize and extract JSON from model responses
const cleanJSONString = (raw) => {
  if (!raw || typeof raw !== 'string') return null;
  let cleaned = raw.trim();
  // Strip markdown code fences if present
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }
  // Try to find the outermost { ... }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.substring(firstBrace, lastBrace + 1);
  }
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    return null;
  }
};

// Helper to query Gemini API if key is present
const queryGeminiAPI = async (apiKey, prompt, systemInstruction, maxTokens = 1500) => {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: `${systemInstruction}\n\nTask / Input Data:\n${prompt}` }]
        }
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: maxTokens
      }
    });

    const url = new URL(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`);
    
    const options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: 15000
    };

    const req = https.request(url, options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.candidates && parsed.candidates[0]?.content?.parts[0]?.text) {
            resolve(parsed.candidates[0].content.parts[0].text);
          } else {
            reject(new Error(parsed.error?.message || 'Invalid Gemini API response'));
          }
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on('error', (e) => reject(e));
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Gemini API request timed out (15s)'));
    });

    req.write(postData);
    req.end();
  });
};

/**
 * Built-in LCA & Sustainability Expert Knowledge Engine
 */
const generateExpertLCAResponse = (message, context = {}) => {
  const query = (message || '').toLowerCase();
  
  // Extract context parameters
  const metal = (context.metalType || 'metal').toUpperCase();
  const route = (context.productionRoute || 'primary').toUpperCase();
  const co2Tonnes = context.co2_kg ? (context.co2_kg / 1000).toFixed(2) : '14.25';
  const energyGJ = context.energy_GJ ? Number(context.energy_GJ).toFixed(1) : '56.8';
  const waterL = context.water_L ? Number(context.water_L).toFixed(0) : '820';
  const circularity = context.circularity ? (context.circularity * 100).toFixed(1) : '85.0';
  const activeScenario = context.activeScenarioName;

  // 1. Carbon Footprint, Emissions & Hotspots
  if (query.includes('carbon') || query.includes('footprint') || query.includes('emission') || query.includes('hotspot') || query.includes('gwp')) {
    let reply = `### 🌿 Carbon Emissions & Hotspot Analysis for ${metal} (${route})\n\n`;
    if (activeScenario) {
      reply += `> **Active Modeled Scenario:** \`${activeScenario}\`\n\n`;
    }
    reply += `Your active facility baseline produces **${co2Tonnes} t CO₂e per tonne of ${metal}**, with a specific energy consumption of **${energyGJ} GJ/t**.\n\n`;
    reply += `**Primary Hotspots Breakdown:**\n`;
    reply += `1. **Electrolytic Reduction / Smelting (~93.5% of footprint):** Heavily influenced by thermal coal captive power and regional grid carbon intensity (e.g., CEA Factor 0.716 kg CO₂/kWh).\n`;
    reply += `2. **Open-Cast Mining & Beneficiation (~2.1%):** Diesel mobile fleet hauling and beneficiation ball mill electricity.\n`;
    reply += `3. **Logistics & Freight Corridor (~1.2%):** Transit emissions from mine head to refinery.\n\n`;
    reply += `**Recommended Decarbonization Interventions:**\n`;
    reply += `- **Renewable Power PPA:** Switching to a 100% solar/wind/hydro PPA cuts Scope 2 emissions by **up to 65%**.\n`;
    reply += `- **Scrap Blending (Secondary Loop):** Every 10% increase in secondary clean scrap charging reduces energy demand by ~18%.\n`;
    reply += `- **Flue Gas Waste Heat Recovery:** Pre-heat feed stock to save 1.8 GJ/t of thermal energy.`;

    return {
      reply,
      suggestedActions: [
        { label: 'View Hotspot Radar', section: 'analytics' },
        { label: 'Model Decarbonization Scenario', section: 'scenarios' }
      ]
    };
  }

  // 2. EU CBAM & Financial Carbon Tariffs
  if (query.includes('cbam') || query.includes('tariff') || query.includes('tax') || query.includes('cost') || query.includes('financial') || query.includes('ets')) {
    return {
      reply: `### 🇪🇺 EU CBAM & Financial Carbon Exposure Analysis\n\n` +
        `Under the **EU Carbon Border Adjustment Mechanism (Regulation EU 2023/956)**, cross-border carbon tariffs apply to imported ${metal}, steel, and aluminum entering the European single market:\n\n` +
        `- **Estimated CBAM Tariff:** **~$124.50 / tonne** based on an average EU ETS carbon allowance price of ~€85/t CO₂e.\n` +
        `- **Compliance Mandate:** Requires verified primary data reporting under Annex IV (A1-A3 Cradle-to-Gate emissions).\n` +
        `- **Financial Risk Mitigation:**\n` +
        `  1. **Direct Decarbonization:** Lowering specific emissions from ${co2Tonnes} to <8.0 t CO₂e/t directly exempts your shipments from proportional border surcharges.\n` +
        `  2. **Green Power Guarantees of Origin (GoO):** Verified renewable grid contracts count as Scope 2 zero-deductions under CBAM.\n` +
        `  3. **Carbon Credit Offsets:** Yield potential of up to +$48.00/t through verified Voluntary Carbon Standard (VCS) mechanisms.`,
      suggestedActions: [
        { label: 'Review CBAM in Dashboard', section: 'dashboard' },
        { label: 'Generate Compliance Dossier', section: 'reports' }
      ]
    };
  }

  // 3. Decarbonization Pathways & Scenarios
  if (query.includes('scenario') || query.includes('reduce') || query.includes('reduction') || query.includes('mitigat') || query.includes('decarboniz') || query.includes('clean')) {
    return {
      reply: `### ⚡ Decarbonization Strategies for ${metal}\n\n` +
        `Here are the most impactful levers to transition this plant toward Net-Zero:\n\n` +
        `| Strategy Levers | Typical CO₂ Reduction | Payback Period | Feasibility |\n` +
        `| :--- | :---: | :---: | :---: |\n` +
        `| **100% Renewable PPA Mix** | **-45% to -65%** | 8 - 14 mo | High (Grid Contract) |\n` +
        `| **EAF Furnace Electrification** | **-32% to -40%** | 18 - 24 mo | Medium (CAPEX) |\n` +
        `| **Green Hydrogen Direct Reduction** | **-75% to -90%** | 36+ mo | Long-term Transition |\n` +
        `| **High-Grade Beneficiation** | **-12% to -18%** | Immediate | High (Operational) |\n\n` +
        `You can immediately simulate these technology switches in the **Decarbonization Scenario Simulator** to inspect adjusted KPIs and breakeven payback periods.`,
      suggestedActions: [
        { label: 'Launch Scenario Simulator', section: 'scenarios' },
        { label: 'Adjust Facility Inputs', section: 'calculator' }
      ]
    };
  }

  // 4. LCIA, ISO 14040/44, ReCiPe 2016 Methodologies
  if (query.includes('lcia') || query.includes('recipe') || query.includes('aware') || query.includes('iso') || query.includes('method') || query.includes('water') || query.includes('acidification')) {
    return {
      reply: `### 🔬 ISO 14040/44 & ReCiPe 2016 LCIA Methodology\n\n` +
        `ECOMINE computes Life Cycle Impact Assessment (LCIA) conforming to ISO 14044 and ReCiPe 2016 (Hierarchist Perspective):\n\n` +
        `**Key Midpoint Indicators:**\n` +
        `- **Climate Change (GWP100):** Characterized via IPCC AR6 GWP factors (kg CO₂-eq).\n` +
        `- **Water Scarcity Footprint:** Calculated via the **UNEP-SETAC AWARE metric** (${waterL} L/t adjusted by regional basin stress factor 2.8x).\n` +
        `- **Terrestrial Acidification:** Characterized via atmospheric SO₂-equivalents from furnace fossil fuel flue gases.\n` +
        `- **Mineral Depletion:** Quantified in kg Fe-equivalent crustal scarcity.\n\n` +
        `**Endpoint Damage Categories:**\n` +
        `- **Human Health (DALY):** Disability-Adjusted Life Years from particulate matter PM2.5 and ozone.\n` +
        `- **Ecosystem Quality (species·yr):** Terrestrial and aquatic biodiversity preservation index.\n` +
        `- **Resource Scarcity (USD):** Future extra extraction costs caused by ore depletion.`,
      suggestedActions: [
        { label: 'View Full LCIA in Calculator', section: 'calculator' },
        { label: 'Audit Compliance Dossier', section: 'reports' }
      ]
    };
  }

  // 5. Batch CSV Upload & Plant Ingestion
  if (query.includes('csv') || query.includes('batch') || query.includes('upload') || query.includes('dataset') || query.includes('data')) {
    return {
      reply: `### 📂 Batch CSV Dataset Ingestion\n\n` +
        `ECOMINE supports high-throughput batch processing up to 100MB files with real-time stream aggregation:\n\n` +
        `- **Accepted Columns:** \`metalType\`, \`productionRoute\`, \`oreGrade\`, \`electricity_kWh\`, \`thermalEnergy_GJ\`, \`renewablesPct\`, \`waterConsumption_L\`, \`transportDistance_km\`, \`recycledContentPct\`.\n` +
        `- **Processing:** Each facility row is characterized across all 9 LCIA midpoints and 3 ReCiPe endpoints.\n` +
        `- **Actions:** Download characterized LCIA CSV reports or load any plant row directly into the live Calculator for deep exploration.`,
      suggestedActions: [
        { label: 'Go to Batch CSV Upload', section: 'csv-upload' }
      ]
    };
  }

  // 6. Circularity & Recycling
  if (query.includes('circular') || query.includes('recycle') || query.includes('scrap') || query.includes('mci')) {
    return {
      reply: `### ♻️ Material Circularity Index (MCI)\n\n` +
        `Your plant currently achieves a **Material Circularity Index of ${circularity}%** (Ellen MacArthur Foundation methodology):\n\n` +
        `- **Virgin Feed vs Secondary Scrap:** Primary virgin refining consumes ~56.8 GJ/t, whereas closed-loop recycling requires only ~5.5 GJ/t (a **90% energy saving**).\n` +
        `- **Slag & Tailings Valorization:** Neutralizing red mud / slag into cementitious aggregates improves overall circularity score beyond 92%.\n` +
        `- **Recommended Target:** Elevate scrap charge ratio to 35% in your smelting charge to yield immediate Scope 1 and CBAM savings.`,
      suggestedActions: [
        { label: 'Simulate High-Scrap Route', section: 'scenarios' }
      ]
    };
  }

  // Default intelligent assistant response
  return {
    reply: `### 🌿 ECOMINE AI Sustainability Copilot\n\n` +
      `I am monitoring your active industrial plant: **${metal} (${route})** with **${co2Tonnes} t CO₂e/t** baseline emissions.\n\n` +
      `Here is what I can assist you with right now:\n` +
      `- **Analyze Carbon Hotspots:** Pinpoint electrolytic, thermal, and logistics emission drivers.\n` +
      `- **Simulate Decarbonization:** Model renewable power PPAs, furnace electrification, and grade shifts.\n` +
      `- **EU CBAM & ESG Audits:** Calculate export carbon tariffs and generate ISO 14040/44 audit dossiers.\n` +
      `- **LCIA Midpoints & Endpoints:** ReCiPe 2016, AWARE water scarcity, and DALY damage metrics.\n\n` +
      `*What specific sustainability or metallurgical challenge would you like to investigate?*`,
    suggestedActions: [
      { label: 'Analyze Carbon Hotspots', section: 'analytics' },
      { label: 'Simulate Decarbonization Scenarios', section: 'scenarios' },
      { label: 'Open LCA Calculator', section: 'calculator' }
    ]
  };
};

/**
 * Calibrated Algorithmic LCA Decarbonization Suggestion Generator
 */
const generateAlgorithmicSuggestions = (assessment = {}) => {
  const metal = (assessment.metalType || 'steel').toUpperCase();
  const route = (assessment.productionRoute || 'primary').toUpperCase();
  const company = assessment.companyName || 'Tata Steel Limited';
  const plant = assessment.plantName || 'Kalinganagar Integrated Complex';
  const co2_kg = assessment.results?.inventory?.totals?.co2_kg ?? 2022;
  const co2_t = (co2_kg / 1000).toFixed(2);
  const energy_GJ = (assessment.results?.inventory?.totals?.energy_GJ ?? assessment.thermalEnergyGJ ?? 18.2);
  const renewable_pct = assessment.renewableSharePct ?? 15;
  const water_L = assessment.results?.inventory?.totals?.water_L ?? assessment.waterIntakeL ?? 5200;
  const recycled_pct = assessment.recycledContentPct ?? 10;
  const cbam_cost = assessment.results?.financials?.per_tonne_USD?.cbam_cost ?? 98.40;
  const capacity = assessment.productionCapacity || 500000;

  const hotspots = [
    {
      area: route === 'PRIMARY' ? 'Pyrometallurgical Smelting & Calcination' : 'Furnace Melting & Electrode Wear',
      impact: 'Critical',
      description: `Accounts for ~${route === 'PRIMARY' ? '78–84%' : '65–72%'} of Scope 1 direct carbon footprint (${(co2_t * 0.72).toFixed(2)} t CO₂e/t).`
    },
    {
      area: `Regional Grid Power Mix (${assessment.location || 'Odisha'} CEA Baseline)`,
      impact: renewable_pct < 40 ? 'High' : 'Moderate',
      description: `Captive/grid electricity intensity (${assessment.electricityKwh || 480} kWh/t) at only ${renewable_pct}% renewable share.`
    },
    {
      area: 'Raw Material Extraction & Inbound Freight',
      impact: 'Moderate',
      description: `Inbound ${assessment.transportMode || 'rail'} transit over ${assessment.transportDistanceKm || 180} km haulage corridor.`
    }
  ];

  const suggestions = [
    {
      id: 'sug-1',
      title: 'Dedicated Clean Energy PPA (Solar/Wind Hybrid)',
      priority: 'HIGH PRIORITY',
      category: 'Clean Energy',
      message: `Procure a round-the-clock renewable Power Purchase Agreement (PPA) to elevate green power from ${renewable_pct}% to 80%, neutralizing captive coal emission factors.`,
      estimatedAbatement: `-${Math.min(35, Math.max(15, (85 - renewable_pct) * 0.35)).toFixed(1)}% Scope 2 CO₂e`,
      financialImpact: `Avoid up to $${(cbam_cost * 0.32).toFixed(2)}/t in EU CBAM border duty penalties (~₹${((capacity * cbam_cost * 0.32 * 83) / 10000000).toFixed(1)} Cr/year).`,
      actionRoute: 'scenarios'
    },
    {
      id: 'sug-2',
      title: 'Secondary Circular Scrap Blend Optimization',
      priority: 'CIRCULAR LEVER',
      category: 'Circular Feedstock',
      message: `Increase recycled scrap input ratio from ${recycled_pct}% to ${Math.min(50, recycled_pct + 25)}%. Pre-sorted secondary scrap minimizes primary bauxite/ore reduction enthalpy.`,
      estimatedAbatement: `-${((Math.min(50, recycled_pct + 25) - recycled_pct) * 0.75).toFixed(1)}% Lifecycle GWP`,
      financialImpact: `Reduces thermal energy demand by ${(energy_GJ * 0.22).toFixed(1)} GJ/t, saving captive fuel operating costs.`,
      actionRoute: 'scenarios'
    },
    {
      id: 'sug-3',
      title: 'Flue Gas Waste Heat Recovery (ORC Turbines)',
      priority: 'ENERGY EFFICIENCY',
      category: 'Waste Heat Recovery',
      message: `Deploy organic Rankine cycle (ORC) or recuperator heat exchangers on furnace off-gas stacks (temperatures > 420°C) to pre-heat combustion air.`,
      estimatedAbatement: '-7.2% Thermal Fuel CO₂e',
      financialImpact: `Saves an estimated ₹${((capacity * 1.8 * 620) / 10000000).toFixed(1)} Cr in annual coal/coke fuel expenditure.`,
      actionRoute: 'calculator'
    },
    {
      id: 'sug-4',
      title: 'Zero Liquid Discharge (ZLD) Effluent Closed-Loop',
      priority: 'AWARE WATER COMPLIANCE',
      category: 'Water Conservation',
      message: `Implement reverse-osmosis recycling on wet scrubbers and cooling towers to lower intake from ${water_L.toLocaleString()} L/t to < 1,500 L/t under UNEP AWARE guidelines.`,
      estimatedAbatement: '-68% Freshwater Scarcity Footprint',
      financialImpact: 'Assures 100% compliance with SEBI BRSR Principle 6 mandatory water stewardship disclosures.',
      actionRoute: 'reports'
    }
  ];

  return {
    summary: `${company} (${plant}) operates a ${route} ${metal} asset with baseline emissions of ${co2_t} t CO₂e/t. Immediate decarbonization priority centers on shifting the ${renewable_pct}% renewable PPA to 80% and expanding scrap blend ratios to reduce EU CBAM exposure.`,
    hotspots,
    suggestions,
    regulatoryCompliance: {
      euCbamRisk: `Current EU CBAM liability estimated at $${cbam_cost}/t. Implementing renewable PPAs directly mitigates 30–45% of border carbon tariff charges.`,
      sebiBrsrAdvice: 'Scope 1 direct pyrometallurgical emissions and cooling water withdrawals represent key KPI disclosures under SEBI BRSR Core.'
    }
  };
};

/**
 * Handle POST /api/chat/suggestions
 * Analyzes active facility LCA data using Gemini API with intelligent algorithmic fallback
 */
exports.getSuggestions = async (req, res) => {
  try {
    const { assessment, geminiApiKey, focusArea = 'all' } = req.body;

    if (!assessment) {
      return res.status(400).json({ error: 'Assessment data is required for AI analysis' });
    }

    const apiKey = geminiApiKey || req.headers['x-gemini-api-key'] || process.env.GEMINI_API_KEY;

    if (apiKey) {
      try {
        const systemPrompt = `You are the Lead Environmental Metallurgist & Decarbonization AI for ECOMINE, an enterprise platform specialized in ISO 14040/14044 Life Cycle Assessment, EU CBAM (Regulation EU 2023/956 Annex IV), and SEBI BRSR Core.
Analyze the provided metallurgical facility LCA telemetry and formulate high-ROI decarbonization levers, energy efficiencies, circular scrap optimizations, and regulatory cost savings.

CRITICAL REQUIREMENT: Return ONLY a valid JSON object (no markdown surrounding, no explanation before or after) with this exact structure:
{
  "summary": "2-3 sentence executive synthesis of the plant's metrology and primary decarbonization pathways",
  "hotspots": [
    { "area": "Name of hotspot", "impact": "High / Critical / Moderate", "description": "Specific driver in this dataset" }
  ],
  "suggestions": [
    {
      "id": "sug-1",
      "title": "Clear action title",
      "priority": "HIGH PRIORITY",
      "category": "Clean Energy / Process Electrification / Circular Scrap / Waste Heat Recovery / Logistics",
      "message": "Detailed technical recommendation with specific numbers, equipment, or process change.",
      "estimatedAbatement": "-XX.X% CO2e",
      "financialImpact": "Quantified dollar or rupee savings (e.g. CBAM avoidance or fuel savings)",
      "actionRoute": "scenarios"
    }
  ],
  "regulatoryCompliance": {
    "euCbamRisk": "Specific CBAM risk guidance for this product",
    "sebiBrsrAdvice": "Actionable Principle 6 disclosure advice"
  }
}`;

        const inputTelemetry = JSON.stringify({
          companyName: assessment.companyName,
          plantName: assessment.plantName,
          metalType: assessment.metalType,
          productionRoute: assessment.productionRoute,
          annualCapacityTonnes: assessment.productionCapacity,
          locationGridZone: assessment.location,
          inboundTransport: {
            mode: assessment.transportMode,
            distanceKm: assessment.transportDistanceKm
          },
          energyAndUtilities: {
            electricityKwhPerTonne: assessment.electricityKwh,
            thermalEnergyGjPerTonne: assessment.thermalEnergyGJ,
            renewableSharePct: assessment.renewableSharePct,
            freshwaterLitersPerTonne: assessment.waterIntakeL
          },
          circularity: {
            recycledContentPct: assessment.recycledContentPct,
            recycleRateEOLPct: assessment.recycleRateEOL,
            productLifespanYrs: assessment.productLifeYrs,
            mciScore: assessment.results?.circularity?.MCI
          },
          lciaResults: {
            gwp100TotalKgCo2e: assessment.results?.inventory?.totals?.co2_kg,
            energyGj: assessment.results?.inventory?.totals?.energy_GJ,
            cbamCostPerTonneUSD: assessment.results?.financials?.per_tonne_USD?.cbam_cost
          },
          focusArea
        }, null, 2);

        const rawResponse = await queryGeminiAPI(apiKey, inputTelemetry, systemPrompt, 2000);
        const parsed = cleanJSONString(rawResponse);

        if (parsed && Array.isArray(parsed.suggestions) && parsed.suggestions.length > 0) {
          return res.json({
            success: true,
            source: 'gemini-1.5-flash',
            summary: parsed.summary,
            hotspots: parsed.hotspots || [],
            suggestions: parsed.suggestions,
            regulatoryCompliance: parsed.regulatoryCompliance || {},
            timestamp: new Date().toISOString()
          });
        }
      } catch (geminiError) {
        console.warn('Gemini suggestions failed, utilizing algorithmic expert fallback:', geminiError.message);
      }
    }

    // Fallback: Algorithmic expert LCA engine
    const algorithmic = generateAlgorithmicSuggestions(assessment);
    return res.json({
      success: true,
      source: 'ecomine-expert-engine',
      summary: algorithmic.summary,
      hotspots: algorithmic.hotspots,
      suggestions: algorithmic.suggestions,
      regulatoryCompliance: algorithmic.regulatoryCompliance,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Suggestions controller error:', error);
    res.status(500).json({ error: 'Failed to generate AI suggestions' });
  }
};

/**
 * Handle POST /api/chat/validate-key
 * Tests whether a user-supplied Gemini API key works
 */
exports.validateGeminiKey = async (req, res) => {
  try {
    const apiKey = req.body.apiKey || req.query.apiKey || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(400).json({ valid: false, error: 'API key is required' });
    }

    const testPrompt = 'Respond with "OK"';
    const testInstruction = 'You are an API health responder.';
    const reply = await queryGeminiAPI(apiKey, testPrompt, testInstruction, 10);
    return res.json({ valid: true, model: 'gemini-1.5-flash', reply: reply.trim() });
  } catch (error) {
    return res.status(400).json({ valid: false, error: error.message || 'Invalid Gemini API key' });
  }
};

/**
 * Handle POST /api/chat/message
 */
exports.sendMessage = async (req, res) => {
  try {
    const { message, context = {}, history = [], geminiApiKey } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message text is required' });
    }

    const apiKey = geminiApiKey || req.headers['x-gemini-api-key'] || process.env.GEMINI_API_KEY;

    // If Gemini API Key exists, try asking Gemini first
    if (apiKey) {
      try {
        const systemInstruction = 
          `You are ECOMINE AI Sustainability Copilot, an elite metallurgist and ISO 14040/14044 Life Cycle Assessment (LCA) expert. ` +
          `Current plant context: Metal=${context.metalType || 'Aluminum'}, Route=${context.productionRoute || 'Primary'}, ` +
          `Location=${context.location || 'India'}, Baseline CO2=${context.co2_kg ? (context.co2_kg/1000).toFixed(2) : 14.25} t CO2/t, ` +
          `Energy=${context.energy_GJ || 56.8} GJ/t, Water=${context.water_L || 820} L/t, Circularity=${context.circularity ? (context.circularity*100).toFixed(1) : 85}%, ` +
          `Active Scenario=${context.activeScenarioName || 'Baseline'}. ` +
          `Provide concise, highly authoritative, actionable answers formatted in Markdown with bullets, bold metrics, and concrete steps.`;

        const geminiReply = await queryGeminiAPI(apiKey, message, systemInstruction);
        return res.json({
          reply: geminiReply,
          source: 'gemini-1.5-flash',
          suggestedActions: [
            { label: 'Simulate in Scenarios', section: 'scenarios' },
            { label: 'View Executive Dashboard', section: 'dashboard' }
          ]
        });
      } catch (geminiErr) {
        console.warn('Gemini API call failed, falling back to LCA Expert Engine:', geminiErr.message);
      }
    }

    // Expert LCA Engine Fallback
    const result = generateExpertLCAResponse(message, context);
    return res.json({
      reply: result.reply,
      source: 'ecomine-expert-engine',
      suggestedActions: result.suggestedActions
    });
  } catch (error) {
    console.error('Chat controller error:', error);
    res.status(500).json({ error: 'Internal server error processing AI chat message' });
  }
};
