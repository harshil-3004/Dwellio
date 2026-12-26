import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Expense description is required'],
      trim: true,
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    category: {
      type: String,
      enum: ['Rent', 'Groceries', 'Utilities', 'Internet', 'Food', 'Household', 'Transport', 'Other'],
      default: 'Other',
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
    payer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Payer is required'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Creator is required'],
    },
    splitType: {
      type: String,
      enum: ['equal', 'custom', 'exact', 'percentage', 'shares'],
      default: 'equal',
    },
    shares: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        amountPaise: {
          type: Number,
          required: true,
          min: [1, 'Share must be at least 1 paisa'],
          validate: {
            validator: Number.isInteger,
            message: 'Share amountPaise must be an integer',
          },
        },
      },
    ],
    receipt: {
      type: String,
      default: null,
    },
    disputed: {
      type: Boolean,
      default: false,
    },
    disputedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    disputedAt: {
      type: Date,
      default: null,
    },
    disputeReason: {
      type: String,
      trim: true,
      maxlength: [300, 'Dispute reason cannot exceed 300 characters'],
      default: '',
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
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
    // Legacy support fields
    amount: {
      type: Number,
    },
    settled: {
      type: Boolean,
      default: false,
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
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
    household: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id;
        // Map amount for frontend consumption in rupees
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

// Virtual for rupees amount
expenseSchema.virtual('amountRupees').get(function () {
  return (this.amountPaise || 0) / 100;
});

// Indexes for high performance querying and idempotency
expenseSchema.index({ household: 1, status: 1, createdAt: -1 });
expenseSchema.index(
  { household: 1, clientRequestId: 1 },
  { unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } } }
);

const Expense = mongoose.model('Expense', expenseSchema);
export default Expense;
