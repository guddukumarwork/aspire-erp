import { NextResponse } from "next/server";
import { COMPANY_LOCATION_COOKIE } from "@/constants/company-location";
import { SESSION_COOKIE_NAME } from "@/lib/auth/auth";

export async function POST() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  response.cookies.set(COMPANY_LOCATION_COOKIE, "", {
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}
