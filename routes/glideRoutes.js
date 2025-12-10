import express from "express";
import CampusRide from "../models/CampusRide.js";
import AwayRide from "../models/AwayRide.js";
import User from "../models/User.js";
import { sendEmail } from "../utils/sendEmail.js";

const router = express.Router();



router.put("/glide-campus/book/:rideId", async (req, res) => {
  try {
    console.log("1. Booking route hit");

    const { userId } = req.body;
    const { rideId } = req.params;

    console.log("2. Params received:", { rideId, userId });

    const ride = await CampusRide.findById(rideId).populate("creator taker");
    console.log("3. Ride lookup complete");

    if (!ride) return res.status(404).json({ message: "Ride not found" });

    if (ride.taker) {
      console.log("4. Ride already taken");
      return res.status(400).json({ message: "This Glide is already booked" });
    }

    ride.taker = userId;
    ride.bookedAt = Date.now();
    await ride.save();
    console.log("4. Ride saved successfully");

    const taker = await User.findById(userId);
    const creator = ride.creator;

    console.log("5. User lookup complete");

    if (!taker || !creator) {
      console.log("6. User missing");
      return res.status(500).json({ message: "User info missing" });
    }

    console.log("6. Sending owner email...");
    sendEmail({
      to: creator.email,
      subject: "Your Glide was booked",
      html: `
        <h2>Hi ${creator.name},</h2>
        <p>Your Glide from <b>${ride.source}</b> has been booked.</p>
        <p>Booker: ${taker.name} (${taker.email})</p>
      `
    })
      .then(() => console.log("7. Owner email sent"))
      .catch(err => console.log("7. Owner email failed:", err.message));

    console.log("8. Sending taker email...");
    sendEmail({
      to: taker.email,
      subject: "Glide Booking Confirmed",
      html: `
        <h2>Hi ${taker.name},</h2>
        <p>You booked a Glide from <b>${ride.source}</b>.</p>
        <p>Owner: ${creator.name} (${creator.email})</p>
      `
    })
      .then(() => console.log("9. Taker email sent"))
      .catch(err => console.log("9. Taker email failed:", err.message));

    console.log("10. Sending final response");
    res.json({ message: "Glide booked successfully", ride });

    console.log("11. Booking route finished\n");

  } catch (err) {
    console.log("X. Error occurred:", err.message);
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
