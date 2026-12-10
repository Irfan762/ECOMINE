import api from './api';

export const chatService = {
  sendMessage: (message, context = {}, history = [], geminiApiKey = '') =>
    api.post('/chat/message', { message, context, history, geminiApiKey }),

  getSuggestions: (assessment, geminiApiKey = '', focusArea = 'all') =>
    api.post('/chat/suggestions', { assessment, geminiApiKey, focusArea }),

  validateKey: (apiKey) =>
    api.post('/chat/validate-key', { apiKey })
};

export default chatService;
