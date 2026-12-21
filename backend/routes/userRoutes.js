const express = require('express');
const router = express.Router();
const {
  listUsers,
  getPendingRequests,
  getUser,
  updateRoles,
  updateStatus,
  approveRequest,
  rejectRequest,
} = require('../controllers/userController');
const { protect, requireActive, requireRole } = require('../middlewares/auth');

router.use(
  protect,
  requireActive,
  requireRole('Scout_Group_Leader', 'Assistant_Scout_Group_Leader')
);

router.get('/', listUsers);
router.get('/pending-requests', getPendingRequests);
router.get('/:id', getUser);
router.patch('/:id/roles', updateRoles);
router.patch('/:id/status', updateStatus);
router.patch('/:id/approve', approveRequest);
router.patch('/:id/reject', rejectRequest);

module.exports = router;
