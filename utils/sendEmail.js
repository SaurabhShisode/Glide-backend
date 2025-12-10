import { transporter } from "./transporter.js";

export async function sendEmail({ to, subject, html }) {
  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to,
      subject,
      html,
    });

    console.log("Email sent:", info.response);
    return true;

  } catch (error) {
    console.error("Email sending failed:", error);
    return false;
  }
}
