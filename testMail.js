import nodemailer from "nodemailer";
import dotenv from "dotenv";
dotenv.config();

console.log("Loaded EMAIL_USER =", process.env.EMAIL_USER);
console.log("Loaded EMAIL_PASS =", process.env.EMAIL_PASS);

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
  logger: true,
  debug: true
});

async function test() {
  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: "shisodesaurabh48@gmail.com",
      subject: "Glide Test Mail",
      text: "Testing Gmail login from backend"
    });

    console.log("Sent OK:", info);
  } catch (err) {
    console.error("FAILED:", err);
  }
}

test();
