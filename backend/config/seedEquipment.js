const EquipmentType = require('../Models/EquipmentType');
const { DEFAULT_EQUIPMENT_TYPES } = EquipmentType;

const seedDefaultEquipment = async () => {
  const existing = await EquipmentType.countDocuments();
  if (existing > 0) {
    console.log('Équipements par défaut déjà présents');
    return;
  }
  for (const name of DEFAULT_EQUIPMENT_TYPES) {
    await EquipmentType.updateOne({ name }, { $setOnInsert: { name } }, { upsert: true });
  }
  console.log(`Équipements par défaut prêts (${DEFAULT_EQUIPMENT_TYPES.join(', ')})`);
};

module.exports = seedDefaultEquipment;
