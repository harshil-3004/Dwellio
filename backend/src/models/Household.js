import mongoose from 'mongoose';
import crypto from 'crypto';

const householdSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Household name is required'],
      trim: true,
    },
    shortName: {
      type: String,
      required: [true, 'Short name is required'],
      uppercase: true,
      trim: true,
      maxlength: 5,
    },
    location: {
      type: String,
      default: '',
    },
    address: {
      type: String,
      default: '',
    },
    established: {
      type: String,
      default: function () {
        const d = new Date();
        return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      },
    },
    wifi: {
      name: { type: String, default: '' },
      password: { type: String, default: '' },
    },
    security: {
      gateCode: { type: String, default: '' },
      note: { type: String, default: '' },
    },
    houseRules: {
      type: [String],
      default: [],
    },
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    inviteCode: {
      type: String,
      default: null,
    },
    inviteToken: {
      type: String,
      default: null,
    },
    inviteExpiresAt: {
      type: Date,
      default: null,
    },
    smartSettlementEnabled: {
      type: Boolean,
      default: false,
    },
    categorySkipAway: {
      Rent: { type: Boolean, default: false },
      Groceries: { type: Boolean, default: true },
      Utilities: { type: Boolean, default: false },
      Internet: { type: Boolean, default: false },
      Food: { type: Boolean, default: true },
      Household: { type: Boolean, default: false },
      Transport: { type: Boolean, default: false },
      Other: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

/**
 * Generate a new invite code (format: SHORTNAME-XXXX) and token.
 * Valid for 24 hours.
 */
householdSchema.methods.generateInviteCode = function () {
  const code = `${this.shortName}-${crypto.randomInt(1000, 9999)}`;
  this.inviteCode = code;
  this.inviteToken = crypto.randomBytes(16).toString('hex');
  this.inviteExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return { inviteCode: code, inviteToken: this.inviteToken, expiresAt: this.inviteExpiresAt };
};

householdSchema.index({ inviteCode: 1 });
householdSchema.index({ inviteToken: 1 });

const Household = mongoose.model('Household', householdSchema);
export default Household;
