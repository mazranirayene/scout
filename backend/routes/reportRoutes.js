const express = require('express');
const router = express.Router();
const { protect, requireActive, requireRole } = require('../middlewares/auth');
const {
  listReports,
  getReport,
  createReport,
  updateReport,
  deleteReport,
} = require('../controllers/reportController');

const REPORT_ROLES = ['Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'General_Secretary'];

router.use(protect, requireActive, requireRole(...REPORT_ROLES));

router.get('/', listReports);
router.post('/', createReport);
router.get('/:reportId', getReport);
router.put('/:reportId', updateReport);
router.delete('/:reportId', deleteReport);

module.exports = router;
