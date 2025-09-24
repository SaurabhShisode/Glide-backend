import nodemailer from "nodemailer";
import dotenv from "dotenv";
dotenv.config();

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

async function sendTest() {
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: "shisodesaurabh48@gmail.com",
      subject: "Test Email",
      text: "This is a test email from Glide backend.",
    });
    console.log("✅ Email sent");
  } catch (err) {
    console.error("Email send error:", err);
  }
}

sendTest();
