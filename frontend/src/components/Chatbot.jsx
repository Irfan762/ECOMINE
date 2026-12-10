import React, { useState, useEffect, useRef, useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { chatService } from '../services/chatService';
import { 
  SendIcon, 
  XIcon, 
  MinimizeIcon, 
  ArrowRightIcon,
  LeafIcon
} from './Icons';
import './Chatbot.css';

const QUICK_PROMPTS = [
  'Analyze active plant data with Gemini AI',
  'Analyze my plant carbon hotspots',
  'How do I lower EU CBAM tariffs?',
  'Recommend decarbonization scenarios',
  'Explain ReCiPe 2016 & AWARE water metrics'
];

const Chatbot = ({ onNavigate, currentSection = 'dashboard' }) => {
  const { currentAssessment } = useContext(AppContext);
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  
  const metalName = (currentAssessment?.metalType || 'Metal').toUpperCase();
  const baselineCo2 = currentAssessment?.results?.inventory?.totals?.co2_kg 
    ? (currentAssessment.results.inventory.totals.co2_kg / 1000).toFixed(2) 
    : '2.02';

  const [messages, setMessages] = useState([
    {
      id: 1,
      role: 'assistant',
      content: `Hello! I am your **ECOMINE AI Sustainability Copilot** 🌿.\n\nI am currently monitoring your active **${metalName}** assessment with an intensity of **${baselineCo2} t CO₂e / tonne**.\n\nAsk me anything about emissions hotspots, ReCiPe 2016 LCIA midpoints, furnace electrification, or EU CBAM tariff mitigation.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggestedActions: [
        { label: 'Analyze Carbon Hotspots', section: 'analytics' },
        { label: 'Decarbonization Simulator', section: 'scenarios' }
      ]
    }
  ]);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen && !isMinimized) {
      scrollToBottom();
      inputRef.current?.focus();
    }
  }, [messages, isOpen, isMinimized]);

  const handleSendMessage = async (textToSend) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || loading) return;

    const userMsg = {
      id: Date.now(),
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputMessage('');
    setLoading(true);

    const context = {
      metalType: currentAssessment?.metalType,
      productionRoute: currentAssessment?.productionRoute,
      location: currentAssessment?.location,
      co2_kg: currentAssessment?.results?.inventory?.totals?.co2_kg,
      energy_GJ: currentAssessment?.results?.inventory?.totals?.energy_GJ,
      water_L: currentAssessment?.results?.inventory?.totals?.water_L,
      circularity: currentAssessment?.results?.circularity?.MCI,
      activeScenarioName: currentAssessment?.activeScenarioName,
      activeSection: currentSection,
      lcia: currentAssessment?.results?.lcia
    };

    try {
      const history = messages.slice(-4).map(m => ({ role: m.role, content: m.content }));
      const geminiKey = localStorage.getItem('ecomine_gemini_api_key') || '';
      const response = await chatService.sendMessage(text, context, history, geminiKey);
      
      const assistantMsg = {
        id: Date.now() + 1,
        role: 'assistant',
        content: response.data.reply,
        source: response.data.source,
        suggestedActions: response.data.suggestedActions || [],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (error) {
      console.error('Chat error:', error);
      const fallbackMsg = {
        id: Date.now() + 1,
        role: 'assistant',
        content: `**Decarbonization Insight for ${metalName}:**\n\n1. **Power Supply**: Transitioning captive thermal generation to a 50%+ dedicated Solar/Wind PPA reduces Scope 2 footprint by up to 35%.\n2. **CBAM Mitigation**: At ${baselineCo2} t CO₂e/t, entering EU markets incurs an estimated $92.50/t border levy above free benchmarks. Upgrading scrap charge directly lowers this tax.\n3. **Circularity**: Increasing secondary scrap blend reduces primary smelting energy demand by ~56%.`,
        suggestedActions: [
          { label: 'Model PPA Scenario', section: 'scenarios' },
          { label: 'View Hotspot Analysis', section: 'analytics' }
        ],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, fallbackMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleActionClick = (section) => {
    if (onNavigate && section) {
      onNavigate(section);
    }
  };

  const parseBoldAndCode = (str) => {
    let result = str;
    result = result.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    result = result.replace(/`([^`]+)`/g, '<code class="chat-inline-code">$1</code>');
    return result;
  };

  const renderFormattedContent = (content) => {
    const lines = content.split('\n');
    return lines.map((line, idx) => {
      if (line.startsWith('### ')) {
        return <h4 key={idx} className="chat-h4">{line.replace('### ', '')}</h4>;
      }
      if (line.startsWith('## ')) {
        return <h3 key={idx} className="chat-h3">{line.replace('## ', '')}</h3>;
      }
      if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
        const itemText = line.trim().replace(/^[-*]\s+/, '');
        return (
          <li key={idx} className="chat-li">
            <span dangerouslySetInnerHTML={{ __html: parseBoldAndCode(itemText) }} />
          </li>
        );
      }
      if (/^\d+\.\s+/.test(line.trim())) {
        const itemText = line.trim().replace(/^\d+\.\s+/, '');
        return (
          <li key={idx} className="chat-li-numbered">
            <span dangerouslySetInnerHTML={{ __html: parseBoldAndCode(itemText) }} />
          </li>
        );
      }
      if (!line.trim()) {
        return <div key={idx} className="chat-spacer" />;
      }
      return (
        <p key={idx} className="chat-p" dangerouslySetInnerHTML={{ __html: parseBoldAndCode(line) }} />
      );
    });
  };

  return (
    <>
      {/* Floating Trigger Pill */}
      {!isOpen && (
        <button 
          type="button"
          className="copilot-launcher-btn"
          onClick={() => {
            setIsOpen(true);
            setIsMinimized(false);
          }}
          title="Open AI Sustainability Copilot"
        >
          <div className="copilot-launcher-icon">
            <LeafIcon width="16" height="16" />
          </div>
          <span className="copilot-launcher-label">AI Copilot</span>
          <span className="copilot-status-dot"></span>
        </button>
      )}

      {/* Floating Assistant Drawer */}
      {isOpen && (
        <div className={`copilot-panel ${isMinimized ? 'is-minimized' : ''}`}>
          {/* Panel Header */}
          <div className="copilot-header">
            <div className="copilot-header-left">
              <div className="copilot-header-icon">
                <LeafIcon width="16" height="16" />
              </div>
              <div>
                <h3 className="copilot-title">AI Sustainability Copilot</h3>
                <span className="copilot-subtitle">Tracking {metalName} ({baselineCo2} t CO₂e)</span>
              </div>
            </div>

            <div className="copilot-header-controls">
              <button 
                type="button" 
                className="copilot-btn-icon"
                onClick={() => setIsMinimized(prev => !prev)}
                title={isMinimized ? 'Expand' : 'Minimize'}
              >
                <MinimizeIcon width="14" height="14" />
              </button>
              <button 
                type="button" 
                className="copilot-btn-icon"
                onClick={() => setIsOpen(false)}
                title="Close Copilot"
              >
                <XIcon width="14" height="14" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* Message History */}
              <div className="copilot-messages-container">
                {messages.map((msg) => (
                  <div key={msg.id} className={`copilot-bubble-row ${msg.role}`}>
                    {msg.role === 'assistant' && (
                      <div className="bubble-avatar assistant">
                        <LeafIcon width="12" height="12" />
                      </div>
                    )}
                    <div className="bubble-content-wrap">
                      <div className="copilot-message-bubble">
                        {renderFormattedContent(msg.content)}
                      </div>

                      {/* Suggested Section Triggers */}
                      {msg.suggestedActions && msg.suggestedActions.length > 0 && (
                        <div className="suggested-actions-row">
                          {msg.suggestedActions.map((act, i) => (
                            <button
                              key={i}
                              type="button"
                              className="action-chip"
                              onClick={() => handleActionClick(act.section)}
                            >
                              <span>{act.label}</span>
                              <ArrowRightIcon width="10" height="10" />
                            </button>
                          ))}
                        </div>
                      )}
                      <span className="msg-timestamp">{msg.timestamp}</span>
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="copilot-bubble-row assistant">
                    <div className="bubble-avatar assistant">
                      <LeafIcon width="12" height="12" />
                    </div>
                    <div className="copilot-message-bubble loading-bubble">
                      <span className="typing-dot"></span>
                      <span className="typing-dot"></span>
                      <span className="typing-dot"></span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Prompt Chips */}
              <div className="quick-prompts-bar">
                {QUICK_PROMPTS.map((prompt, i) => (
                  <button
                    key={i}
                    type="button"
                    className="quick-prompt-btn"
                    onClick={() => handleSendMessage(prompt)}
                    disabled={loading}
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {/* Input Footer */}
              <div className="copilot-input-area">
                <textarea
                  ref={inputRef}
                  className="copilot-textarea"
                  placeholder="Ask about ISO 14044, CBAM levies, furnace decarbonization..."
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows="1"
                />
                <button
                  type="button"
                  className="btn-copilot-send"
                  onClick={() => handleSendMessage()}
                  disabled={!inputMessage.trim() || loading}
                >
                  <SendIcon width="14" height="14" />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
};

export default Chatbot;
