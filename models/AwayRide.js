import mongoose from "mongoose"

const awayRideSchema = new mongoose.Schema(
  {
    source: {
      type: String,
      required: true
    },

    destination: {
      type: String,
      required: true
    },

    date: {
      type: String,
      required: true
    },

    departureTime: {
      type: String,
      required: true
    },

    price: {
      type: Number,
      required: true
    },

    totalMembers: {
      type: Number,
      required: true,
      min: 1
    },

    whatsappGroup: {
      type: String,
      default: null
    },

    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      }
    ],

    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
)

awayRideSchema.virtual("currentMembers").get(function () {
  return this.members ? this.members.length : 0
})

awayRideSchema.virtual("availableSeats").get(function () {
  return this.totalMembers - (this.members?.length || 0)
})

awayRideSchema.virtual("splitPrice").get(function () {
  if (!this.members || this.members.length === 0) return this.price
  return this.price / this.members.length
})

export default mongoose.model("AwayRide", awayRideSchema)
