const express = require('express');
const router = express.Router();
const {
  getSubscriptions,
  createSubscription,
  updateSubscription,
  toggleSubscription,
  paySubscription,
  deleteSubscription,
} = require('../controllers/subscriptionController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.route('/').get(getSubscriptions).post(createSubscription);
router.route('/:id').put(updateSubscription).delete(deleteSubscription);
router.patch('/:id/toggle', toggleSubscription);
router.post('/:id/pay', paySubscription);

module.exports = router;
