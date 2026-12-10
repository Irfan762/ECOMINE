import React, { useState, useContext, useEffect } from 'react';
import { AppContext } from '../context/AppContext';
import { scenarioService } from '../services/assessmentService';
import { 
  TargetIcon, 
  TrashIcon, 
  SparklesIcon
} from './Icons';
import './Scenarios.css';

const SCENARIO_TEMPLATES = [
  {
    name: '100% Dedicated Renewable PPA Mix',
    badge: 'Solar & Wind PPA',
    oreGrade: 58.5,
    energyMix: 'renewable_heavy',
    processingRoute: 'eaf'
  },
  {
    name: 'High-Grade Hydromet Beneficiation',
    badge: 'Low-Thermal Leaching',
    oreGrade: 62.0,
    energyMix: 'mixed_grid',
    processingRoute: 'hydrometallurgy'
  },
  {
    name: 'Hybrid Low-Carbon Flash Route',
    badge: 'Hydrogen Enriched',
    oreGrade: 55.0,
    energyMix: 'mixed_grid',
    processingRoute: 'hybrid'
  }
];

const Scenarios = ({ onNavigate }) => {
  const { currentAssessment, setCurrentAssessment, scenarios, setScenarios, showNotification } = useContext(AppContext);
  const [formData, setFormData] = useState({
    name: '',
    oreGrade: 58.5,
    energyMix: 'renewable_heavy',
    processingRoute: 'eaf'
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchScenarios();
  }, [currentAssessment]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchScenarios = async () => {
    if (!currentAssessment) return;
    try {
      const response = await scenarioService.getScenarios();
      setScenarios(response.data);
    } catch (error) {
      console.error('Failed to fetch scenarios:', error);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: isNaN(value) ? value : parseFloat(value)
    }));
  };

  const applyTemplate = (tpl) => {
    setFormData({
      name: tpl.name,
      oreGrade: tpl.oreGrade,
      energyMix: tpl.energyMix,
      processingRoute: tpl.processingRoute
    });
    showNotification(`Loaded scenario template: ${tpl.name}`);
  };

  const handleApplyScenarioToDashboard = (sc) => {
    if (setCurrentAssessment && currentAssessment) {
      const modeledCo2Kg = (sc.results?.co2 ?? 12.5) * 1000;
      const modeledEnergyGJ = sc.results?.energy ?? 14.5;
      const modeledWaterL = sc.results?.water ?? 900;
      const modeledCircularity = (sc.results?.circularity ?? 85) / 100;

      setCurrentAssessment({
        ...currentAssessment,
        activeScenarioName: sc.name,
        results: {
          ...currentAssessment.results,
          inventory: {
            ...currentAssessment.results?.inventory,
            totals: {
              ...currentAssessment.results?.inventory?.totals,
              co2_kg: modeledCo2Kg,
              energy_GJ: modeledEnergyGJ,
              water_L: modeledWaterL
            }
          },
          circularity: {
            ...currentAssessment.results?.circularity,
            MCI: modeledCircularity
          }
        }
      });
    }

    showNotification(`Adopted "${sc.name}"! Telemetry loaded into Executive Dashboard.`, 'success');
    setTimeout(() => {
      if (onNavigate) onNavigate('dashboard');
    }, 400);
  };

  const handleAddScenario = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    
    try {
      const mixMultiplier = formData.energyMix === 'renewable_heavy' ? 0.62 : formData.energyMix === 'mixed_grid' ? 0.85 : 1.15;
      const routeMultiplier = formData.processingRoute === 'eaf' ? 0.70 : formData.processingRoute === 'hydrometallurgy' ? 0.82 : 0.95;

      const baselineEnergy = currentAssessment?.results?.inventory?.totals?.energy_GJ || 23.7;
      const baselineCO2 = (currentAssessment?.results?.inventory?.totals?.co2_kg || 2022) / 1000;

      const scenario = {
        ...formData,
        assessmentId: currentAssessment?._id,
        parameters: {
          metalType: currentAssessment?.metalType || 'steel',
          oreGrade: formData.oreGrade,
          location: currentAssessment?.location || 'odisha',
          energyMix: formData.energyMix,
          processingRoute: formData.processingRoute
        },
        results: {
          energy: Number((baselineEnergy * mixMultiplier * routeMultiplier).toFixed(1)),
          co2: Number((baselineCO2 * mixMultiplier * (formData.processingRoute === 'eaf' ? 0.55 : 0.85)).toFixed(2)),
          water: Number((3200 + (formData.oreGrade - 50) * 80).toFixed(0)),
          circularity: formData.processingRoute === 'eaf' ? 92 : 82
        }
      };

      const response = await scenarioService.createScenario(scenario);
      const createdScenario = response.data || scenario;
      setScenarios([...scenarios, createdScenario]);

      if (setCurrentAssessment && currentAssessment) {
        const modeledCo2Kg = createdScenario.results.co2 * 1000;
        const modeledEnergyGJ = createdScenario.results.energy;
        const modeledWaterL = createdScenario.results.water;
        const modeledCircularity = (createdScenario.results.circularity || 85) / 100;

        setCurrentAssessment({
          ...currentAssessment,
          activeScenarioName: createdScenario.name || formData.name,
          results: {
            ...currentAssessment.results,
            inventory: {
              ...currentAssessment.results?.inventory,
              totals: {
                ...currentAssessment.results?.inventory?.totals,
                co2_kg: modeledCo2Kg,
                energy_GJ: modeledEnergyGJ,
                water_L: modeledWaterL
              }
            },
            circularity: {
              ...currentAssessment.results?.circularity,
              MCI: modeledCircularity
            }
          }
        });
      }

      showNotification(`Scenario "${createdScenario.name || formData.name}" modeled & adopted!`, 'success');
      
      setFormData({
        name: '',
        oreGrade: 58.5,
        energyMix: 'renewable_heavy',
        processingRoute: 'eaf'
      });

      setTimeout(() => {
        if (onNavigate) onNavigate('dashboard');
      }, 500);
    } catch (error) {
      console.error('Failed to create scenario:', error);
      showNotification('Failed to create scenario', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteScenario = async (id) => {
    try {
      await scenarioService.deleteScenario(id);
      setScenarios(scenarios.filter(s => s._id !== id));
      showNotification('Scenario deleted successfully');
    } catch (error) {
      console.error('Failed to delete scenario:', error);
      showNotification('Failed to delete scenario', 'error');
    }
  };

  const baselineCO2 = currentAssessment?.results?.inventory?.totals?.co2_kg 
    ? (currentAssessment.results.inventory.totals.co2_kg / 1000).toFixed(2)
    : '2.02';
  const baselineEnergy = currentAssessment?.results?.inventory?.totals?.energy_GJ 
    ? currentAssessment.results.inventory.totals.energy_GJ.toFixed(1)
    : '23.7';

  return (
    <div className="enterprise-scenarios">
      {/* ── HEADER BANNER ─────────────────────────────────────────── */}
      <div className="scenarios-header-card enterprise-card">
        <div className="header-meta-left">
          <div className="badge-row">
            <span className="enterprise-badge enterprise-badge-success">
              <TargetIcon width="12" height="12" /> What-If Decarbonization Modeler
            </span>
            <span className="enterprise-badge enterprise-badge-cyan">
              Marginal Abatement Simulator
            </span>
          </div>
          <h1 className="scenarios-page-title">Decarbonization Pathway & Sensitivity Simulator</h1>
          <p className="scenarios-page-desc">
            Simulate the operational, environmental, and financial impacts of switching power PPAs, upgrading ore beneficiation purity, and integrating Electric Arc Furnace (EAF) circular scrap routes.
          </p>
        </div>

        <div className="baseline-chip-box">
          <span className="base-label">Active Plant Baseline</span>
          <div className="base-values">
            <span className="base-co2 tabular-nums">{baselineCO2} t CO₂e</span>
            <span className="base-div">&bull;</span>
            <span className="base-gj tabular-nums">{baselineEnergy} GJ / t</span>
          </div>
        </div>
      </div>

      {/* ── WORKBENCH SPLIT LAYOUT ─────────────────────────────────── */}
      <div className="scenarios-workbench-layout">
        {/* Left Column: Scenario Creator Form */}
        <div className="scenario-config-panel enterprise-card">
          <div className="panel-title-bar">
            <div className="panel-title-titles">
              <h3 className="panel-title-text">Configure Decarbonization Pathway</h3>
              <span className="panel-title-sub">Select intervention levers to forecast emissions delta</span>
            </div>
          </div>

          {/* Quick Templates */}
          <div className="templates-selector">
            <span className="tpl-heading">Quick Pathway Presets:</span>
            <div className="tpl-buttons-grid">
              {SCENARIO_TEMPLATES.map((tpl, i) => (
                <button
                  key={i}
                  type="button"
                  className="tpl-btn"
                  onClick={() => applyTemplate(tpl)}
                >
                  <span className="tpl-name">{tpl.name}</span>
                  <span className="tpl-tag">{tpl.badge}</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleAddScenario} className="scenario-form">
            <div className="scenario-field">
              <label className="field-label">Scenario Name / Label</label>
              <input 
                type="text" 
                name="name" 
                className="enterprise-input" 
                placeholder="e.g., 75% Solar PPA + 40% Scrap Blend"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>

            <div className="scenario-field">
              <label className="field-label">Target Ore Grade Purity (%)</label>
              <input 
                type="number" 
                step="0.5"
                name="oreGrade" 
                className="enterprise-input" 
                value={formData.oreGrade}
                onChange={handleChange}
                required
              />
            </div>

            <div className="scenario-field">
              <label className="field-label">Clean Energy PPA Architecture</label>
              <select 
                name="energyMix" 
                className="enterprise-select" 
                value={formData.energyMix}
                onChange={handleChange}
              >
                <option value="renewable_heavy">100% Round-The-Clock Renewable PPA (Wind + Solar)</option>
                <option value="mixed_grid">Mixed Industrial Grid (50% Thermal / 50% Clean PPA)</option>
                <option value="coal_heavy">Captive Thermal / Standard Industrial Grid</option>
              </select>
            </div>

            <div className="scenario-field">
              <label className="field-label">Metallurgical Smelting Route</label>
              <select 
                name="processingRoute" 
                className="enterprise-select" 
                value={formData.processingRoute}
                onChange={handleChange}
              >
                <option value="eaf">Electric Arc Furnace (EAF Scrap Secondary Smelting)</option>
                <option value="hydrometallurgy">Hydrometallurgy (Ambient Leaching & Electrowinning)</option>
                <option value="hybrid">Hydrogen Direct Reduced Iron (H₂-DRI) Hybrid</option>
                <option value="pyrometallurgy">Conventional Pyrometallurgical Blast Furnace</option>
              </select>
            </div>

            <button 
              type="submit" 
              className="btn-enterprise btn-enterprise-primary btn-submit-scenario"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span className="spinning-indicator"></span>
                  <span>Compiling Decarbonization Scenario...</span>
                </>
              ) : (
                <>
                  <SparklesIcon width="15" height="15" />
                  <span>Execute & Apply Scenario</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right Column: Comparative Scenarios Roster */}
        <div className="scenarios-roster-column">
          <div className="roster-header-bar">
            <h3 className="roster-title">Simulated Pathways Roster</h3>
            <span className="roster-count">{scenarios.length} Pathways Modeled</span>
          </div>

          <div className="scenarios-cards-list">
            {scenarios.length > 0 ? (
              scenarios.map((sc, idx) => {
                const scCo2 = sc.results?.co2 || 1.15;
                const scEnergy = sc.results?.energy || 14.2;
                const co2SavedPct = (((baselineCO2 - scCo2) / baselineCO2) * 100).toFixed(1);
                const isPositive = co2SavedPct > 0;

                return (
                  <div key={sc._id || idx} className="scenario-card enterprise-card">
                    <div className="sc-top-bar">
                      <div className="sc-title-group">
                        <span className="sc-badge">PATHWAY {idx + 1}</span>
                        <h4 className="sc-name">{sc.name}</h4>
                      </div>

                      <button 
                        type="button" 
                        className="btn-delete-sc"
                        onClick={() => handleDeleteScenario(sc._id)}
                        title="Delete Scenario"
                      >
                        <TrashIcon width="14" height="14" />
                      </button>
                    </div>

                    <div className="sc-metrics-grid">
                      <div className="sc-metric-box">
                        <span className="metric-label">Modeled GWP100</span>
                        <span className="metric-value tabular-nums">{scCo2} <span className="unit">t CO₂e</span></span>
                      </div>

                      <div className="sc-metric-box">
                        <span className="metric-label">Specific Energy</span>
                        <span className="metric-value tabular-nums">{scEnergy} <span className="unit">GJ/t</span></span>
                      </div>

                      <div className="sc-metric-box highlight">
                        <span className="metric-label">Abatement Delta</span>
                        <span className={`metric-delta tabular-nums ${isPositive ? 'green' : 'red'}`}>
                          {isPositive ? `-${co2SavedPct}%` : `+${Math.abs(co2SavedPct)}%`}
                        </span>
                      </div>

                      <div className="sc-metric-box">
                        <span className="metric-label">Circularity MCI</span>
                        <span className="metric-value tabular-nums">{sc.results?.circularity || 85}%</span>
                      </div>
                    </div>

                    <div className="sc-card-footer">
                      <span className="sc-details-chip">
                        Route: <strong>{sc.parameters?.processingRoute?.toUpperCase() || 'EAF'}</strong> &bull; Ore: <strong>{sc.parameters?.oreGrade || 58.5}%</strong>
                      </span>

                      <button 
                        type="button" 
                        className="btn-enterprise btn-enterprise-secondary btn-sm"
                        onClick={() => handleApplyScenarioToDashboard(sc)}
                      >
                        <span>Adopt as Active Plant</span> &rarr;
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="empty-scenarios-card enterprise-card">
                <TargetIcon width="36" height="36" className="empty-icon" />
                <h4 className="empty-title">No Scenarios Modeled Yet</h4>
                <p className="empty-sub">
                  Select a preset template or configure decarbonization levers on the left to simulate emissions reductions and financial CBAM duty savings.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Scenarios;
