import express from "express";
import CampusRide from "../models/CampusRide.js";
import AwayRide from "../models/AwayRide.js";

const router = express.Router();

router.post("/glide-campus", async (req, res) => {
  try {
    const { source, destination } = req.body;

    if (!source || !destination) {
      return res.status(400).json({ message: "Source and destination are required" });
    }

    const newRide = await CampusRide.create({ source, destination });
    res.json({ message: "Campus ride created", ride: newRide });
  } catch (err) {
    res.status(500).json({ message: "Server Error", error: err.message });
  }
});


router.get("/glide-campus", async (req, res) => {
  try {
    const { source, destination } = req.query;

    const rides = await CampusRide.find({
      ...(source && { source }),
      ...(destination && { destination }),
    });

    res.json({ rides });
  } catch (err) {
    res.status(500).json({ message: "Server Error", error: err.message });
  }
});

router.post("/glide-away", async (req, res) => {
  try {
    const { source, destination, date, price, creator } = req.body;

    if (!source || !destination || !date || !price || !creator) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const newRide = await AwayRide.create({
      source,
      destination,
      date,
      price,
      creator,
      members: [creator],
    });

    res.json({ message: "Away ride group created", ride: newRide });
  } catch (err) {
    res.status(500).json({ message: "Server Error", error: err.message });
  }
});


router.put("/glide-away/join/:rideId", async (req, res) => {
  try {
    const { userId } = req.body;
    const { rideId } = req.params;

    const ride = await AwayRide.findById(rideId);
    if (!ride) return res.status(404).json({ message: "Ride not found" });

    if (ride.members.includes(userId)) {
      return res.status(400).json({ message: "User already in this ride" });
    }

    ride.members.push(userId);
    await ride.save();

    res.json({ message: "Joined ride successfully", ride });
  } catch (err) {
    res.status(500).json({ message: "Server Error", error: err.message });
  }
});

router.get("/glide-away", async (req, res) => {
  try {
    const { source, destination } = req.query;

    const rides = await AwayRide.find({
      ...(source && { source }),
      ...(destination && { destination }),
    }).populate("creator members", "name email"); 
    res.json({ rides });
  } catch (err) {
    res.status(500).json({ message: "Server Error", error: err.message });
  }
});

export default router;
