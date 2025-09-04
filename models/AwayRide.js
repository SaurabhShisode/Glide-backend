import mongoose from "mongoose";

const awayRideSchema = new mongoose.Schema({
  source: { type: String, required: true },
  destination: { type: String, required: true },
  date: { type: String, required: true }, 
  price: { type: Number, required: true }, 
  creator: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, 
  members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], 
  createdAt: { type: Date, default: Date.now }
});


awayRideSchema.virtual("splitPrice").get(function () {
  if (!this.members || this.members.length === 0) return this.price;
  return this.price / this.members.length;
});

export default mongoose.model("AwayRide", awayRideSchema);
