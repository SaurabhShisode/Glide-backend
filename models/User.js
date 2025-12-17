// backend/models/user.js
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 6,
    },

    glidePoints: {
      type: Number,
      default: 0, 
    },

    tags: {
      type: [String], 
      default: [],
    },

    emailVerified: { type: Boolean, default: false },
  phoneVerified: { type: Boolean, default: false },
  phone: { type: String, default: null },

    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);
export default User;
