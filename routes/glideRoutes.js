import express from "express";
import CampusRide from "../models/CampusRide.js";
import AwayRide from "../models/AwayRide.js";
import User from "../models/User.js";

import { sendEmail } from "../utils/sendEmail.js";


const router = express.Router();


router.put("/glide-campus/book/:rideId", async (req, res) => {
  try {
    console.log("Hit /book endpoint");

    const { userId } = req.body;
    const { rideId } = req.params;

    console.log("RideId:", rideId, "UserId:", userId);

    const ride = await CampusRide.findById(rideId).populate("creator taker");

    console.log("Ride found:", !!ride);

    if (!ride) {
      return res.status(404).json({ message: "Ride not found" });
    }

    if (ride.taker) {
      return res.status(400).json({ message: "This Glide is already booked" });
    }

    ride.taker = userId;
    ride.bookedAt = Date.now();
    await ride.save();

    console.log("Ride saved");

    const taker = await User.findById(userId);
    const creator = await User.findById(ride.creator);

    console.log("Taker found:", !!taker, "Creator found:", !!creator);

    if (!taker || !creator) {
      return res.status(500).json({ message: "User info missing" });
    }

    console.log("Sending owner email...");
    await sendEmail({
      to: creator.email,
      subject: "Your Glide has been booked",
      html: `
        <h2>Hello ${creator.name},</h2>
        <p>Your Glide from <b>${ride.source}</b> has just been booked.</p>
        <h3>Booker Details:</h3>
        <p><b>Name:</b> ${taker.name}</p>
        <p><b>Email:</b> ${taker.email}</p>
      `,
    });

    console.log("Owner email sent");

    console.log("Sending taker email...");
    await sendEmail({
      to: taker.email,
      subject: "Your Glide Booking is Confirmed",
      html: `
        <h2>Hello ${taker.name},</h2>
        <p>You booked a Glide from <b>${ride.source}</b>.</p>
        <h3>Owner Details:</h3>
        <p><b>Name:</b> ${creator.name}</p>
        <p><b>Email:</b> ${creator.email}</p>
      `,
    });

    console.log("Taker email sent");

    res.json({ message: "Glide booked successfully", ride });

  } catch (err) {
    console.error("Booking error:", err);
    res.status(500).json({ message: "Server Error", error: err.message });
  }
});


router.post("/glide-campus", async (req, res) => {
  try {
    const { source, creator, price } = req.body;

    if (!source || !creator || !price) {
      return res.status(400).json({ 
        message: "Source, creator and price are required" 
      });
    }

    const newRide = await CampusRide.create({ source, creator, price });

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

router.get("/glide-campus", async (req, res) => {
  try {
    const { source } = req.query;

    const oneMonthAgo = new Date();
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);

    const matchQuery = {
  ...(source && { source }),
  taker: { $exists: false },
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

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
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

      // Email to the joiner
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

      // Email to the ride creator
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

      // Send emails asynchronously without blocking
      transporter.sendMail(joinerMailOptions, (err, info) => {
        if (err) console.error("Error sending joiner email:", err);
        else console.log("Joiner email sent:", info.response);
      });

      transporter.sendMail(creatorMailOptions, (err, info) => {
        if (err) console.error("Error sending creator email:", err);
        else console.log("Creator email sent:", info.response);
      });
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
