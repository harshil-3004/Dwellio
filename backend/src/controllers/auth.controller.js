import catchAsync from '../utils/catchAsync.js';
import * as authService from '../services/auth.service.js';

export const register = catchAsync(async (req, res) => {
  const { name, email, password, avatar } = req.body;
  const result = await authService.register({ name, email, password, avatar });
  res.status(201).json({ success: true, data: result });
});

export const login = catchAsync(async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.login({ email, password });
  res.status(200).json({ success: true, data: result });
});

export const getMe = catchAsync(async (req, res) => {
  const user = await authService.getMe(req.user._id);
  res.status(200).json({ success: true, data: user });
});
