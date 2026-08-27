const express = require('express');
const router = express.Router();
const {
  getBudgets,
  createBudget,
  updateBudget,
  deleteBudget,
} = require('../controllers/budgetController');
const { protect } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// GET    /api/budgets    — list (optionally ?month=&year=), enriched with spent
// POST   /api/budgets    — create
router.route('/').get(getBudgets).post(createBudget);

// PUT    /api/budgets/:id  — update
// DELETE /api/budgets/:id  — delete
router.route('/:id').put(updateBudget).delete(deleteBudget);

module.exports = router;
