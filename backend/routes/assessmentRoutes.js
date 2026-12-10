const express = require('express');
const { body, validationResult } = require('express-validator');
const {
  createAssessment,
  getAssessments,
  getAssessment,
  deleteAssessment,
  exportAssessment
} = require('../controllers/assessmentController');
const { verifyToken } = require('../middleware/authMiddleware');
const { checkSubscription } = require('../middleware/subscriptionMiddleware');

const router = express.Router();

router.use(verifyToken);
router.use(checkSubscription);

// Create Assessment Validation Middleware
const validateAssessment = [
  body('metalType', 'Valid metal type required (aluminum, copper, steel)')
    .trim()
    .toLowerCase()
    .isIn(['aluminum', 'copper', 'steel']),
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0]?.msg || 'Validation failed' });
    }
    next();
  }
];

// Create Assessment
router.post('/', validateAssessment, createAssessment);

// Get Assessments
router.get('/', getAssessments);

// Get Single Assessment
router.get('/:id', getAssessment);

// Delete Assessment
router.delete('/:id', deleteAssessment);

// Export Assessment
router.get('/:id/export', exportAssessment);

module.exports = router;
