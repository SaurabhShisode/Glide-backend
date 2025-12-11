import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.BREVO_HOST,
  port: process.env.BREVO_PORT,
  secure: false,
  auth: {
    user: process.env.BREVO_USER,
    pass: process.env.BREVO_PASS
  }
});

export async function sendEmail({ to, subject, html }) {
  try {
    const info = await transporter.sendMail({
      from: "glideforvitb@gmail.com",
      to,
      subject,
      html
    });

    console.log("Brevo email sent:", info.response);
    return true;
  } catch (err) {
    console.log("Brevo email failed:", err);
    return false;
  }
}
