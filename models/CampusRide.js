import mongoose from "mongoose";

const campusRideSchema = new mongoose.Schema({
  source: { type: String, required: true },
  destination: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model("CampusRide", campusRideSchema);
