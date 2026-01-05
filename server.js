import dotenv from "dotenv";
dotenv.config();

import express from "express";
import mongoose from "mongoose";
import cors from "cors";

import authRoutes from "./routes/auth.js";
import glideRoutes from "./routes/glideRoutes.js";




const app = express();


const allowedOrigins = [
  "https://glide-ruddy.vercel.app",
  "http://localhost:5173",
  "http://localhost:3000"
]

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true)
      } else {
        callback(new Error("Not allowed by CORS"))
      }
    },
    credentials: true,
    allowedHeaders: ["Content-Type", "x-auth-token"],
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
  })
)

app.use(express.json());


app.use("/api/auth", authRoutes);
app.use("/api", glideRoutes);  


mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log("✅ MongoDB connected"))
.catch((err) => console.error("❌ MongoDB Connection Error:", err));


app.get("/", (req, res) => {
  res.send("Glide Backend is running 🚀");
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
