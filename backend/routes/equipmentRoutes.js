const express = require('express');
const router = express.Router();
const equipmentUpload = require('../middlewares/equipmentUpload');
const {
  listEquipment,
  createEquipmentType,
  updateEquipmentType,
  deleteEquipmentType,
  listAssignableUsers,
  getEquipment,
  createEquipmentItem,
  updateEquipmentItem,
  deleteEquipmentItem,
} = require('../controllers/equipmentController');
const { protect, requireActive, requireRole } = require('../middlewares/auth');

const EQUIPMENT_MANAGERS = ['Scout_Group_Leader', 'Assistant_Scout_Group_Leader', 'Equipment_Manager'];

router.use(protect, requireActive, requireRole(...EQUIPMENT_MANAGERS));

router.get('/', listEquipment);
router.post('/', createEquipmentType);
router.get('/assignable-users', listAssignableUsers);
router.post('/:typeId/items', equipmentUpload.single('photo'), createEquipmentItem);
router.put('/items/:itemId', equipmentUpload.single('photo'), updateEquipmentItem);
router.delete('/items/:itemId', deleteEquipmentItem);
router.put('/:typeId', updateEquipmentType);
router.delete('/:typeId', deleteEquipmentType);
router.get('/:typeId', getEquipment);

module.exports = router;
