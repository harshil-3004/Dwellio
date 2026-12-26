import mongoose from 'mongoose';

const attendeeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['in', 'out'],
      default: 'in',
    },
    guestCount: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
  },
  { _id: false }
);

const mealSchema = new mongoose.Schema(
  {
    household: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      required: true,
    },
    date: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'],
    },
    mealType: {
      type: String,
      enum: ['breakfast', 'lunch', 'dinner'],
      required: true,
    },
    menu: {
      type: String,
      trim: true,
      default: '',
      maxlength: [160, 'Menu cannot exceed 160 characters'],
    },
    cookNote: {
      type: String,
      trim: true,
      default: '',
      maxlength: [200, 'Cook note cannot exceed 200 characters'],
    },
    attendees: {
      type: [attendeeSchema],
      default: [],
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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

mealSchema.index({ household: 1, date: 1, mealType: 1 }, { unique: true });

const Meal = mongoose.model('Meal', mealSchema);
export default Meal;
