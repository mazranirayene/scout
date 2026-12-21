const mongoose = require('mongoose');

const DEFAULT_EQUIPMENT_TYPES = ['Solo tent', 'Duo tent', 'Group tent'];

const equipmentTypeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Equipment name is required'],
      trim: true,
      unique: true,
      maxlength: [80, 'Equipment name must not exceed 80 characters'],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('EquipmentType', equipmentTypeSchema);
module.exports.DEFAULT_EQUIPMENT_TYPES = DEFAULT_EQUIPMENT_TYPES;
