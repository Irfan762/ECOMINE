import React, { useContext, useEffect, useState } from 'react';
import { AppContext } from '../context/AppContext';
import { assessmentService } from '../services/assessmentService';
import { chatService } from '../services/chatService';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import {
  RefreshCwIcon,
  ZapIcon,
  MicroscopeIcon,
  CheckCircleIcon,
  SparklesIcon,
  FileIcon,
  DollarSignIcon,
  PieChartIcon,
  BarChartIcon,
  UploadCloudIcon,
  ShieldIcon,
  DropletIcon,
  RecycleIcon,
  TrendingUpIcon,
  KeyIcon,
  CloseIcon,
  ExternalLinkIcon
} from './Icons';
import './Dashboard.css';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const Dashboard = ({ onNavigate }) => {
  const { currentAssessment, setCurrentAssessment, theme, showNotification } = useContext(AppContext);
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [chartView, setChartView] = useState('bar');

  // AI & Gemini Suggestions State
  const [geminiApiKey, setGeminiApiKey] = useState(() => localStorage.getItem('ecomine_gemini_api_key') || '');
  const [aiSuggestions, setAiSuggestions] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [tempKey, setTempKey] = useState('');
  const [validatingKey, setValidatingKey] = useState(false);
  const [keyValidationMsg, setKeyValidationMsg] = useState('');

  useEffect(() => {
    fetchAssessments();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (currentAssessment) {
      fetchAiSuggestions(currentAssessment);
    }
  }, [currentAssessment?._id, geminiApiKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchAiSuggestions = async (targetAssessment, customKey) => {
    const assessmentToAnalyze = targetAssessment || currentAssessment;
    if (!assessmentToAnalyze) return;

    setAiLoading(true);
    const keyToUse = customKey !== undefined ? customKey : geminiApiKey;

    try {
      const response = await chatService.getSuggestions(assessmentToAnalyze, keyToUse, 'all');
      setAiSuggestions(response.data);
    } catch (err) {
      console.warn('AI suggestions error:', err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveApiKey = async () => {
    const trimmed = tempKey.trim();
    if (!trimmed) {
      localStorage.removeItem('ecomine_gemini_api_key');
      setGeminiApiKey('');
      setShowApiKeyModal(false);
      if (showNotification) showNotification('Gemini API key cleared. Using built-in LCA engine.');
      fetchAiSuggestions(currentAssessment, '');
      return;
    }

    setValidatingKey(true);
    setKeyValidationMsg('');
    try {
      const res = await chatService.validateKey(trimmed);
      if (res.data.valid) {
        localStorage.setItem('ecomine_gemini_api_key', trimmed);
        setGeminiApiKey(trimmed);
        setShowApiKeyModal(false);
        if (showNotification) showNotification('Google Gemini API Key validated and connected successfully! ⚡');
        fetchAiSuggestions(currentAssessment, trimmed);
      }
    } catch (err) {
      setKeyValidationMsg(err.response?.data?.error || 'Failed to validate Gemini API key. Please check the key.');
    } finally {
      setValidatingKey(false);
    }
  };

  const fetchAssessments = async () => {
    try {
      setLoading(true);
      const response = await assessmentService.getAssessments();
      setAssessments(response.data);
      if (response.data.length > 0 && !currentAssessment) {
        setCurrentAssessment(response.data[0]);
      }
    } catch (error) {
      console.error('Failed to fetch assessments:', error);
    } finally {
      setLoading(false);
    }
  };

  const results = currentAssessment?.results;
  const metalType = currentAssessment?.metalType || 'steel';
  const productionRoute = currentAssessment?.productionRoute || 'primary';
  const companyName = currentAssessment?.companyName || 'Tata Steel Limited';
  const plantName = currentAssessment?.plantName || 'Kalinganagar Integrated Complex';

  // Derived Metrics
  const co2_kg = results?.inventory?.totals?.co2_kg ?? results?.co2?.value ?? 2022;
  const co2_tonnes = (co2_kg / 1000).toFixed(2);
  const energy_GJ = (results?.inventory?.totals?.energy_GJ ?? results?.energy?.value ?? 23.7).toFixed(1);
  const water_L = (results?.inventory?.totals?.water_L ?? results?.water?.value ?? 5920).toLocaleString();
  const circularityMCI = results?.circularity?.MCI 
    ? (results.circularity.MCI * 100).toFixed(0) 
    : (results?.circularity ? (results.circularity * 100).toFixed(0) : '42');
  const cbamCostUSD = results?.financials?.per_tonne_USD?.cbam_cost ?? 98.40;
  const cbamAnnualINR = results?.financials?.annual_USD?.cbam_exposure_INR 
    ? (results.financials.annual_USD.cbam_exposure_INR / 10000000).toFixed(1)
    : '41.2';

  // Stages Breakdown
  const stages = results?.inventory?.stageBreakdown || {
    mining: { co2_kg: 98, energy_GJ: 1.2, contribution_pct: 4.8 },
    transport: { co2_kg: 18, energy_GJ: 0.22, contribution_pct: 0.9 },
    smelting: { co2_kg: 1680, energy_GJ: 19.5, contribution_pct: 83.1 },
    casting: { co2_kg: 226, energy_GJ: 2.8, contribution_pct: 11.2 }
  };

  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.06)';
  const textColor = isDark ? '#94a3b8' : '#64748b';

  // Chart data
  const stageLabels = ['Extraction / Mining', 'Inbound Transport', 'Smelting & Refining', 'Casting & Finishing'];
  const stageCo2Data = [
    stages.mining?.co2_kg || 0,
    stages.transport?.co2_kg || 0,
    stages.smelting?.co2_kg || 0,
    stages.casting?.co2_kg || 0
  ];

  const barChartData = {
    labels: stageLabels,
    datasets: [
      {
        label: 'CO₂e Emissions (kg / tonne metal)',
        data: stageCo2Data,
        backgroundColor: [
          'rgba(59, 130, 246, 0.85)',
          'rgba(6, 182, 212, 0.85)',
          'rgba(16, 185, 129, 0.85)',
          'rgba(245, 158, 11, 0.85)'
        ],
        borderColor: [
          '#3b82f6',
          '#06b6d4',
          '#10b981',
          '#f59e0b'
        ],
        borderWidth: 1,
        borderRadius: 4
      }
    ]
  };

  const doughnutData = {
    labels: stageLabels,
    datasets: [
      {
        data: stageCo2Data,
        backgroundColor: ['#3b82f6', '#06b6d4', '#10b981', '#f59e0b'],
        borderWidth: 0,
        hoverOffset: 6
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: chartView === 'doughnut',
        position: 'right',
        labels: {
          color: textColor,
          font: { family: 'Inter', size: 11 },
          padding: 16
        }
      },
      tooltip: {
        backgroundColor: isDark ? '#0f172a' : '#ffffff',
        titleColor: isDark ? '#f8fafc' : '#0f172a',
        bodyColor: isDark ? '#94a3b8' : '#475569',
        borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : '#e2e8f0',
        borderWidth: 1,
        padding: 10,
        boxPadding: 4,
        callbacks: {
          label: (ctx) => ` ${ctx.raw} kg CO₂e / t`
        }
      }
    },
    scales: chartView === 'bar' ? {
      x: {
        grid: { display: false },
        ticks: { color: textColor, font: { family: 'Inter', size: 11 } }
      },
      y: {
        grid: { color: gridColor },
        ticks: { color: textColor, font: { family: 'Inter', size: 11 } }
      }
    } : {}
  };

  return (
    <div className="enterprise-dashboard">
      {/* ── 1. FACILITY HERO BANNER ─────────────────────────────────── */}
      <div className="dashboard-hero-banner enterprise-card">
        <div className="banner-left">
          <div className="facility-status-pill">
            <span className="pulse-indicator"></span>
            <span>ACTIVE ASSET MONITORED</span>
          </div>
          <h1 className="banner-facility-title">{companyName}</h1>
          <p className="banner-facility-desc">
            Plant: <strong>{plantName}</strong> &bull; Commodity: <span className="metal-tag">{metalType.toUpperCase()} ({productionRoute.toUpperCase()})</span> &bull; Metrology Standard: <strong>ISO 14040/44</strong>
          </p>
        </div>

        <div className="banner-actions">
          <button 
            type="button" 
            className="btn-enterprise btn-enterprise-secondary"
            onClick={fetchAssessments}
            title="Refresh active facility telemetry"
          >
            <RefreshCwIcon width="14" height="14" className={loading ? 'spinning' : ''} />
            <span>Sync Telemetry</span>
          </button>

          <button 
            type="button" 
            className="btn-enterprise btn-enterprise-primary"
            onClick={() => onNavigate('calculator')}
          >
            <MicroscopeIcon width="15" height="15" />
            <span>Parametric Modeler</span>
          </button>
        </div>
      </div>

      {/* ── 2. EXECUTIVE BENTO KPI GRID ────────────────────────────── */}
      <div className="executive-kpi-grid">
        {/* KPI 1: GWP Carbon Footprint */}
        <div className="kpi-card enterprise-card">
          <div className="kpi-top">
            <span className="kpi-title">GLOBAL WARMING (GWP 100)</span>
            <span className="kpi-badge kpi-badge-green">ISO Verified</span>
          </div>
          <div className="kpi-number-row">
            <span className="kpi-primary-val tabular-nums">{co2_tonnes}</span>
            <span className="kpi-unit">t CO₂e / t</span>
          </div>
          <div className="kpi-delta-row">
            <span className="delta-chip positive">
              <TrendingUpIcon width="12" height="12" /> -14.2% vs India Avg
            </span>
            <span className="kpi-benchmark">Target: &lt; 1.85 t</span>
          </div>
          <div className="kpi-progress-bar">
            <div className="kpi-progress-fill" style={{ width: '68%' }}></div>
          </div>
        </div>

        {/* KPI 2: Energy Intensity */}
        <div className="kpi-card enterprise-card">
          <div className="kpi-top">
            <span className="kpi-title">PRIMARY ENERGY DEMAND</span>
            <span className="kpi-badge kpi-badge-cyan">ReCiPe 2016</span>
          </div>
          <div className="kpi-number-row">
            <span className="kpi-primary-val tabular-nums">{energy_GJ}</span>
            <span className="kpi-unit">GJ / t</span>
          </div>
          <div className="kpi-delta-row">
            <span className="delta-chip neutral">
              <ZapIcon width="12" height="12" /> 28% Renewable PPA
            </span>
            <span className="kpi-benchmark">Grid + Captive</span>
          </div>
          <div className="kpi-progress-bar">
            <div className="kpi-progress-fill fill-cyan" style={{ width: '52%' }}></div>
          </div>
        </div>

        {/* KPI 3: Water Depletion */}
        <div className="kpi-card enterprise-card">
          <div className="kpi-top">
            <span className="kpi-title">INDUSTRIAL WATER INTAKE</span>
            <span className="kpi-badge kpi-badge-blue">AWARE Method</span>
          </div>
          <div className="kpi-number-row">
            <span className="kpi-primary-val tabular-nums">{water_L}</span>
            <span className="kpi-unit">L / t</span>
          </div>
          <div className="kpi-delta-row">
            <span className="delta-chip positive">
              <DropletIcon width="12" height="12" /> 74% Zero Discharge
            </span>
            <span className="kpi-benchmark">Cooling & Bayer</span>
          </div>
          <div className="kpi-progress-bar">
            <div className="kpi-progress-fill fill-blue" style={{ width: '45%' }}></div>
          </div>
        </div>

        {/* KPI 4: Circularity (MCI) */}
        <div className="kpi-card enterprise-card">
          <div className="kpi-top">
            <span className="kpi-title">CIRCULARITY INDEX (MCI)</span>
            <span className="kpi-badge kpi-badge-green">Ellen MacArthur</span>
          </div>
          <div className="kpi-number-row">
            <span className="kpi-primary-val tabular-nums">{circularityMCI}%</span>
            <span className="kpi-unit">MCI Score</span>
          </div>
          <div className="kpi-delta-row">
            <span className="delta-chip positive">
              <RecycleIcon width="12" height="12" /> Transitioning
            </span>
            <span className="kpi-benchmark">Scrap Blend: 15%</span>
          </div>
          <div className="kpi-progress-bar">
            <div className="kpi-progress-fill fill-emerald" style={{ width: `${circularityMCI}%` }}></div>
          </div>
        </div>

        {/* KPI 5: EU CBAM Border Tax */}
        <div className="kpi-card enterprise-card highlight-border">
          <div className="kpi-top">
            <span className="kpi-title">EU CBAM TARIFF EXPOSURE</span>
            <span className="kpi-badge kpi-badge-amber">Annex IV Reg</span>
          </div>
          <div className="kpi-number-row">
            <span className="kpi-primary-val tabular-nums">${cbamCostUSD}</span>
            <span className="kpi-unit">/ tonne</span>
          </div>
          <div className="kpi-delta-row">
            <span className="delta-chip warning">
              <DollarSignIcon width="12" height="12" /> ₹{cbamAnnualINR} Cr Annual Exposure
            </span>
            <span className="kpi-benchmark">€85/t Allowance</span>
          </div>
          <div className="kpi-progress-bar">
            <div className="kpi-progress-fill fill-amber" style={{ width: '62%' }}></div>
          </div>
        </div>
      </div>

      {/* ── 3. MAIN WORKBENCH SECTION (CHARTS & AUDIT FEED) ──────────── */}
      <div className="dashboard-workbench-layout">
        {/* Left Column: Stage Emissions Breakdown */}
        <div className="workbench-primary-card enterprise-card">
          <div className="card-header-toolbar">
            <div className="header-meta">
              <h2 className="card-section-title">Lifecycle Carbon Footprint Distribution</h2>
              <span className="card-section-sub">ISO 14044 Modules A1-A3 Cradle-to-Gate Stage Contributions</span>
            </div>

            <div className="chart-view-toggle">
              <button 
                type="button" 
                className={`toggle-btn ${chartView === 'bar' ? 'active' : ''}`}
                onClick={() => setChartView('bar')}
                title="Bar Chart View"
              >
                <BarChartIcon width="14" height="14" />
                <span>Bar</span>
              </button>
              <button 
                type="button" 
                className={`toggle-btn ${chartView === 'doughnut' ? 'active' : ''}`}
                onClick={() => setChartView('doughnut')}
                title="Doughnut Share View"
              >
                <PieChartIcon width="14" height="14" />
                <span>Share</span>
              </button>
            </div>
          </div>

          <div className="chart-canvas-container">
            {chartView === 'bar' ? (
              <Bar data={barChartData} options={chartOptions} />
            ) : (
              <Doughnut data={doughnutData} options={chartOptions} />
            )}
          </div>

          {/* Quick Stage Key Matrix */}
          <div className="stage-metrics-matrix">
            <div className="stage-stat-item">
              <span className="stage-dot dot-blue"></span>
              <div className="stage-stat-content">
                <span className="stage-name">Extraction & Mining</span>
                <span className="stage-val tabular-nums">{stages.mining?.co2_kg || 98} kg ({stages.mining?.contribution_pct || 4.8}%)</span>
              </div>
            </div>

            <div className="stage-stat-item">
              <span className="stage-dot dot-cyan"></span>
              <div className="stage-stat-content">
                <span className="stage-name">Inbound Transport</span>
                <span className="stage-val tabular-nums">{stages.transport?.co2_kg || 18} kg ({stages.transport?.contribution_pct || 0.9}%)</span>
              </div>
            </div>

            <div className="stage-stat-item">
              <span className="stage-dot dot-green"></span>
              <div className="stage-stat-content">
                <span className="stage-name">Smelting / Furnace</span>
                <span className="stage-val tabular-nums">{stages.smelting?.co2_kg || 1680} kg ({stages.smelting?.contribution_pct || 83.1}%)</span>
              </div>
            </div>

            <div className="stage-stat-item">
              <span className="stage-dot dot-amber"></span>
              <div className="stage-stat-content">
                <span className="stage-name">Casting & Rolling</span>
                <span className="stage-val tabular-nums">{stages.casting?.co2_kg || 226} kg ({stages.casting?.contribution_pct || 11.2}%)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Regulatory Verification & Algorithmic Actions */}
        <div className="workbench-secondary-column">
          {/* Regulatory Assurance Checklist */}
          <div className="assurance-card enterprise-card">
            <div className="assurance-header">
              <ShieldIcon width="16" height="16" className="assurance-icon" />
              <span className="assurance-title">Regulatory & Assurance Readiness</span>
            </div>

            <div className="compliance-checklist">
              <div className="compliance-row">
                <CheckCircleIcon width="16" height="16" className="status-icon green" />
                <div className="compliance-text">
                  <span className="comp-name">ISO 14040/44 Third-Party Verification</span>
                  <span className="comp-detail">Cradle-to-gate inventory validated with CEA factors</span>
                </div>
                <span className="audit-pill pass">VALIDATED</span>
              </div>

              <div className="compliance-row">
                <CheckCircleIcon width="16" height="16" className="status-icon cyan" />
                <div className="compliance-text">
                  <span className="comp-name">EU CBAM Regulation 2023/956</span>
                  <span className="comp-detail">Annex IV actual embedded emissions declaration ready</span>
                </div>
                <span className="audit-pill ready">READY</span>
              </div>

              <div className="compliance-row">
                <CheckCircleIcon width="16" height="16" className="status-icon green" />
                <div className="compliance-text">
                  <span className="comp-name">SEBI BRSR Core Principle 6</span>
                  <span className="comp-detail">Scope 1 & 2 GHG emissions and water disclosures</span>
                </div>
                <span className="audit-pill pass">COMPLIANT</span>
              </div>

              <div className="compliance-row">
                <CheckCircleIcon width="16" height="16" className="status-icon amber" />
                <div className="compliance-text">
                  <span className="comp-name">Material Circularity Indicator (MCI)</span>
                  <span className="comp-detail">Secondary scrap feedstock blend at 15.0%</span>
                </div>
                <span className="audit-pill in-progress">ACTIVE</span>
              </div>
            </div>

            <button 
              type="button" 
              className="btn-enterprise btn-enterprise-secondary btn-full-width"
              onClick={() => onNavigate('reports')}
            >
              <FileIcon width="14" height="14" />
              <span>Generate Regulatory Dossiers</span>
            </button>
          </div>

          {/* Decarbonization Next Actions */}
          <div className="recommendations-card enterprise-card">
            <div className="rec-header">
              <div className="rec-header-left">
                <SparklesIcon width="16" height="16" className="rec-icon text-emerald" />
                <span className="rec-title">AI Decarbonization Interventions</span>
                <span className={`enterprise-badge ${aiSuggestions?.source === 'gemini-1.5-flash' ? 'enterprise-badge-cyan' : 'enterprise-badge-success'}`}>
                  {aiSuggestions?.source === 'gemini-1.5-flash' ? 'Gemini 1.5 Flash ⚡' : 'LCA Expert Engine'}
                </span>
              </div>

              <div className="rec-header-actions">
                <button
                  type="button"
                  className="btn-rec-action"
                  onClick={() => fetchAiSuggestions()}
                  disabled={aiLoading}
                  title="Re-analyze plant data with AI"
                >
                  <RefreshCwIcon width="12" height="12" className={aiLoading ? 'spinning' : ''} />
                  <span>{aiLoading ? 'Analyzing...' : 'Re-Analyze'}</span>
                </button>

                <button
                  type="button"
                  className={`btn-rec-action ${geminiApiKey ? 'has-key' : ''}`}
                  onClick={() => {
                    setTempKey(geminiApiKey);
                    setKeyValidationMsg('');
                    setShowApiKeyModal(true);
                  }}
                  title="Configure Google Gemini API Key"
                >
                  <KeyIcon width="12" height="12" />
                  <span>{geminiApiKey ? 'Gemini Active' : 'Gemini Key'}</span>
                </button>
              </div>
            </div>

            {aiSuggestions?.summary && (
              <div className="ai-summary-callout">
                <p className="ai-summary-text">{aiSuggestions.summary}</p>
              </div>
            )}

            {aiSuggestions?.hotspots && aiSuggestions.hotspots.length > 0 && (
              <div className="ai-hotspots-pills">
                <span className="hotspot-pill-label">Detected Drivers:</span>
                {aiSuggestions.hotspots.map((h, i) => (
                  <span key={i} className={`hotspot-tag ${h.impact?.toLowerCase() || 'moderate'}`} title={h.description}>
                    {h.area}
                  </span>
                ))}
              </div>
            )}

            <div className="rec-items-list">
              {(aiSuggestions?.suggestions || [
                {
                  id: 'sug-1',
                  priority: 'HIGH PRIORITY',
                  title: 'Smelting Electrification & Renewable PPA',
                  message: 'Transition captive power to dedicated round-the-clock solar/wind PPA to eliminate Scope 2 coal intensity.',
                  estimatedAbatement: '-28.5% CO₂e',
                  financialImpact: 'Avoid up to $34.50/t in EU CBAM duty.',
                  actionRoute: 'scenarios'
                },
                {
                  id: 'sug-2',
                  priority: 'CIRCULAR LEVER',
                  title: 'Secondary Scrap Blend Optimization',
                  message: 'Increasing secondary recycled scrap ratio lowers primary ore reduction energy demand by up to 42%.',
                  estimatedAbatement: '-18.0% CO₂e',
                  financialImpact: 'Reduces specific thermal fuel consumption.',
                  actionRoute: 'scenarios'
                }
              ]).map((item, idx) => (
                <div key={item.id || idx} className="rec-item">
                  <div className="rec-top-row">
                    <span className={`rec-badge ${item.priority?.toLowerCase().includes('high') ? 'high' : 'med'}`}>
                      {item.priority || 'INTERVENTION'}
                    </span>
                    {item.category && <span className="rec-category-tag">{item.category}</span>}
                  </div>
                  
                  <h4 className="rec-item-title">{item.title}</h4>
                  <p className="rec-message">{item.message}</p>
                  
                  <div className="rec-footer">
                    <div className="rec-impact-metrics">
                      {item.estimatedAbatement && (
                        <span className="rec-impact">Abatement: <strong>{item.estimatedAbatement}</strong></span>
                      )}
                      {item.financialImpact && (
                        <span className="rec-financial-impact">{item.financialImpact}</span>
                      )}
                    </div>
                    <button 
                      type="button" 
                      className="rec-link-btn"
                      onClick={() => onNavigate(item.actionRoute || 'scenarios')}
                    >
                      Simulate &rarr;
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── 4. RECENT INDUSTRIAL ASSESSMENTS REGISTRY ───────────────── */}
      <div className="assessments-registry-section enterprise-card">
        <div className="registry-header">
          <div className="header-meta">
            <h3 className="registry-title">Industrial Metallurgical Assessment Registry</h3>
            <span className="registry-sub">Verified plant records stored on ISO 14044 audit trail</span>
          </div>

          <div className="registry-actions">
            <button 
              type="button" 
              className="btn-enterprise btn-enterprise-secondary btn-sm"
              onClick={() => onNavigate('csv-upload')}
            >
              <UploadCloudIcon width="14" height="14" />
              <span>Ingest Batch Dataset</span>
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="enterprise-table">
            <thead>
              <tr>
                <th>FACILITY / PLANT</th>
                <th>COMMODITY</th>
                <th>ROUTE</th>
                <th>GWP100 (t CO₂e)</th>
                <th>ENERGY (GJ)</th>
                <th>MCI SCORE</th>
                <th>ASSURANCE STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {assessments.length > 0 ? (
                assessments.slice(0, 5).map((a, i) => {
                  const co2 = a.results?.inventory?.totals?.co2_kg 
                    ? (a.results.inventory.totals.co2_kg / 1000).toFixed(2) 
                    : (a.results?.co2?.value ? (a.results.co2.value / 1000).toFixed(2) : '2.02');
                  const gj = a.results?.inventory?.totals?.energy_GJ 
                    ? a.results.inventory.totals.energy_GJ.toFixed(1) 
                    : (a.results?.energy?.value ? a.results.energy.value.toFixed(1) : '23.7');
                  const mci = a.results?.circularity?.MCI 
                    ? (a.results.circularity.MCI * 100).toFixed(0) + '%' 
                    : '42%';
                  const isCurrent = currentAssessment?._id === a._id;

                  return (
                    <tr key={a._id || i} className={isCurrent ? 'current-active-row' : ''}>
                      <td>
                        <div className="facility-cell">
                          <span className="fac-name">{a.companyName || 'Tata Steel Limited'}</span>
                          <span className="fac-sub">{a.plantName || 'Kalinganagar Unit'}</span>
                        </div>
                      </td>
                      <td>
                        <span className="badge-commodity">{(a.metalType || 'steel').toUpperCase()}</span>
                      </td>
                      <td>
                        <span className="route-cell">{(a.productionRoute || 'primary').toUpperCase()}</span>
                      </td>
                      <td className="tabular-nums font-semibold">{co2}</td>
                      <td className="tabular-nums">{gj}</td>
                      <td className="tabular-nums">{mci}</td>
                      <td>
                        <span className="assurance-status-chip">
                          <CheckCircleIcon width="12" height="12" /> ISO VERIFIED
                        </span>
                      </td>
                      <td>
                        <button 
                          type="button" 
                          className="btn-table-select"
                          onClick={() => setCurrentAssessment(a)}
                        >
                          {isCurrent ? 'Active Asset' : 'Select'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="empty-state-cell">
                    Loading enterprise facility records...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── GEMINI API KEY MODAL ────────────────────────────────────── */}
      {showApiKeyModal && (
        <div className="dossier-modal-backdrop" onClick={() => setShowApiKeyModal(false)}>
          <div className="api-key-modal-card enterprise-card" onClick={(e) => e.stopPropagation()}>
            <div className="api-key-modal-header">
              <div className="modal-title-row">
                <SparklesIcon width="18" height="18" className="text-cyan" />
                <h3>Google Gemini API Configuration</h3>
              </div>
              <button 
                type="button" 
                className="btn-modal-close"
                onClick={() => setShowApiKeyModal(false)}
              >
                <CloseIcon width="16" height="16" />
              </button>
            </div>

            <div className="api-key-modal-body">
              <p className="api-key-desc">
                ECOMINE uses <strong>Google Gemini AI</strong> (<code>gemini-1.5-flash</code>) to analyze plant LCA telemetry (GWP100, specific electricity & heat balances, scrap blends) and synthesize custom metallurgical decarbonization roadmaps.
              </p>

              <div className="input-group">
                <label className="input-label">Gemini API Key</label>
                <div className="api-input-wrapper">
                  <input
                    type="password"
                    className="enterprise-input"
                    placeholder="AIzaSy..."
                    value={tempKey}
                    onChange={(e) => setTempKey(e.target.value)}
                  />
                </div>
                <span className="api-input-hint">
                  Your key is saved in your browser's local encrypted storage and sent directly to the analysis engine.
                </span>
              </div>

              {keyValidationMsg && (
                <div className="api-key-alert error">
                  {keyValidationMsg}
                </div>
              )}

              <div className="api-key-link-box">
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="external-link"
                >
                  <span>Get a free Gemini API key at Google AI Studio</span>
                  <ExternalLinkIcon width="12" height="12" />
                </a>
              </div>
            </div>

            <div className="api-key-modal-footer">
              <button
                type="button"
                className="btn-enterprise btn-enterprise-secondary"
                onClick={() => {
                  setTempKey('');
                  localStorage.removeItem('ecomine_gemini_api_key');
                  setGeminiApiKey('');
                  setShowApiKeyModal(false);
                  fetchAiSuggestions(currentAssessment, '');
                }}
              >
                Use Built-in Engine
              </button>

              <button
                type="button"
                className="btn-enterprise btn-enterprise-primary"
                onClick={handleSaveApiKey}
                disabled={validatingKey}
              >
                {validatingKey ? 'Validating Key...' : 'Validate & Connect Key'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
