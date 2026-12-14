export type UserRole = "admin" | "member";

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: UserRole | string;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  message: string;
  user: User;
  access_token: string;
  token_type: string;
}

export type OtpPurpose = "signup" | "login";

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface OtpRequestPayload {
  purpose: OtpPurpose;
  email: string;
  full_name?: string;
}

export interface OtpRequestResponse {
  message: string;
  email: string;
  purpose: OtpPurpose;
  expires_in_seconds: number;
  resend_cooldown_seconds: number;
  delivery_mode: "smtp" | "dev_preview";
  dev_preview_otp: string | null;
}

export interface OtpVerifyPayload {
  purpose: OtpPurpose;
  email: string;
  otp: string;
}
