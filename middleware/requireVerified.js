const requireVerified = (req, res, next) => {
  const user = req.user

  if (!user.emailVerified) {
    return res.status(403).json({
      message: "Email verification required",
      emailVerified: user.emailVerified
    })
  }

  next()
}

export default requireVerified
