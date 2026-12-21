const express = require('express');
const router = express.Router();
const { protect, requireActive, requireRole } = require('../middlewares/auth');
const troopUpload = require('../middlewares/troopUpload');
const troopController = require('../controllers/troopController');
const troopReportController = require('../controllers/troopReportController');

const ADMIN_ROLES = ['Scout_Group_Leader', 'Assistant_Scout_Group_Leader'];
const MANAGER_ROLES = [...ADMIN_ROLES, 'Troop_Leader'];
const REPORT_ROLES = [...MANAGER_ROLES, 'Leader', 'Troop_General_Secretary'];

router.get('/', protect, requireActive, requireRole(...ADMIN_ROLES), troopController.listTroops);
router.get('/mine', protect, requireActive, requireRole('Troop_Leader'), troopController.listMyTroops);
router.get('/secretary', protect, requireActive, troopController.listSecretaryTroops);
router.get(
  '/options',
  protect,
  requireActive,
  requireRole(...MANAGER_ROLES),
  troopController.getTroopOptions
);
router.post(
  '/',
  protect,
  requireActive,
  requireRole(...ADMIN_ROLES),
  troopUpload.single('logo'),
  troopController.createTroop
);

router.get('/:troopId', protect, requireActive, requireRole(...MANAGER_ROLES), troopController.getTroop);
router.put(
  '/:troopId',
  protect,
  requireActive,
  requireRole(...MANAGER_ROLES),
  troopUpload.single('logo'),
  troopController.updateTroop
);
router.delete(
  '/:troopId',
  protect,
  requireActive,
  requireRole(...ADMIN_ROLES),
  troopController.deleteTroop
);

router.post(
  '/:troopId/leaders',
  protect,
  requireActive,
  requireRole(...MANAGER_ROLES),
  troopController.addLeader
);
router.delete(
  '/:troopId/leaders/:userId',
  protect,
  requireActive,
  requireRole(...MANAGER_ROLES),
  troopController.removeLeader
);
router.put(
  '/:troopId/structure',
  protect,
  requireActive,
  requireRole(...MANAGER_ROLES),
  troopController.updateStructure
);

router.get(
  '/:troopId/reports',
  protect,
  requireActive,
  requireRole(...REPORT_ROLES),
  troopReportController.listTroopReports
);
router.post(
  '/:troopId/reports',
  protect,
  requireActive,
  requireRole(...REPORT_ROLES),
  troopReportController.createTroopReport
);
router.put(
  '/:troopId/reports/:reportId',
  protect,
  requireActive,
  requireRole(...REPORT_ROLES),
  troopReportController.updateTroopReport
);
router.delete(
  '/:troopId/reports/:reportId',
  protect,
  requireActive,
  requireRole(...REPORT_ROLES),
  troopReportController.deleteTroopReport
);

module.exports = router;
