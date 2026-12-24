import * as userService from "../services/user.service.js";

// GET /api/users/me
export function getMe(req, res) {
  res.status(200).json({
    success: true,
    data: { user: req.user },
  });
}

// PATCH /api/users/me
export async function updateMe(req, res) {
  const user = await userService.updateMe(req.user._id, req.validated.body);

  res.status(200).json({
    success: true,
    data: { user },
  });
}

// PUT /api/users/me/investor-profile
export async function replaceInvestorProfile(req, res) {
  const user = await userService.replaceInvestorProfile(
    req.user._id,
    req.validated.body
  );

  res.status(200).json({
    success: true,
    data: { user },
  });
}
