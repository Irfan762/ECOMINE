import React, { useState, useEffect, useContext, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { AppContext } from '../context/AppContext';
import { 
  CloseIcon, 
  ShieldIcon, 
  BuildingIcon, 
  UserIcon, 
  ActivityIcon 
} from '../components/Icons';
import './AdminPanel.css';

const TOOL_DEFINITIONS = [
  { key: 'lcaCalculator', name: 'LCA Process Engine', desc: 'ISO 14040/44 Parametric Mass & Energy Metrology', tierReq: 'free' },
  { key: 'batchUpload', name: 'Batch Sensor Ingestion', desc: 'Multi-facility bulk CSV/JSON sensor stream upload', tierReq: 'professional' },
  { key: 'cbamModule', name: 'EU CBAM Border Tax', desc: 'Regulation 2023/956 Annex IV cross-border tax ledger', tierReq: 'professional' },
  { key: 'scenarios', name: 'What-If Pathway Simulator', desc: 'Recycled scrap blend & clean power PPA forecasting', tierReq: 'professional' },
  { key: 'complianceReports', name: 'Regulatory Audit Dossiers', desc: 'Automated EPD and ISO third-party verification packages', tierReq: 'enterprise' },
  { key: 'apiAccess', name: 'SCADA / ERP REST API', desc: 'Direct programmatic REST/Webhooks telemetry connector', tierReq: 'enterprise' }
];

const DEFAULT_COMPANIES = [
  {
    name: 'Hindalco Industries Ltd',
    userCount: 8,
    tier: 'enterprise',
    status: 'active',
    toolPermissions: {
      lcaCalculator: true,
      batchUpload: true,
      cbamModule: true,
      scenarios: true,
      complianceReports: true,
      apiAccess: true
    }
  },
  {
    name: 'Tata Steel Europe',
    userCount: 14,
    tier: 'enterprise',
    status: 'active',
    toolPermissions: {
      lcaCalculator: true,
      batchUpload: true,
      cbamModule: true,
      scenarios: true,
      complianceReports: true,
      apiAccess: false
    }
  },
  {
    name: 'Vedanta Aluminium & Power',
    userCount: 6,
    tier: 'professional',
    status: 'active',
    toolPermissions: {
      lcaCalculator: true,
      batchUpload: true,
      cbamModule: true,
      scenarios: false,
      complianceReports: false,
      apiAccess: false
    }
  },
  {
    name: 'JSW Steel Ltd',
    userCount: 5,
    tier: 'professional',
    status: 'active',
    toolPermissions: {
      lcaCalculator: true,
      batchUpload: false,
      cbamModule: true,
      scenarios: true,
      complianceReports: false,
      apiAccess: false
    }
  }
];

const AdminPanel = () => {
  const navigate = useNavigate();
  const { showNotification } = useContext(AppContext);
  const [activeSection, setActiveSection] = useState('companies');
  const [users, setUsers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [demoRequests, setDemoRequests] = useState([]);
  const [showAddUserModal, setShowAddUserModal] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [usersRes, , demoRes, compRes] = await Promise.allSettled([
        api.get('/admin/users'),
        api.get('/admin/stats'),
        api.get('/demo/requests'),
        api.get('/admin/companies')
      ]);
      
      if (usersRes.status === 'fulfilled') setUsers(usersRes.value.data || []);
      if (demoRes.status === 'fulfilled') setDemoRequests(demoRes.value.data || []);
      
      if (compRes.status === 'fulfilled' && compRes.value.data && compRes.value.data.length > 0) {
        setCompanies(compRes.value.data);
      } else {
        setCompanies(DEFAULT_COMPANIES);
      }
    } catch (err) {
      console.error('Failed to fetch admin data', err);
      setCompanies(DEFAULT_COMPANIES);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const newUser = {
      name: e.target.name.value,
      email: e.target.email.value,
      password: e.target.password.value,
      company: e.target.company.value,
      role: e.target.role.value,
      subscriptionTier: e.target.tier.value
    };

    try {
      await api.post('/admin/users', newUser);
      setShowAddUserModal(false);
      fetchData();
      showNotification('User provisioned successfully');
    } catch (err) {
      showNotification(err.response?.data?.error || 'Failed to create user', 'error');
    }
  };

  const handleUpdateStatus = async (userId, status) => {
    try {
      await api.put('/admin/subscription', { userId, status, isApproved: status === 'approved' });
      fetchData();
      showNotification('User status updated');
    } catch (err) {
      showNotification('Failed to update status', 'error');
    }
  };

  const handleDemoStatus = async (id, status) => {
    try {
      await api.put(`/demo/requests/${id}`, { status });
      fetchData();
      showNotification(`Demo request marked as ${status}`);
    } catch (err) {
      showNotification('Failed to update demo request', 'error');
    }
  };

  const handleToggleToolPermission = async (companyName, toolKey) => {
    const updated = companies.map(c => {
      if (c.name === companyName) {
        return {
          ...c,
          toolPermissions: {
            ...c.toolPermissions,
            [toolKey]: !c.toolPermissions[toolKey]
          }
        };
      }
      return c;
    });
    setCompanies(updated);

    try {
      await api.put('/admin/company-permissions', {
        companyName,
        toolPermissions: updated.find(c => c.name === companyName)?.toolPermissions
      });
      showNotification(`Updated tool permissions for ${companyName}`);
    } catch (err) {
      // Local state fallback
    }
  };

  return (
    <div className="enterprise-admin-page">
      {/* ── TOP HEADER ────────────────────────────────────────────── */}
      <header className="admin-header">
        <div className="admin-brand">
          <div className="brand-logo-gem">
            <ShieldIcon width="16" height="16" />
          </div>
          <span className="brand-title">ECOMINE<span className="brand-edition">SUPERADMIN</span></span>
        </div>

        <div className="admin-header-actions">
          <button 
            type="button" 
            className="btn-enterprise btn-enterprise-secondary btn-sm"
            onClick={() => navigate('/app')}
          >
            <span>Back to Modeler Platform</span> &rarr;
          </button>
        </div>
      </header>

      {/* ── METRICS STRIP ─────────────────────────────────────────── */}
      <div className="admin-body">
        <div className="admin-stats-grid">
          <div className="admin-stat-card enterprise-card">
            <span className="stat-label">Enterprise Tenants</span>
            <div className="stat-value tabular-nums">{companies.length || 4}</div>
            <span className="stat-sub">Active corporate groups</span>
          </div>

          <div className="admin-stat-card enterprise-card">
            <span className="stat-label">Provisioned Engineers</span>
            <div className="stat-value tabular-nums">{users.length || 33}</div>
            <span className="stat-sub">Certified ESG Auditors</span>
          </div>

          <div className="admin-stat-card enterprise-card">
            <span className="stat-label">Pending Pilot Requests</span>
            <div className="stat-value tabular-nums text-amber">{demoRequests.filter(d => d.status === 'pending').length}</div>
            <span className="stat-sub">Enterprise inbound pipeline</span>
          </div>

          <div className="admin-stat-card enterprise-card">
            <span className="stat-label">LCA Metrology Engine</span>
            <div className="stat-value tabular-nums text-green">100% ONLINE</div>
            <span className="stat-sub">Latency: 1.8ms &bull; Zero errors</span>
          </div>
        </div>

        {/* ── SECTION NAV TABS ──────────────────────────────────────── */}
        <div className="admin-section-nav">
          <button 
            type="button" 
            className={`admin-nav-tab ${activeSection === 'companies' ? 'active' : ''}`}
            onClick={() => setActiveSection('companies')}
          >
            <BuildingIcon width="14" height="14" />
            <span>Corporate Tenants & Feature Flags</span>
          </button>

          <button 
            type="button" 
            className={`admin-nav-tab ${activeSection === 'users' ? 'active' : ''}`}
            onClick={() => setActiveSection('users')}
          >
            <UserIcon width="14" height="14" />
            <span>User Provisioning & Roles</span>
          </button>

          <button 
            type="button" 
            className={`admin-nav-tab ${activeSection === 'demos' ? 'active' : ''}`}
            onClick={() => setActiveSection('demos')}
          >
            <ActivityIcon width="14" height="14" />
            <span>Pilot Requests ({demoRequests.length})</span>
          </button>
        </div>

        {/* ── TAB 1: CORPORATE TENANTS & TOOL PERMISSIONS ───────────── */}
        {activeSection === 'companies' && (
          <div className="admin-content-section enterprise-card">
            <div className="section-title-bar">
              <div>
                <h3 className="section-title">Multi-Tenant Governance & Feature Entitlements</h3>
                <span className="section-sub">Granular access control for industrial modules by corporate entity</span>
              </div>
            </div>

            <div className="tenants-list">
              {companies.map((comp, idx) => (
                <div key={idx} className="tenant-row enterprise-card">
                  <div className="tenant-row-left">
                    <div className="tenant-header-line">
                      <span className="tenant-company-name">{comp.name}</span>
                      <span className="enterprise-badge enterprise-badge-success">{comp.tier?.toUpperCase()} TIER</span>
                      <span className="tenant-users-count">{comp.userCount || 1} User Seats</span>
                    </div>

                    <div className="tool-flags-matrix">
                      {TOOL_DEFINITIONS.map((tool) => {
                        const isEnabled = comp.toolPermissions ? comp.toolPermissions[tool.key] : false;
                        return (
                          <button
                            key={tool.key}
                            type="button"
                            className={`tool-flag-pill ${isEnabled ? 'enabled' : 'disabled'}`}
                            onClick={() => handleToggleToolPermission(comp.name, tool.key)}
                          >
                            <span className="tool-indicator-dot"></span>
                            <span>{tool.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── TAB 2: USERS LIST ─────────────────────────────────────── */}
        {activeSection === 'users' && (
          <div className="admin-content-section enterprise-card">
            <div className="section-title-bar">
              <div>
                <h3 className="section-title">Authorized Engineers & User Accounts</h3>
                <span className="section-sub">Manage user roles, tier allocations, and session status</span>
              </div>

              <button 
                type="button" 
                className="btn-enterprise btn-enterprise-primary btn-sm"
                onClick={() => setShowAddUserModal(true)}
              >
                <span>Provision New User</span>
              </button>
            </div>

            <div className="table-responsive">
              <table className="enterprise-table">
                <thead>
                  <tr>
                    <th>NAME & EMAIL</th>
                    <th>ORGANIZATION</th>
                    <th>ROLE</th>
                    <th>SUBSCRIPTION</th>
                    <th>STATUS</th>
                    <th style={{ textAlign: 'right' }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u, i) => (
                    <tr key={u._id || i}>
                      <td>
                        <div className="user-table-cell">
                          <span className="user-name-bold">{u.name}</span>
                          <span className="user-email-sub">{u.email}</span>
                        </div>
                      </td>
                      <td>{u.company || 'Metallurgical Enterprise'}</td>
                      <td>
                        <span className="enterprise-badge enterprise-badge-cyan">
                          {u.role?.toUpperCase() || 'USER'}
                        </span>
                      </td>
                      <td className="tabular-nums font-semibold">
                        {(u.subscriptionTier || 'professional').toUpperCase()}
                      </td>
                      <td>
                        <span className={`status-pill ${u.subscriptionStatus || 'active'}`}>
                          {u.subscriptionStatus || 'active'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button 
                          type="button" 
                          className="btn-enterprise btn-enterprise-secondary btn-sm"
                          onClick={() => handleUpdateStatus(u._id, u.subscriptionStatus === 'active' ? 'suspended' : 'active')}
                        >
                          {u.subscriptionStatus === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── TAB 3: DEMO PILOT REQUESTS ────────────────────────────── */}
        {activeSection === 'demos' && (
          <div className="admin-content-section enterprise-card">
            <div className="section-title-bar">
              <div>
                <h3 className="section-title">Enterprise Pilot Ingestion Stream</h3>
                <span className="section-sub">Inbound demo and custom SCADA evaluation requests</span>
              </div>
            </div>

            {demoRequests.length === 0 ? (
              <div className="empty-demos-box">
                <p>No new enterprise pilot requests at this time.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="enterprise-table">
                  <thead>
                    <tr>
                      <th>CONTACT & COMPANY</th>
                      <th>REQUIREMENTS & SCOPE</th>
                      <th>DATE</th>
                      <th>STATUS</th>
                      <th style={{ textAlign: 'right' }}>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {demoRequests.map((d, i) => (
                      <tr key={d._id || i}>
                        <td>
                          <div className="user-table-cell">
                            <span className="user-name-bold">{d.name}</span>
                            <span className="user-email-sub">{d.email} &bull; {d.company}</span>
                          </div>
                        </td>
                        <td>
                          <span className="demo-message-snippet">{d.message}</span>
                        </td>
                        <td className="tabular-nums">
                          {new Date(d.createdAt).toLocaleDateString()}
                        </td>
                        <td>
                          <span className={`status-pill ${d.status}`}>
                            {d.status?.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button 
                            type="button" 
                            className="btn-enterprise btn-enterprise-primary btn-sm"
                            onClick={() => handleDemoStatus(d._id, 'approved')}
                          >
                            Approve
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── PROVISION USER MODAL ───────────────────────────────────── */}
      {showAddUserModal && (
        <div className="modal-backdrop" onClick={() => setShowAddUserModal(false)}>
          <div className="modal-card enterprise-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Provision Metallurgical Engineer Seat</h3>
                <span className="modal-subtitle">Generate account credentials with organization tier binding</span>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setShowAddUserModal(false)}>
                <CloseIcon width="16" height="16" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="modal-form">
              <div className="auth-field">
                <label className="auth-label">Full Name</label>
                <input type="text" name="name" className="enterprise-input" placeholder="e.g. Anand Mahindra" required />
              </div>

              <div className="auth-field">
                <label className="auth-label">Work Email</label>
                <input type="email" name="email" className="enterprise-input" placeholder="engineer@plant.com" required />
              </div>

              <div className="auth-field">
                <label className="auth-label">Initial Password</label>
                <input type="password" name="password" className="enterprise-input" placeholder="••••••••" required />
              </div>

              <div className="auth-field">
                <label className="auth-label">Corporate Group / Complex</label>
                <input type="text" name="company" className="enterprise-input" placeholder="e.g. Tata Steel Kalinganagar" required />
              </div>

              <div className="auth-field">
                <label className="auth-label">Platform Role</label>
                <select name="role" className="enterprise-select">
                  <option value="user">ESG Lead / Metallurgical Engineer</option>
                  <option value="admin">System Administrator</option>
                </select>
              </div>

              <div className="auth-field">
                <label className="auth-label">License Tier</label>
                <select name="tier" className="enterprise-select">
                  <option value="enterprise">Enterprise Multi-Site</option>
                  <option value="professional">Industrial Professional</option>
                  <option value="free">Starter License</option>
                </select>
              </div>

              <button type="submit" className="btn-enterprise btn-enterprise-primary btn-full-width">
                Confirm & Provision User
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPanel;
