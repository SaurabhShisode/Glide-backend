import { Resend } from "resend";
import dotenv from "dotenv";
dotenv.config();

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendEmail({ to, subject, html }) {
  try {
    const result = await resend.emails.send({
      from: "Glide Notifications <onboarding@resend.dev>",
      to,
      subject,
      html,
    });

    console.log("Email sent:", result);
    return true;
  } catch (err) {
    console.error("Email error:", err);
    return false;
  }
}
