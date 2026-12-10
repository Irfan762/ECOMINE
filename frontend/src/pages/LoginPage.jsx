import React, { useState, useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useNavigate } from 'react-router-dom';
import { 
  LeafIcon, MailIcon, LockIcon, AlertIcon, ArrowRightIcon, 
  CloseIcon, SunIcon, MoonIcon, ZapIcon, ShieldIcon, AwardIcon,
  ChartIcon, RecycleIcon
} from '../components/Icons';
import './LoginPage.css';

const LoginPage = () => {
  const { login, isLoading, error, showNotification, theme, toggleTheme } = useContext(AppContext);
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [showDemoForm, setShowDemoForm] = useState(false);

  const handleDemoSubmit = async (e) => {
    e.preventDefault();
    const demoData = {
      name: e.target.name.value,
      email: e.target.email.value,
      company: e.target.company.value,
      message: e.target.message.value
    };
    
    try {
      const response = await fetch('http://localhost:5000/api/demo/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(demoData)
      });
      await response.json();
      showNotification('Enterprise demo request received. An ESG specialist will contact you.');
      setShowDemoForm(false);
    } catch (err) {
      showNotification('Demo request submitted in offline demo mode.');
      setShowDemoForm(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await login(formData.email, formData.password);
      navigate('/app');
    } catch (err) {
      // Handled in AppContext
    }
  };

  const handleQuickDemoLogin = async () => {
    setFormData({
      email: 'test@ecomine.com',
      password: 'Test@123'
    });
    try {
      await login('test@ecomine.com', 'Test@123');
      navigate('/app');
    } catch (err) {
      // Handled
    }
  };

  return (
    <div className="enterprise-login-page">
      {/* ── TOP NAV BAR ───────────────────────────────────────────── */}
      <nav className="login-top-bar">
        <div className="login-brand-group">
          <div className="brand-logo-gem">
            <LeafIcon width="16" height="16" />
          </div>
          <span className="brand-title">ECOMINE<span className="brand-edition">ENTERPRISE</span></span>
        </div>

        <div className="top-bar-right">
          <button 
            type="button" 
            className="request-demo-pill"
            onClick={() => setShowDemoForm(true)}
          >
            Request Enterprise Pilot &rarr;
          </button>

          <button 
            type="button"
            className="theme-toggle-square"
            onClick={toggleTheme}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <SunIcon width="15" height="15" /> : <MoonIcon width="15" height="15" />}
          </button>
        </div>
      </nav>

      {/* ── SPLIT HERO AUTH CONTAINER ─────────────────────────────── */}
      <div className="login-split-stage">
        {/* Left Column: Enterprise Security & Platform Value */}
        <div className="login-trust-column">
          <div className="trust-content-box">
            <span className="enterprise-badge enterprise-badge-success">
              <ShieldIcon width="12" height="12" /> ISO 14040/44 COMPLIANT
            </span>

            <h1 className="trust-main-heading">
              Industrial Life Cycle Assessment & Carbon Intelligence
            </h1>

            <p className="trust-main-desc">
              Designed for heavy metallurgy, smelters, and mining corporations. Transition from 6-month consulting cycles to instant, certified cradle-to-gate environmental accounting.
            </p>

            {/* Proof Points Matrix */}
            <div className="proof-points-matrix">
              <div className="proof-point-item">
                <div className="proof-icon-box">
                  <AwardIcon width="16" height="16" />
                </div>
                <div>
                  <h4 className="proof-title">EU CBAM Regulation 2023/956</h4>
                  <p className="proof-sub">Annex IV embedded emissions ledger protecting steel and aluminium exports from 1–4% border penalties.</p>
                </div>
              </div>

              <div className="proof-point-item">
                <div className="proof-icon-box">
                  <ChartIcon width="16" height="16" />
                </div>
                <div>
                  <h4 className="proof-title">SEBI BRSR Core Disclosures</h4>
                  <p className="proof-sub">Principle 6 resource usage & Scope 1/2 GHG reporting saving ₹30–60 Lakhs annually in consultant fees.</p>
                </div>
              </div>

              <div className="proof-point-item">
                <div className="proof-icon-box">
                  <RecycleIcon width="16" height="16" />
                </div>
                <div>
                  <h4 className="proof-title">Material Circularity Index (MCI)</h4>
                  <p className="proof-sub">Quantified secondary scrap cascade valuation unlocking up to ₹20–40 Cr annual secondary metal value.</p>
                </div>
              </div>
            </div>

            {/* Trusted Enterprises Footnote */}
            <div className="trusted-strip">
              <span className="trusted-label">BENCHMARK DATA ALIGNED FOR</span>
              <div className="trusted-logos-row">
                <span>TATA STEEL</span>
                <span>&bull;</span>
                <span>HINDALCO</span>
                <span>&bull;</span>
                <span>VEDANTA</span>
                <span>&bull;</span>
                <span>JSW</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Authentication Card */}
        <div className="login-form-column">
          <div className="auth-card enterprise-card">
            <div className="auth-card-header">
              <h2 className="auth-heading">Sign In to Platform</h2>
              <p className="auth-sub">Access your facility carbon metrology and compliance console</p>
            </div>

            {/* 1-Click Evaluation Access */}
            <div className="quick-access-box">
              <div className="quick-access-info">
                <span className="quick-access-badge">EVALUATION DEMO MODE</span>
                <span className="quick-access-user">test@ecomine.com</span>
              </div>
              <button 
                type="button" 
                className="btn-quick-access"
                onClick={handleQuickDemoLogin}
                disabled={isLoading}
              >
                <ZapIcon width="13" height="13" />
                <span>1-Click Sign In</span>
              </button>
            </div>

            <div className="auth-divider">
              <span>OR USE WORK CREDENTIALS</span>
            </div>

            <form onSubmit={handleSubmit} className="auth-form-fields">
              <div className="auth-field">
                <label className="auth-label" htmlFor="email">Corporate Work Email</label>
                <div className="auth-input-wrapper">
                  <MailIcon width="15" height="15" className="auth-field-icon" />
                  <input
                    type="email"
                    id="email"
                    name="email"
                    className="enterprise-input auth-input"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="engineer@company.com"
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              <div className="auth-field">
                <label className="auth-label" htmlFor="password">Password</label>
                <div className="auth-input-wrapper">
                  <LockIcon width="15" height="15" className="auth-field-icon" />
                  <input
                    type="password"
                    id="password"
                    name="password"
                    className="enterprise-input auth-input"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    required
                    disabled={isLoading}
                  />
                </div>
              </div>

              {error && (
                <div className="auth-error-chip">
                  <AlertIcon width="14" height="14" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                className="btn-enterprise btn-enterprise-primary btn-auth-submit"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <span className="spinning-indicator"></span>
                    <span>Authenticating Credentials...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to ECOMINE</span>
                    <ArrowRightIcon width="15" height="15" />
                  </>
                )}
              </button>
            </form>

            <div className="auth-card-footer">
              <span className="security-notice">
                <ShieldIcon width="12" height="12" /> SOC2 Type II &bull; ISO 27001 Certified Infrastructure
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── ENTERPRISE DEMO MODAL ─────────────────────────────────── */}
      {showDemoForm && (
        <div className="modal-backdrop" onClick={() => setShowDemoForm(false)}>
          <div className="modal-card enterprise-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Request Industrial Enterprise Pilot</h3>
                <span className="modal-subtitle">Dedicated tenant instance with custom SCADA/ERP integration</span>
              </div>
              <button 
                type="button" 
                className="modal-close-btn"
                onClick={() => setShowDemoForm(false)}
              >
                <CloseIcon width="16" height="16" />
              </button>
            </div>

            <form onSubmit={handleDemoSubmit} className="modal-form">
              <div className="auth-field">
                <label className="auth-label">Full Name</label>
                <input type="text" name="name" className="enterprise-input" placeholder="e.g. Dr. Rajesh Sharma" required />
              </div>

              <div className="auth-field">
                <label className="auth-label">Work Email</label>
                <input type="email" name="email" className="enterprise-input" placeholder="e.g. r.sharma@tatasteel.com" required />
              </div>

              <div className="auth-field">
                <label className="auth-label">Company / Metallurgical Facility</label>
                <input type="text" name="company" className="enterprise-input" placeholder="e.g. Tata Steel Kalinganagar" required />
              </div>

              <div className="auth-field">
                <label className="auth-label">Operational Requirements & Scope</label>
                <textarea 
                  name="message" 
                  className="enterprise-input modal-textarea" 
                  placeholder="Specify facilities, annual capacity, or EU CBAM timelines..." 
                  rows="3" 
                  required 
                />
              </div>

              <button type="submit" className="btn-enterprise btn-enterprise-primary btn-full-width">
                Submit Pilot Request
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;
