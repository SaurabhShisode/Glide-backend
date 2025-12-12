import express from "express";
import CampusRide from "../models/CampusRide.js";
import AwayRide from "../models/AwayRide.js";
import User from "../models/User.js";
import { sendEmail } from "../utils/sendEmail.js";

const router = express.Router();

router.post("/glide-campus", async (req, res) => {
  try {
    const { source, creator, price } = req.body;

    if (!source || !creator || !price) {
      return res.status(400).json({
        message: "Source, creator and price are required"
      });
    }

    const newRide = await CampusRide.create({
      source,
      creator,
      price
    });

    res.json({
      message: "Campus ride created",
      ride: newRide
    });
  } catch (err) {
    res.status(500).json({
      message: "Server Error",
      error: err.message
    });
  }
});



router.put("/glide-campus/book/:rideId", async (req, res) => {
  try {
    const { rideId } = req.params;
    const { userId } = req.body;

    const ride = await CampusRide.findById(rideId).populate("creator taker");
    if (!ride) {
      return res.status(404).json({ message: "Ride not found" });
    }

    if (ride.taker) {
      return res.status(400).json({ message: "This Glide is already booked" });
    }

    ride.taker = userId;
    ride.bookedAt = new Date();
    await ride.save();

    const taker = await User.findById(userId);
    const creator = ride.creator;

    if (!taker || !creator) {
      return res.status(500).json({ message: "User info missing" });
    }

    const ownerMail = {
      to: creator.email,
      subject: "Your Glide was booked",
      html: `
        <h2>Hi ${creator.name},</h2>
        <p>Your Glide from <b>${ride.source}</b> has been booked.</p>
        <p>Booker: ${taker.name} (${taker.email})</p>
      `
    };

    const takerMail = {
      to: taker.email,
      subject: "Glide Booking Confirmed",
      html: `
        <h2>Hi ${taker.name},</h2>
        <p>You booked a Glide from <b>${ride.source}</b>.</p>
        <p>Owner: ${creator.name} (${creator.email})</p>
      `
    };


    await Promise.all([sendEmail(ownerMail), sendEmail(takerMail)]);

    return res.json({
      message: "Glide booked successfully",
      ride
    });
  } catch (err) {
    return res.status(500).json({
      message: "Server Error",
      error: err.message
    });
  }
});



router.get("/glide-campus", async (req, res) => {
  try {
    const { source } = req.query;

    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

    const matchQuery = {
      ...(source && { source }),
      taker: null
    };

    const [rides, stats] = await Promise.all([
      CampusRide.find(matchQuery)
        .populate("creator", "name email tags")
        .populate("taker", "name email"),

      CampusRide.aggregate([
        {
          $match: {
            taker: { $ne: null },
            createdAt: { $gte: oneMonthAgo }
          }
        },
        {
          $group: {
            _id: "$source",
            monthlyUsageCount: { $sum: 1 }
          }
        }
      ])
    ]);

    const statsMap = new Map(stats.map(s => [s._id, s.monthlyUsageCount]));

    const ridesWithDetails = rides.map(ride => ({
      ...ride.toObject(),
      monthlyUsageCount: statsMap.get(ride.source) || 0
    }));

    res.json({ rides: ridesWithDetails });
  } catch (err) {
    res.status(500).json({
      message: "Server Error",
      error: err.message
    });
  }
});


router.get("/glide/history/:userId", async (req, res) => {
  try {
    const { userId } = req.params;


    const taken = await CampusRide.find({
      taker: userId
    })
      .populate("creator")
      .populate("taker");


    const posted = await CampusRide.find({
      creator: userId,
      taker: { $ne: null }
    })
      .populate("creator")
      .populate("taker");

    res.json({ taken, posted });
  } catch (err) {
    res.status(500).json({
      message: "Server Error",
      error: err.message
    });
  }
});

router.get("/profile/stats/:userId", async (req, res) => {
  try {
    const { userId } = req.params;

    const today = new Date();
    const year = today.getFullYear();

    const startOfYear = new Date(year, 0, 1);
    const startOfMonth = new Date(year, today.getMonth(), 1);

    const campusRides = await CampusRide.find({
      $or: [
        { taker: userId },
        { creator: userId, taker: { $ne: null } }
      ],
      bookedAt: { $ne: null, $gte: startOfYear, $lte: today }
    });

    const awayRides = await AwayRide.find({
      $or: [
        { creator: userId },
        { members: userId }
      ],
      createdAt: { $gte: startOfYear, $lte: today }
    });

    let takenMonth = 0;
    let postedMonth = 0;

    const heatmap = {};

    for (const r of campusRides) {
      const date = r.bookedAt.toISOString().split("T")[0];

      if (!heatmap[date]) heatmap[date] = { taken: 0, posted: 0 };

      const isTaken = r.taker?.toString() === userId;
      const isPosted = r.creator?.toString() === userId && r.taker;

      if (isTaken) {
        heatmap[date].taken++;
        if (r.bookedAt >= startOfMonth) takenMonth++;
      }

      if (isPosted) {
        heatmap[date].posted++;
        if (r.bookedAt >= startOfMonth) postedMonth++;
      }
    }

 
    for (const r of awayRides) {
      const date = r.createdAt.toISOString().split("T")[0];

      if (!heatmap[date]) heatmap[date] = { taken: 0, posted: 0 };

      const isCreator = r.creator.toString() === userId;
      const isMember = r.members.some(m => m.toString() === userId);

      if (isCreator) {
        heatmap[date].posted++;
        if (r.createdAt >= startOfMonth) postedMonth++;
      }

      if (isMember && !isCreator) {
        heatmap[date].taken++;
        if (r.createdAt >= startOfMonth) takenMonth++;
      }
    }

    const heatmapArr = Object.entries(heatmap).map(([date, val]) => ({
      date,
      taken: val.taken,
      posted: val.posted
    }));

    res.json({
      stats: {
        takenMonth,
        postedMonth,

        takenTotal:
          campusRides.filter(r => r.taker?.toString() === userId).length +
          awayRides.filter(
            r => r.members.some(m => m.toString() === userId) && r.creator.toString() !== userId
          ).length,

        postedTotal:
          campusRides.filter(r => r.creator?.toString() === userId && r.taker).length +
          awayRides.filter(r => r.creator.toString() === userId).length
      },

      heatmap: heatmapArr
    });

  } catch (err) {
    res.status(500).json({
      message: "Error fetching profile stats",
      error: err.message
    });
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

    const ride = await AwayRide.findById(rideId).populate("creator members");
    if (!ride) return res.status(404).json({ message: "Ride not found" });

    if (ride.members.some(m => m._id.toString() === userId)) {
      return res.status(400).json({ message: "User already in this ride" });
    }

    ride.members.push(userId);
    await ride.save();

    const joiner = await User.findById(userId);
    const creator = ride.creator;

    if (joiner && creator) {
      const price = ride.splitPrice ? ride.splitPrice.toFixed(2) : ride.price.toFixed(2);


      const joinerMailOptions = {
        from: process.env.EMAIL_USER,
        to: joiner.email,
        subject: "You joined a ride 🚗✨",
        html: `
          <h2>Hi ${joiner.name},</h2>
          <p>You successfully joined the ride from <b>${ride.source}</b> to <b>${ride.destination}</b> on <b>${ride.date}</b>.</p>
          <p><b>Price per member:</b> ₹${price}</p>
          <p>Safe travels!</p>
        `,
      };

    
      const creatorMailOptions = {
        from: process.env.EMAIL_USER,
        to: creator.email,
        subject: "New member joined your ride 🎉",
        html: `
          <h2>Hi ${creator.name},</h2>
          <p>${joiner.name} just joined your ride from <b>${ride.source}</b> to <b>${ride.destination}</b> on <b>${ride.date}</b>.</p>
          <p>Now you have <b>${ride.members.length}</b> member(s) in your ride.</p>
        `,
      };


    }

    res.json({ message: "Joined ride successfully & emails sent", ride });

  } catch (err) {
    console.error(err);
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
    console.error("Join Ride Error:", err);
    res.status(500).json({ message: "Server Error", error: err.message, stack: err.stack });
  }

});


export default router;
