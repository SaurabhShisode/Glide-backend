import axios from "axios"

export async function sendEmail({ to, subject, html }) {
  try {
    const res = await axios.post(
      "https://api.brevo.com/v3/smtp/email",
      {
        sender: {
          name: "Glide",
          email: "glideforvitb@gmail.com"
        },
        to: [{ email: to }],
        subject,
        htmlContent: html
      },
      {
        headers: {
          "api-key": process.env.BREVO_PASS,
          "Content-Type": "application/json"
        }
      }
    )

    console.log("Brevo API email sent:", res.data)
    return true
  } catch (err) {
    console.error(
      "Brevo API email failed:",
      err.response?.data || err.message
    )
    throw err
  }
}
