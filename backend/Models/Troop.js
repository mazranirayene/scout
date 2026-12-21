const mongoose = require('mongoose');

const STRUCTURE_ROLES = [
  'Assistant_Troop_Leader',
  'Troop_General_Secretary',
  'Troop_Equipment_Manager',
  'Troop_Song_Leader',
  'Troop_Treasurer',
];

const MAX_SIMPLE_PLACES = 15;
const MAX_MEMBERS_LIMIT = 500;
const MIN_FOUNDED_YEAR = 1900;

const structureSchema = new mongoose.Schema(
  {
    Assistant_Troop_Leader: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    Troop_General_Secretary: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    Troop_Equipment_Manager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    Troop_Song_Leader: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    Troop_Treasurer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { _id: false }
);

const leaderSlotSchema = new mongoose.Schema(
  {
    leader: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { _id: false }
);

const troopSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Troop name is required'],
      trim: true,
      maxlength: [80, 'Troop name must not exceed 80 characters'],
    },
    logo: {
      type: String,
      default: null,
    },
    foundedAt: {
      type: Date,
      required: [true, 'Creation date is required'],
    },
    maxMembers: {
      type: Number,
      required: [true, 'Maximum number of members is required'],
      min: [1, `Maximum number of members must be between 1 and ${MAX_MEMBERS_LIMIT}`],
      max: [MAX_MEMBERS_LIMIT, `Maximum number of members must be between 1 and ${MAX_MEMBERS_LIMIT}`],
    },
    troopLeader: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Troop Leader is required'],
    },
    leaders: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
    },
    structure: {
      type: structureSchema,
      default: () => ({}),
    },
    leaderSlots: {
      type: [leaderSlotSchema],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Troop', troopSchema);
module.exports.STRUCTURE_ROLES = STRUCTURE_ROLES;
module.exports.MAX_SIMPLE_PLACES = MAX_SIMPLE_PLACES;
module.exports.MAX_MEMBERS_LIMIT = MAX_MEMBERS_LIMIT;
module.exports.MIN_FOUNDED_YEAR = MIN_FOUNDED_YEAR;
