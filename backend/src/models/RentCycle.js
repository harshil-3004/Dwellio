import mongoose from 'mongoose';

const rentEntrySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    moveInDate: { type: String, default: null },
    moveOutDate: { type: String, default: null },
    daysStayed: { type: Number, required: true, min: 0 },
    baseSharePaise: { type: Number, required: true, min: 0 },
    proratedPaise: { type: Number, required: true, min: 0 },
    vacantSharePaise: { type: Number, default: 0, min: 0 },
    totalPaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['pending', 'paid'],
      default: 'pending',
    },
    paidAt: { type: Date, default: null },
  },
  { _id: false }
);

const rentCycleSchema = new mongoose.Schema(
  {
    household: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: true,
    },
    month: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}$/, 'Month must be YYYY-MM'],
    },
    daysInMonth: { type: Number, required: true },
    monthlyRentPaise: { type: Number, required: true },
    vacantHandling: {
      type: String,
      enum: ['split', 'unallocated'],
      default: 'unallocated',
    },
    vacantTotalPaise: { type: Number, default: 0 },
    unallocatedPaise: { type: Number, default: 0 },
    allocatedTotalPaise: { type: Number, required: true },
    payer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    linkedExpense: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Expense',
      default: null,
    },
    entries: {
      type: [rentEntrySchema],
      default: [],
    },
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    confirmedAt: {
      type: Date,
      default: Date.now,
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

rentCycleSchema.index({ household: 1, month: 1 }, { unique: true });

const RentCycle = mongoose.model('RentCycle', rentCycleSchema);
export default RentCycle;
