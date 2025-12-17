const requireVerified = (req, res, next) => {
  const user = req.user

  if (!user.emailVerified || !user.phoneVerified) {
    return res.status(403).json({
      message: "Verification required",
      emailVerified: user.emailVerified,
      phoneVerified: user.phoneVerified
    })
  }

  next()
}

export default requireVerified
