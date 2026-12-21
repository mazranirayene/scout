const express = require('express');
const router = express.Router();
const { protect, requireActive, requireRole } = require('../middlewares/auth');
const receiptUpload = require('../middlewares/receiptUpload');
const {
  listTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  listReports,
  getReport,
  createReport,
  updateReport,
  deleteReport,
} = require('../controllers/financeController');

const FINANCE_ROLES = ['Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'Treasurer'];

router.use(protect, requireActive, requireRole(...FINANCE_ROLES));

router.get('/transactions', listTransactions);
router.post('/transactions', receiptUpload.single('receipt'), createTransaction);
router.put('/transactions/:transactionId', receiptUpload.single('receipt'), updateTransaction);
router.delete('/transactions/:transactionId', deleteTransaction);

router.get('/reports', listReports);
router.post('/reports', createReport);
router.get('/reports/:reportId', getReport);
router.put('/reports/:reportId', updateReport);
router.delete('/reports/:reportId', deleteReport);

module.exports = router;
