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
        <p>Hi ${creator.name},</p>
        <p>Your Glide from <b>${ride.source}</b> has been booked.</p>
        <p>Booker: ${taker.name} (${taker.email})</p>
        <p>Booker Contact: ${taker.phone || 'Not Provided'}</p>
        <p>Please get in touch to coordinate the ride details.</p>
        <p>Happy Gliding!</p>
      `
    };

    const takerMail = {
      to: taker.email,
      subject: "Glide Booking Confirmed",
      html: `
        <p>Hi ${taker.name},</p>
        <p>You booked a Glide from <b>${ride.source}</b>.</p>
        <p>Owner: ${creator.name} (${creator.email})</p>
        <p>Owner Contact: ${creator.phone || 'Not Provided'}</p>
        <p>Please get in touch to coordinate the ride details.</p>
        <p>Happy Gliding!</p>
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
    const { userId } = req.params

    const campusTaken = await CampusRide.find({
      taker: userId
    })
      .populate("creator")
      .populate("taker")

    const campusPosted = await CampusRide.find({
      creator: userId,
      taker: { $ne: null }
    })
      .populate("creator")
      .populate("taker")

    const awayTaken = await AwayRide.find({
      members: userId
    })
      .populate("creator")
      .populate("members")

    const awayPosted = await AwayRide.find({
      creator: userId
    })
      .populate("creator")
      .populate("members")

    const taken = [
      ...campusTaken.map(r => ({
        ...r.toObject(),
        glideType: "campus",
        bookedAt: r.updatedAt || r.createdAt
      })),
      ...awayTaken.map(r => ({
        ...r.toObject(),
        glideType: "away",
        bookedAt: r.createdAt
      }))
    ].sort((a, b) => new Date(b.bookedAt) - new Date(a.bookedAt))

    const posted = [
      ...campusPosted.map(r => ({
        ...r.toObject(),
        glideType: "campus",
        bookedAt: r.updatedAt || r.createdAt
      })),
      ...awayPosted.map(r => ({
        ...r.toObject(),
        glideType: "away",
        bookedAt: r.createdAt
      }))
    ].sort((a, b) => new Date(b.bookedAt) - new Date(a.bookedAt))

    res.json({ taken, posted })
  } catch (err) {
    res.status(500).json({
      message: "Server Error",
      error: err.message
    })
  }
})
router.get("/profile/stats/:userId", async (req, res) => {
  try {
    const { userId } = req.params

    const today = new Date()
    today.setHours(23, 59, 59, 999)

    const startDate = new Date()
    startDate.setFullYear(today.getFullYear() - 1)
    startDate.setHours(0, 0, 0, 0)

    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1)

    const campusRides = await CampusRide.find({
      $or: [
        { taker: userId },
        { creator: userId, taker: { $ne: null } }
      ],
      bookedAt: { $ne: null, $gte: startDate, $lte: today }
    })

    const awayRides = await AwayRide.find({
      $or: [
        { creator: userId },
        { members: userId }
      ],
      createdAt: { $gte: startDate, $lte: today }
    })

    let takenMonth = 0
    let postedMonth = 0

    const heatmap = {}

    for (const r of campusRides) {
      const date = r.bookedAt.toISOString().split("T")[0]

      if (!heatmap[date]) heatmap[date] = { taken: 0, posted: 0 }

      const isTaken = r.taker?.toString() === userId
      const isPosted = r.creator?.toString() === userId && r.taker

      if (isTaken) {
        heatmap[date].taken++
        if (r.bookedAt >= startOfMonth) takenMonth++
      }

      if (isPosted) {
        heatmap[date].posted++
        if (r.bookedAt >= startOfMonth) postedMonth++
      }
    }

    for (const r of awayRides) {
      const date = r.createdAt.toISOString().split("T")[0]

      if (!heatmap[date]) heatmap[date] = { taken: 0, posted: 0 }

      const isCreator = r.creator.toString() === userId
      const isMember = r.members.some(m => m.toString() === userId)

      if (isCreator) {
        heatmap[date].posted++
        if (r.createdAt >= startOfMonth) postedMonth++
      }

      if (isMember && !isCreator) {
        heatmap[date].taken++
        if (r.createdAt >= startOfMonth) takenMonth++
      }
    }

    const heatmapArr = Object.entries(heatmap).map(([date, val]) => ({
      date,
      taken: val.taken,
      posted: val.posted
    }))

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
    })
  } catch (err) {
    res.status(500).json({
      message: "Error fetching profile stats",
      error: err.message
    })
  }
})



router.post("/glide-away", async (req, res) => {
  try {
    const {
      source,
      destination,
      date,
      departureTime,
      price,
      totalMembers,
      whatsappGroup,
      creator
    } = req.body

    if (
      !source ||
      !destination ||
      !date ||
      !departureTime ||
      !price ||
      !totalMembers ||
      !creator
    ) {
      return res.status(400).json({
        message: "All required fields must be provided"
      })
    }

    if (totalMembers < 1) {
      return res.status(400).json({
        message: "Total members must be at least 1"
      })
    }

    const newRide = await AwayRide.create({
      source,
      destination,
      date,
      departureTime,
      price,
      totalMembers,
      whatsappGroup: whatsappGroup || null,
      creator,
      members: [creator]
    })

    res.status(201).json({
      message: "Away glide created successfully",
      ride: newRide
    })
  } catch (err) {
    res.status(500).json({
      message: "Server Error",
      error: err.message
    })
  }
})



router.put("/glide-away/join/:rideId", async (req, res) => {
  try {
    const { userId } = req.body
    const { rideId } = req.params

    const ride = await AwayRide.findById(rideId).populate("creator members")
    if (!ride) {
      return res.status(404).json({ message: "Ride not found" })
    }

    if (ride.members.some(m => m._id.toString() === userId)) {
      return res.status(400).json({ message: "User already in this ride" })
    }

    if (ride.members.length >= ride.totalMembers) {
      return res.status(400).json({ message: "This glide is already full" })
    }

    ride.members.push(userId)
    await ride.save()

    const joiner = await User.findById(userId)
    const creator = ride.creator

    if (joiner && creator) {
      const pricePerMember = ride.splitPrice.toFixed(2)

      const formattedDate = new Date(ride.date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
      })

      const formattedTime = new Date(`1970-01-01T${ride.departureTime}`).toLocaleTimeString(
        "en-IN",
        {
          hour: "2-digit",
          minute: "2-digit",
          hour12: true
        }
      )


      const whatsappSection = ride.whatsappGroup
  ? `
      <p>
        <b>WhatsApp Group:</b><br/>
        <a href="${ride.whatsappGroup}" target="_blank">
          Join WhatsApp Group
        </a>
      </p>
    `
  : ""

await Promise.all([
  sendEmail({
    to: joiner.email,
    subject: "You joined a Glide Away",
    html: `
      <p>Hi ${joiner.name},</p>

      <p>
        You joined the Glide Away from <b>${ride.source}</b> to 
        <b>${ride.destination}</b>.
      </p>

      <p>
        <b>Date:</b> ${formattedDate}<br/>
        <b>Departure Time:</b> ${formattedTime}
      </p>

      <p>
        <b>Price per member:</b> ₹${pricePerMember}
      </p>

      ${whatsappSection}

      <p>
        Get in touch with ${creator.name}:<br/>
        Email: ${creator.email}<br/>
        Phone: ${creator.phone || "Not provided"}
      </p>

      <p>Happy Gliding!</p>
    `
  }),

  sendEmail({
    to: creator.email,
    subject: "New member joined your Glide Away",
    html: `
      <p>Hi ${creator.name},</p>

      <p>
        ${joiner.name} joined your Glide Away.
      </p>

      <p>
        <b>Route:</b> ${ride.source} → ${ride.destination}<br/>
        <b>Date:</b> ${formattedDate}<br/>
        <b>Departure Time:</b> ${formattedTime}
      </p>

      <p>
        <b>Members:</b> ${ride.currentMembers} / ${ride.totalMembers}
      </p>

      <p>
        <b>Price per member:</b> ₹${pricePerMember}
      </p>

      ${whatsappSection}

      <p>
        Get in touch with ${joiner.name}:<br/>
        Email: ${joiner.email}<br/>
        Phone: ${joiner.phone || "Not provided"}
      </p>

      <p>Happy Gliding!</p>
    `
  })
])



    }

    res.json({
      message: "Joined ride successfully",
      ride
    })
  } catch (err) {
    res.status(500).json({
      message: "Server Error",
      error: err.message
    })
  }
})




router.get("/glide-away", async (req, res) => {
  try {
    const { source, destination } = req.query

    const rides = await AwayRide.find({
      ...(source && { source: { $regex: new RegExp(`^${source}$`, "i") } }),
      ...(destination && { destination: { $regex: new RegExp(`^${destination}$`, "i") } }),
      $expr: {
        $lt: [{ $size: "$members" }, "$totalMembers"]
      }
    }).populate("creator members", "name email")

    res.json({ rides })
  } catch (err) {
    res.status(500).json({
      message: "Server Error",
      error: err.message
    })
  }
})


export default router;
