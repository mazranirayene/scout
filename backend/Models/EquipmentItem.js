const mongoose = require('mongoose');

const EQUIPMENT_STATUSES = ['available', 'broken', 'maintenance', 'in_use'];
const DEFAULT_EQUIPMENT_PHOTO = '/uploads/default-equipment.svg';

const equipmentItemSchema = new mongoose.Schema(
  {
    type: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EquipmentType',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Equipment name is required'],
      trim: true,
      maxlength: [80, 'Equipment name must not exceed 80 characters'],
    },
    photo: {
      type: String,
      default: DEFAULT_EQUIPMENT_PHOTO,
    },
    status: {
      type: String,
      enum: EQUIPMENT_STATUSES,
      default: 'available',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('EquipmentItem', equipmentItemSchema);
module.exports.EQUIPMENT_STATUSES = EQUIPMENT_STATUSES;
module.exports.DEFAULT_EQUIPMENT_PHOTO = DEFAULT_EQUIPMENT_PHOTO;
