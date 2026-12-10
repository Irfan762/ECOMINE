const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');

// POST /api/chat/message - Copilot message
router.post('/message', chatController.sendMessage);

// POST /api/chat/suggestions - Gemini AI / Expert LCA plant data analysis & suggestions
router.post('/suggestions', chatController.getSuggestions);

// POST /api/chat/validate-key - Validate user-provided Gemini API key
router.post('/validate-key', chatController.validateGeminiKey);

module.exports = router;
