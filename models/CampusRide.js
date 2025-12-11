import mongoose from "mongoose";

const campusRideSchema = new mongoose.Schema({
  source: { type: String, required: true },

  createdAt: { type: Date, default: Date.now },

  creator: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "User", 
    required: true 
  },

  price: { type: Number, required: true },

  taker: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "User",
    default: null
  },

  bookedAt: { 
    type: Date,
    default: null 
  }
});

export default mongoose.model("CampusRide", campusRideSchema);
