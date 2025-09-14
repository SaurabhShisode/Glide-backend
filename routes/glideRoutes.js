import express from "express";
import CampusRide from "../models/CampusRide.js";
import AwayRide from "../models/AwayRide.js";

const router = express.Router();

router.post("/glide-campus", async (req, res) => {
  try {
    const { source, creator } = req.body;
    if (!source || !creator) {
      return res.status(400).json({ message: "Source and creator are required" });
    }
    const newRide = await CampusRide.create({ source, creator });
    res.json({ message: "Campus ride created", ride: newRide });
  } catch (err) {
    res.status(500).json({ message: "Server Error", error: err.message });
  }
});

router.get("/glide-campus", async (req, res) => {
  try {
    const { source } = req.query;

    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

    const matchQuery = {
      ...(source && { source }),
    };

    const [rides, stats] = await Promise.all([
      CampusRide.find(matchQuery)
        .populate("creator", "name email tags") 
        .populate("taker", "name email"),
      CampusRide.aggregate([
        {
          $match: {
            ...matchQuery,
            taker: { $exists: true, $ne: null },
            createdAt: { $gte: oneMonthAgo },
          },
        },
        {
          $group: {
            _id: "$source",
            monthlyUsageCount: { $sum: 1 },
          },
        },
      ]),
    ]);

  
    const statsMap = new Map(
      stats.map((item) => [item._id, item.monthlyUsageCount])
    );


    const ridesWithDetails = rides.map((ride) => ({
      ...ride.toObject(),
      monthlyUsageCount: statsMap.get(ride.source) || 0,
      creatorInfo: {
        name: ride.creator?.name,
        email: ride.creator?.email,
        tags: ride.creator?.tags || [], 
      },
    }));
   

    res.json({ rides: ridesWithDetails });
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
      ...(source && { source: { $regex: new RegExp(`^${source}$`, "i") } }),
      ...(destination && { destination: { $regex: new RegExp(`^${destination}$`, "i") } }),
    }).populate("creator members", "name email");

  
    const ridesWithCount = rides.map((ride) => ({
      ...ride.toObject(),
      memberCount: ride.members?.length || 0,
    }));

    res.json({ rides: ridesWithCount });
  } catch (err) {
    res.status(500).json({ message: "Server Error", error: err.message });
  }
});


export default router;
