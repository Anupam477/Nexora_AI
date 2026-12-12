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

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}
