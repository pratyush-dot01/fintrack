const express = require('express');
const router = express.Router();
const {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} = require('../controllers/transactionController');
const { protect } = require('../middleware/auth');

// All routes require authentication
router.use(protect);

// GET    /api/transactions        — list (with filtering & pagination)
// POST   /api/transactions        — create
router.route('/').get(getTransactions).post(createTransaction);

// PUT    /api/transactions/:id    — update
// DELETE /api/transactions/:id   — delete
router.route('/:id').put(updateTransaction).delete(deleteTransaction);

module.exports = router;
