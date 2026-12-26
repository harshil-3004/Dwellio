import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const MEMBER_COLORS = ['#243B36', '#4A7C6A', '#8B6B4A', '#6B4A8B', '#6B8FAB', '#AB6B8F', '#8FAB6B', '#C4A35A'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [50, 'Name cannot exceed 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false, // Never return password by default
    },
    role: {
      type: String,
      enum: ['Admin', 'Member'],
      default: 'Member',
    },
    color: {
      type: String,
      default: function () {
        return MEMBER_COLORS[Math.floor(Math.random() * MEMBER_COLORS.length)];
      },
    },
    avatar: {
      type: String,
      default: null,
    },
    upiId: {
      type: String,
      trim: true,
      default: '',
      maxlength: [80, 'UPI ID cannot exceed 80 characters'],
    },
    household: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Household',
      default: null,
    },
    joined: {
      type: Date,
      default: Date.now,
    },
    moveInDate: {
      type: String,
      default: null,
    },
    moveOutDate: {
      type: String,
      default: null,
    },
    theme: {
      type: String,
      enum: ['light', 'dark'],
      default: 'light',
    },
    notificationPreferences: {
      expense: { type: Boolean, default: true },
      bill: { type: Boolean, default: true },
      chore: { type: Boolean, default: true },
      announcement: { type: Boolean, default: true },
      shopping: { type: Boolean, default: true },
      meal: { type: Boolean, default: true },
    },
    resetPasswordToken: {
      type: String,
      default: null,
      select: false,
    },
    resetPasswordExpires: {
      type: Date,
      default: null,
      select: false,
    },
    passwordChangedAt: {
      type: Date,
      default: null,
      select: false,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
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
        delete ret.password;
        delete ret.resetPasswordToken;
        delete ret.resetPasswordExpires;
        delete ret.passwordChangedAt;
        delete ret.tokenVersion;
        delete ret.isDeleted;
        delete ret.deletedAt;
        // Format joined as 'Mon YYYY' for frontend compatibility
        if (ret.joined) {
          const d = new Date(ret.joined);
          ret.joined = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        }
        return ret;
      },
    },
  }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

// Compare candidate password with stored hash
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model('User', userSchema);
export default User;
