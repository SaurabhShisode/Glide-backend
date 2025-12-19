import nodemailer from "nodemailer"

const transporter = nodemailer.createTransport({
  host: process.env.BREVO_HOST,
  port: Number(process.env.BREVO_PORT),
  secure: Number(process.env.BREVO_PORT) === 465,
  requireTLS: true,
  auth: {
    user: process.env.BREVO_USER,
    pass: process.env.BREVO_PASS
  }
})

export async function sendEmail({ to, subject, html }) {
  try {
    await transporter.verify()

    const info = await transporter.sendMail({
      from: "Glide <glideforvitb@gmail.com>",
      to,
      subject,
      html
    })

    console.log("Brevo email sent:", info.messageId)
    return true
  } catch (err) {
    console.error("Brevo email failed:", err)
    throw err
  }
}
