import express from "express"
import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import User from "../models/User.js"
import admin from "../src/firebaseAdmin.js"
import { sendEmail } from "../utils/sendEmail.js"
import authMiddleware from "../middleware/authMiddleware.js"

const router = express.Router()
const isVitEmail = (email) =>
  email?.toLowerCase().endsWith("@vitbhopal.ac.in")

const generateToken = (user) => {
  return jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" })
}


router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body

    if (!email || !password || !name) {
      return res.status(400).json({ message: "All fields are required" })
    }

    if (!isVitEmail(email)) {
      return res.status(400).json({
        message: "Only VIT Bhopal email IDs (@vitbhopal.ac.in) are allowed"
      })
    }

    const existing = await User.findOne({ email })
    if (existing) {
      return res.status(400).json({ message: "User already exists" })
    }

    const hashed = await bcrypt.hash(password, 10)

    const user = await User.create({
      name,
      email,
      password: hashed,
      emailVerified: false,
      phoneVerified: false
    })

    res.json({
      token: generateToken(user),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        glidePoints: user.glidePoints,
        tags: user.tags,
        emailVerified: user.emailVerified,
        phoneVerified: user.phoneVerified
      }
    })
  } catch (err) {
    console.error("Register error:", err)
    res.status(500).json({ message: "Server error" })
  }
})


router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body

    const user = await User.findOne({ email })
    if (!user) {
      return res.status(400).json({ message: "User not found" })
    }

    const isMatch = await bcrypt.compare(password, user.password)
    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" })
    }

    res.json({
      token: generateToken(user),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        glidePoints: user.glidePoints,
        tags: user.tags,
        emailVerified: user.emailVerified,
        phoneVerified: user.phoneVerified
      }
    })
  } catch (err) {
    res.status(500).json({ message: "Server error" })
  }
})


router.post("/google", async (req, res) => {
  try {
    const { idToken } = req.body

    if (!idToken) {
      return res.status(400).json({ message: "No ID token provided" })
    }

    const decoded = await admin.auth().verifyIdToken(idToken)

    if (!decoded.email || !isVitEmail(decoded.email)) {
      return res.status(403).json({
        message: "Only VIT Bhopal Google accounts are allowed"
      })
    }

    let user = await User.findOne({ email: decoded.email })

    if (!user) {
      user = await User.create({
        name: decoded.name || decoded.email.split("@")[0],
        email: decoded.email,
        password: await bcrypt.hash("google_auth", 10),
        emailVerified: true,
        phoneVerified: false
      })
    }

    res.json({
      token: generateToken(user),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        glidePoints: user.glidePoints,
        tags: user.tags,
        emailVerified: user.emailVerified,
        phoneVerified: user.phoneVerified
      }
    })
  } catch (err) {
    console.error("Google auth error:", err)
    res.status(400).json({ message: "Google authentication failed" })
  }
})



router.post("/send-email-verification", authMiddleware, async (req, res) => {
  try {
    const user = req.user   

    if (user.emailVerified) {
      return res.status(400).json({ message: "Email already verified" })
    }

    const token = jwt.sign(
      { userId: user._id },
      process.env.EMAIL_VERIFY_SECRET,
      { expiresIn: "15m" }
    )

    const link = `${process.env.FRONTEND_URL}/verify-email?token=${token}`

    await sendEmail({
      to: user.email,
      subject: "Verify your Glide account",
      html: `
        <p>Please verify your email by clicking the link below:</p>
        <a href="${link}">Verify Email</a>
        <p>This link will expire in 15 minutes.</p>
        <p>Happy Gliding!</p>
      `
    })

    res.json({ message: "Verification email sent" })
  } catch (err) {
    console.error("EMAIL ERROR:", err)
    res.status(500).json({ message: "Failed to send verification email" })
  }
})





router.get("/verify-email", async (req, res) => {
  try {
    const { token } = req.query

    if (!token) {
      return res.status(400).json({ message: "Token missing" })
    }

    const decoded = jwt.verify(token, process.env.EMAIL_VERIFY_SECRET)

    await User.findByIdAndUpdate(decoded.userId, {
      emailVerified: true
    })

    return res.json({ success: true })
  } catch (err) {
    return res.status(400).json({
      success: false,
      message: "Invalid or expired token"
    })
  }
})




router.post("/verify-phone", authMiddleware, async (req, res) => {
  try {
    const { firebaseToken } = req.body

    const decoded = await admin.auth().verifyIdToken(firebaseToken)

    if (!decoded.phone_number) {
      return res.status(400).json({ message: "Phone verification failed" })
    }

    const user = req.user   

    user.phoneVerified = true
    user.phone = decoded.phone_number
    await user.save()

    res.json({
      message: "Phone verified successfully",
      phone: user.phone
    })
  } catch (err) {
    console.error("PHONE VERIFY ERROR:", err)
    res.status(400).json({ message: "Phone verification failed" })
  }
})
router.post("/save-phone", authMiddleware, async (req, res) => {
  try {
    const { phone } = req.body
    const user = req.user

    if (!phone) {
      return res.status(400).json({ message: "Phone number required" })
    }

    user.phone = phone
    await user.save()

    res.json({ message: "Phone number saved", phone })
  } catch {
    res.status(500).json({ message: "Failed to save phone number" })
  }
})

router.get("/me", authMiddleware, async (req, res) => {
  res.json({
    id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    emailVerified: req.user.emailVerified,
    phone: req.user.phone
  })
})


export default router
