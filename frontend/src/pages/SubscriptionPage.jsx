import React, { useContext, useState } from 'react';
import { AppContext } from '../context/AppContext';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { LeafIcon, CheckCircleIcon, ArrowRightIcon } from '../components/Icons';
import './SubscriptionPage.css';

const plans = [
  {
    name: 'Starter License',
    price: '$0',
    period: 'Evaluation',
    desc: 'Essential cradle-to-gate screening for single-commodity analysis',
    features: [
      'Parametric LCA Screening (Al / Cu / Fe)',
      '3 Active What-If Scenarios',
      'Standard PDF Summary Exports',
      'OpenLCA / Regional Average Baselines'
    ],
    tier: 'free'
  },
  {
    name: 'Industrial Professional',
    price: '$49',
    period: '/ month',
    desc: 'Complete compliance suite for smelters, foundries, and plant engineers',
    features: [
      'Full ISO 14040/44 LCA Midpoint Engine',
      'EU CBAM Regulation 2023/956 Annex IV',
      'Unlimited Sensitivity Scenarios',
      'Batch CSV Multi-Facility Ingestion',
      'SEBI BRSR Core Principle 6 Formats',
      'Priority Technical & Methodological Support'
    ],
    tier: 'professional',
    recommended: true
  },
  {
    name: 'Enterprise Multi-Site',
    price: '$199',
    period: '/ month',
    desc: 'Custom neural networks, direct ERP API integration, and audit support',
    features: [
      'Custom Plant-Specific Machine Learning Models',
      'High-Throughput REST API Access',
      'Dedicated Sustainability LCA Auditor Support',
      'Multi-Site Group Consolidation & Roles',
      'Custom EPD Characterization Workflows'
    ],
    tier: 'enterprise'
  }
];

const SubscriptionPage = () => {
  const { user, setUser } = useContext(AppContext);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleSubscribe = async (tier) => {
    setLoading(true);
    try {
      const response = await api.post('/subscription/checkout', { plan: tier });
      
      setMessage(response.data.message);
      setUser({
        ...user,
        subscriptionTier: response.data.user.subscriptionTier,
        subscriptionStatus: response.data.user.subscriptionStatus,
        subscriptionExpires: response.data.user.subscriptionExpires
      });
      
      setTimeout(() => {
        navigate('/app');
      }, 1200);
    } catch (error) {
      setMessage(error.response?.data?.error || 'Subscription failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="enterprise-subscription-page">
      {/* Top Nav */}
      <nav className="sub-top-nav">
        <div className="sub-brand" onClick={() => navigate('/app')}>
          <div className="brand-logo-gem">
            <LeafIcon width="16" height="16" />
          </div>
          <span className="brand-title">ECOMINE<span className="brand-edition">LICENSING</span></span>
        </div>

        <button 
          type="button"
          className="btn-enterprise btn-enterprise-secondary btn-sm"
          onClick={() => navigate('/app')}
        >
          &larr; Return to Workspace
        </button>
      </nav>

      {/* Hero */}
      <div className="sub-header-container">
        <span className="enterprise-badge enterprise-badge-success">Enterprise SLA & Guarantees</span>
        <h1 className="sub-main-title">Transparent Metallurgical Facility Licensing</h1>
        <p className="sub-main-desc">
          Empower your operations with verifiable ISO 14044 Life Cycle Assessment, EU CBAM border duty mitigation, and statutory SEBI BRSR environmental reporting.
        </p>
      </div>

      {message && (
        <div className={`sub-message-banner ${message.includes('success') ? 'success' : 'error'}`}>
          <CheckCircleIcon width="16" height="16" />
          <span>{message}</span>
        </div>
      )}

      {/* Plans Grid */}
      <div className="sub-plans-grid">
        {plans.map((plan) => {
          const isCurrentTier = user?.subscriptionTier === plan.tier;
          return (
            <div 
              key={plan.tier} 
              className={`plan-card enterprise-card ${plan.recommended ? 'is-recommended' : ''}`}
            >
              {plan.recommended && (
                <div className="recommended-ribbon">
                  MOST POPULAR FOR SMELTERS
                </div>
              )}

              <div className="plan-card-header">
                <h3 className="plan-name">{plan.name}</h3>
                <p className="plan-desc">{plan.desc}</p>
              </div>

              <div className="plan-pricing-row">
                <span className="plan-amount tabular-nums">{plan.price}</span>
                <span className="plan-period">{plan.period}</span>
              </div>

              <div className="plan-features-block">
                <span className="features-label">INCLUDED CAPABILITIES</span>
                <ul className="features-list">
                  {plan.features.map((feat, i) => (
                    <li key={i} className="feature-item">
                      <CheckCircleIcon width="15" height="15" className="feat-icon" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="plan-card-footer">
                <button
                  type="button"
                  className={`btn-enterprise btn-plan-select ${plan.recommended ? 'btn-enterprise-primary' : 'btn-enterprise-secondary'}`}
                  onClick={() => handleSubscribe(plan.tier)}
                  disabled={loading || isCurrentTier}
                >
                  {isCurrentTier ? (
                    'Active Plan'
                  ) : loading ? (
                    'Activating...'
                  ) : (
                    <>
                      <span>Select {plan.name}</span>
                      <ArrowRightIcon width="14" height="14" />
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SubscriptionPage;
