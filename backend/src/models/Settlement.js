import mongoose from 'mongoose';

const settlementSchema = new mongoose.Schema(
  {
    household: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: true,
      index: true,
    },
    from: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Payer (from) is required'],
    },
    to: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Recipient (to) is required'],
    },
    amountPaise: {
      type: Number,
      required: [true, 'Amount in paise is required'],
      min: [1, 'Amount must be at least 1 paisa'],
      validate: {
        validator: Number.isInteger,
        message: 'amountPaise must be an integer',
      },
    },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'Cash', 'Bank Transfer', 'Other'],
      default: 'UPI',
    },
    note: {
      type: String,
      trim: true,
      default: '',
      maxlength: [200, 'Note cannot exceed 200 characters'],
    },
    proof: {
      type: String,
      default: null,
    },
    relatedExpenses: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Expense',
      },
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'deleted'],
      default: 'active',
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    clientRequestId: {
      type: String,
      default: null,
    },
    date: {
      type: String,
      default: () => new Date().toISOString().split('T')[0],
    },
    time: {
      type: String,
      default: () =>
        new Date().toLocaleTimeString('en-IN', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }),
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id;
        if (ret.amountPaise !== undefined) {
          ret.amount = ret.amountPaise / 100;
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

settlementSchema.virtual('amountRupees').get(function () {
  return (this.amountPaise || 0) / 100;
});

settlementSchema.index({ household: 1, status: 1, createdAt: -1 });
settlementSchema.index(
  { household: 1, clientRequestId: 1 },
  { unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } } }
);

const Settlement = mongoose.model('Settlement', settlementSchema);
export default Settlement;
