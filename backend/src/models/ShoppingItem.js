import mongoose from 'mongoose';

const shoppingItemSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
    },
    quantity: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      enum: ['Dairy', 'Bakery', 'Cleaning', 'Produce', 'Personal', 'Grains', 'Beverages', 'Other'],
      default: 'Other',
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    done: {
      type: Boolean,
      default: false,
    },
    claimedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    claimedAt: {
      type: Date,
      default: null,
    },
    claimExpiresAt: {
      type: Date,
      default: null,
    },
    household: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: true,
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

shoppingItemSchema.index({ household: 1, done: 1 });

const ShoppingItem = mongoose.model('ShoppingItem', shoppingItemSchema);
export default ShoppingItem;
