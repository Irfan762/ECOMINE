import React, { useContext, useEffect, useState, useRef } from 'react';
import { AppContext } from '../context/AppContext';
import { useNavigate } from 'react-router-dom';
import Dashboard from '../components/Dashboard';
import Calculator from '../components/Calculator';
import Analytics from '../components/Analytics';
import Scenarios from '../components/Scenarios';
import Reports from '../components/Reports';
import CSVUpload from '../components/CSVUpload';
import Chatbot from '../components/Chatbot';
import { 
  LeafIcon, ChartIcon, MicroscopeIcon, TrendingUpIcon, 
  TargetIcon, FileIcon, ShieldIcon, LogOutIcon,
  SunIcon, MoonIcon, UploadCloudIcon, CheckCircleIcon,
  AwardIcon, SearchIcon, FactoryIcon,
  ChevronDownIcon, SettingsIcon, MenuIcon, XIcon,
  ActivityIcon, ExternalLinkIcon
} from '../components/Icons';
import './AppPage.css';

const FACILITIES = [
  { 
    id: 'kalinganagar', 
    name: 'Tata Steel — Kalinganagar Complex', 
    type: 'Steel (BF-BOF)', 
    location: 'Odisha, India',
    metal: 'steel',
    route: 'primary',
    co2: 2022,
    energy: 23.7,
    water: 5200,
    mci: 0.42
  },
  { 
    id: 'renukoot', 
    name: 'Hindalco — Renukoot Smelting Plant', 
    type: 'Aluminium Primary', 
    location: 'UP/Coal Belt, India',
    metal: 'aluminum',
    route: 'primary',
    co2: 12638,
    energy: 57.3,
    water: 2800,
    mci: 0.38
  },
  { 
    id: 'tuticorin', 
    name: 'Vedanta — Tuticorin Refining Unit', 
    type: 'Copper Smelter', 
    location: 'Tamil Nadu, India',
    metal: 'copper',
    route: 'primary',
    co2: 2827,
    energy: 34.2,
    water: 11500,
    mci: 0.46
  },
  { 
    id: 'vijayanagar', 
    name: 'JSW Steel — Vijayanagar Circular EAF', 
    type: 'Steel Recycled EAF', 
    location: 'Karnataka, India',
    metal: 'steel',
    route: 'recycled',
    co2: 680,
    energy: 9.8,
    water: 2400,
    mci: 0.88
  }
];

const AppPage = () => {
  const { user, logout, theme, toggleTheme, currentAssessment, setCurrentAssessment, showNotification } = useContext(AppContext);
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('dashboard');
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showFacilityMenu, setShowFacilityMenu] = useState(false);
  const [activeFacility, setActiveFacility] = useState(FACILITIES[0]);
  const [sidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const userMenuRef = useRef(null);
  const facilityMenuRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    document.body.classList.add('app-loaded');

    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false);
      }
      if (facilityMenuRef.current && !facilityMenuRef.current.contains(event.target)) {
        setShowFacilityMenu(false);
      }
    };

    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  const handleSectionChange = (section) => {
    if (section === activeSection) return;
    setActiveSection(section);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectFacility = (fac) => {
    setActiveFacility(fac);
    setShowFacilityMenu(false);

    if (setCurrentAssessment) {
      setCurrentAssessment(prev => ({
        ...prev,
        companyName: fac.name.split('—')[0].trim(),
        plantName: fac.name.split('—')[1]?.trim() || fac.name,
        metalType: fac.metal,
        productionRoute: fac.route,
        results: {
          ...prev?.results,
          inventory: {
            ...prev?.results?.inventory,
            totals: {
              ...prev?.results?.inventory?.totals,
              co2_kg: fac.co2,
              energy_GJ: fac.energy,
              water_L: fac.water
            }
          },
          circularity: {
            ...prev?.results?.circularity,
            MCI: fac.mci
          }
        }
      }));
    }

    showNotification(`Switched active monitored asset to ${fac.name}`);
  };

  const navCategories = [
    {
      title: 'OPERATIONAL METROLOGY',
      items: [
        { 
          id: 'dashboard', 
          label: 'Executive Dashboard', 
          badge: 'Overview',
          icon: <ChartIcon width="17" height="17" /> 
        },
        { 
          id: 'calculator', 
          label: 'Parametric LCA Engine', 
          badge: 'ISO 14044',
          icon: <MicroscopeIcon width="17" height="17" /> 
        },
        { 
          id: 'csv-upload', 
          label: 'Batch Sensor Ingestion', 
          badge: 'CSV/SCADA',
          icon: <UploadCloudIcon width="17" height="17" /> 
        },
      ]
    },
    {
      title: 'DECARBONIZATION INTELLIGENCE',
      items: [
        { 
          id: 'analytics', 
          label: 'Emissions & Hotspots', 
          badge: 'ReCiPe 2016',
          icon: <TrendingUpIcon width="17" height="17" /> 
        },
        { 
          id: 'scenarios', 
          label: 'Scenario Comparison', 
          badge: 'What-If',
          icon: <TargetIcon width="17" height="17" /> 
        },
      ]
    },
    {
      title: 'ASSURANCE & AUDITS',
      items: [
        { 
          id: 'reports', 
          label: 'Regulatory Dossiers', 
          badge: 'CBAM/BRSR',
          icon: <FileIcon width="17" height="17" /> 
        },
      ]
    }
  ];

  const getSectionTitle = () => {
    switch (activeSection) {
      case 'dashboard': return 'Executive Sustainability & Carbon Metrology';
      case 'calculator': return 'ISO 14040/44 Parametric LCA Modeler';
      case 'csv-upload': return 'High-Throughput Batch Sensor Ingestion';
      case 'analytics': return 'Emissions Hotspot Diagnostics & ReCiPe 2016 Midpoints';
      case 'scenarios': return 'Decarbonization Pathway & Sensitivity Simulator';
      case 'reports': return 'Regulatory Assurance, EU CBAM & SEBI BRSR Dossiers';
      default: return 'Overview';
    }
  };

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return <Dashboard onNavigate={handleSectionChange} />;
      case 'calculator':
        return <Calculator onNavigate={handleSectionChange} />;
      case 'csv-upload':
        return <CSVUpload onNavigate={handleSectionChange} />;
      case 'analytics':
        return <Analytics onNavigate={handleSectionChange} />;
      case 'scenarios':
        return <Scenarios onNavigate={handleSectionChange} />;
      case 'reports':
        return <Reports onNavigate={handleSectionChange} />;
      default:
        return <Dashboard onNavigate={handleSectionChange} />;
    }
  };

  const allNavItems = navCategories.flatMap(cat => cat.items);
  const filteredQuickNav = searchQuery.trim()
    ? allNavItems.filter(item => 
        item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.badge.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : allNavItems;

  return (
    <div className={`enterprise-app-layout ${sidebarCollapsed ? 'sidebar-is-collapsed' : ''}`}>
      {/* ── TOP ENTERPRISE HEADER ─────────────────────────────────── */}
      <header className="enterprise-header">
        <div className="header-left-zone">
          <button 
            type="button" 
            className="mobile-toggle-btn"
            onClick={() => setMobileMenuOpen(prev => !prev)}
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <XIcon width="20" height="20" /> : <MenuIcon width="20" height="20" />}
          </button>

          <div className="brand-suite-mark" onClick={() => handleSectionChange('dashboard')} style={{ cursor: 'pointer' }}>
            <div className="brand-logo-gem">
              <LeafIcon width="18" height="18" />
            </div>
            <div className="brand-meta">
              <span className="brand-title">ECOMINE<span className="brand-edition">ENTERPRISE</span></span>
              <span className="brand-status-chip">
                <span className="pulse-indicator"></span>
                <span>GATEWAY ASIA-1 &bull; ONLINE</span>
              </span>
            </div>
          </div>

          {/* Facility Selector */}
          <div className="facility-selector-wrapper" ref={facilityMenuRef}>
            <button 
              type="button" 
              className="facility-selector-btn"
              onClick={() => setShowFacilityMenu(prev => !prev)}
            >
              <FactoryIcon width="15" height="15" className="facility-icon" />
              <div className="facility-info">
                <span className="facility-name">{activeFacility.name}</span>
                <span className="facility-badge">{activeFacility.type}</span>
              </div>
              <ChevronDownIcon width="14" height="14" className="facility-arrow" />
            </button>

            {showFacilityMenu && (
              <div className="facility-dropdown-menu">
                <div className="dropdown-category-title">SELECT INDUSTRIAL ASSET / COMPLEX</div>
                {FACILITIES.map(fac => (
                  <button 
                    key={fac.id}
                    type="button"
                    className={`facility-dropdown-item ${activeFacility.id === fac.id ? 'active' : ''}`}
                    onClick={() => handleSelectFacility(fac)}
                  >
                    <div className="item-title-row">
                      <span className="item-name">{fac.name}</span>
                      {activeFacility.id === fac.id && <CheckCircleIcon width="13" height="13" className="item-check" />}
                    </div>
                    <span className="item-sub">{fac.type} &bull; {fac.location}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Global Search Bar */}
        <div className="header-center-zone">
          <button 
            type="button" 
            className="global-search-trigger"
            onClick={() => setSearchOpen(true)}
          >
            <SearchIcon width="15" height="15" />
            <span className="search-placeholder">Search metrics, standards, facilities (e.g. "CBAM", "EAF")...</span>
            <kbd className="search-shortcut">⌘K</kbd>
          </button>
        </div>

        {/* Header Right Actions */}
        <div className="header-right-zone">
          <div className="compliance-pills-row">
            <span className="compliance-tag" title="Strict ISO 14040/44 LCA validation">
              <ShieldIcon width="13" height="13" /> ISO 14044
            </span>
            <span className="compliance-tag cbam" title="EU CBAM Regulation 2023/956 Annex IV compliant">
              <AwardIcon width="13" height="13" /> EU CBAM READY
            </span>
          </div>

          {/* Theme Toggle */}
          <button 
            type="button"
            className="header-action-btn theme-btn"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <SunIcon width="16" height="16" /> : <MoonIcon width="16" height="16" />}
          </button>

          {/* User Account Menu */}
          <div className="user-profile-wrapper" ref={userMenuRef}>
            <button 
              type="button" 
              className="user-profile-btn"
              onClick={() => setShowUserMenu(prev => !prev)}
            >
              <div className="user-avatar-initials">
                {user?.name ? user.name.slice(0, 2).toUpperCase() : 'EM'}
              </div>
              <div className="user-details-compact">
                <span className="user-company-label">{user?.company || 'Tata Steel Europe'}</span>
                <span className="user-tier-pill">{user?.subscriptionTier ? user.subscriptionTier.toUpperCase() : 'ENTERPRISE'}</span>
              </div>
              <ChevronDownIcon width="13" height="13" />
            </button>

            {showUserMenu && (
              <div className="user-dropdown-panel">
                <div className="user-dropdown-header">
                  <div className="user-name-full">{user?.name || 'Lead Metallurgical Engineer'}</div>
                  <div className="user-email-full">{user?.email || 'engineer@ecomine.internal'}</div>
                  <div className="user-role-badge">Role: {user?.role === 'admin' ? 'System Administrator' : 'ESG Lead Auditor'}</div>
                </div>

                <div className="user-dropdown-divider"></div>

                {user?.role === 'admin' && (
                  <button 
                    type="button"
                    className="user-dropdown-action"
                    onClick={() => {
                      setShowUserMenu(false);
                      navigate('/admin');
                    }}
                  >
                    <SettingsIcon width="15" height="15" />
                    <span>Enterprise Administration</span>
                  </button>
                )}

                <button 
                  type="button"
                  className="user-dropdown-action"
                  onClick={() => {
                    setShowUserMenu(false);
                    navigate('/subscription');
                  }}
                >
                  <AwardIcon width="15" height="15" />
                  <span>Subscription & Seat Licenses</span>
                </button>

                <div className="user-dropdown-divider"></div>

                <button 
                  type="button"
                  className="user-dropdown-action danger"
                  onClick={() => {
                    setShowUserMenu(false);
                    logout();
                    navigate('/login');
                  }}
                >
                  <LogOutIcon width="15" height="15" />
                  <span>Sign Out of Platform</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── MAIN WORKSPACE ────────────────────────────────────────── */}
      <div className="enterprise-body-container">
        {/* SIDEBAR NAVIGATION */}
        <aside className={`enterprise-sidebar ${mobileMenuOpen ? 'mobile-is-open' : ''}`}>
          <div className="sidebar-scroll-area">
            {navCategories.map((cat, idx) => (
              <div key={idx} className="sidebar-group">
                <div className="sidebar-group-heading">{cat.title}</div>
                <div className="sidebar-group-items">
                  {cat.items.map(item => {
                    const isActive = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`sidebar-nav-item ${isActive ? 'is-active' : ''}`}
                        onClick={() => handleSectionChange(item.id)}
                      >
                        <span className="nav-item-icon">{item.icon}</span>
                        <span className="nav-item-label">{item.label}</span>
                        {item.badge && (
                          <span className={`nav-item-badge ${isActive ? 'badge-active' : ''}`}>
                            {item.badge}
                          </span>
                        )}
                        {isActive && <div className="nav-active-pip" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Sidebar System Telemetry Footer */}
          <div className="sidebar-footer-widget">
            <div className="telemetry-item">
              <span className="tel-label">LCA METROLOGY CORE</span>
              <span className="tel-val">v2.4.0 (ISO 14044)</span>
            </div>
            <div className="telemetry-item">
              <span className="tel-label">LCI BENCHMARK DB</span>
              <span className="tel-val">CEA 2024 / ReCiPe (H)</span>
            </div>
            <div className="telemetry-item">
              <span className="tel-label">SYSTEM ENGINE LATENCY</span>
              <span className="tel-val status-green">1.8 ms</span>
            </div>
          </div>
        </aside>

        {/* WORKSPACE CONTENT AREA */}
        <main className="enterprise-main-stage">
          {/* Breadcrumb & Context Action Bar */}
          <div className="context-action-bar">
            <div className="context-breadcrumbs">
              <span className="crumb-segment">ECOMINE Enterprise</span>
              <span className="crumb-separator">/</span>
              <span className="crumb-segment">{activeFacility.name}</span>
              <span className="crumb-separator">/</span>
              <span className="crumb-active">{getSectionTitle()}</span>
            </div>

            <div className="context-quick-actions">
              <span className="active-dataset-chip">
                <ActivityIcon width="12" height="12" />
                Active Dataset: <strong>{currentAssessment?.metalType ? currentAssessment.metalType.toUpperCase() : 'STEEL'}</strong>
              </span>

              <button 
                type="button" 
                className="btn-enterprise btn-enterprise-secondary btn-sm"
                onClick={() => handleSectionChange('reports')}
              >
                <FileIcon width="14" height="14" />
                <span>Export Audit Dossier</span>
              </button>
            </div>
          </div>

          {/* Section View Container */}
          <div className="section-content-viewport">
            {renderSection()}
          </div>
        </main>
      </div>

      {/* ── SPOTLIGHT SEARCH MODAL ─────────────────────────────────── */}
      {searchOpen && (
        <div className="spotlight-backdrop" onClick={() => setSearchOpen(false)}>
          <div className="spotlight-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="spotlight-input-row">
              <SearchIcon width="18" height="18" className="spotlight-search-icon" />
              <input 
                ref={searchInputRef}
                type="text" 
                className="spotlight-input" 
                placeholder="Type a section, regulation, or action (e.g., 'hotspots', 'calculator')..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button 
                type="button" 
                className="spotlight-close-btn"
                onClick={() => setSearchOpen(false)}
              >
                <kbd>ESC</kbd>
              </button>
            </div>

            <div className="spotlight-results-list">
              <div className="spotlight-results-header">AVAILABLE PLATFORM MODULES</div>
              {filteredQuickNav.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="spotlight-result-item"
                  onClick={() => {
                    handleSectionChange(item.id);
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                >
                  <span className="spotlight-item-icon">{item.icon}</span>
                  <span className="spotlight-item-label">{item.label}</span>
                  <span className="spotlight-item-badge">{item.badge}</span>
                  <ExternalLinkIcon width="13" height="13" className="spotlight-external-icon" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── AI SUSTAINABILITY COPILOT ───────────────────────────────── */}
      <Chatbot onNavigate={handleSectionChange} currentSection={activeSection} />
    </div>
  );
};

export default AppPage;
