import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";

export default withAuth(
  function middleware(req) {
    const { pathname } = req.nextUrl;
    const role = req.nextauth.token?.role;

    if (pathname.startsWith("/admin") && role !== "admin") {
      return NextResponse.redirect(new URL("/auth/signin?callbackUrl=" + pathname, req.url));
    }
    if (pathname.startsWith("/supplier/dashboard") && role !== "supplier" && role !== "admin") {
      return NextResponse.redirect(new URL("/auth/signin?callbackUrl=" + pathname, req.url));
    }
    if (pathname.startsWith("/buyer/dashboard") && role !== "buyer" && role !== "admin") {
      return NextResponse.redirect(new URL("/auth/signin?callbackUrl=" + pathname, req.url));
    }
    return NextResponse.next();
  },
  {
    secret: process.env.SESSION_SECRET || process.env.NEXTAUTH_SECRET,
    callbacks: {
      // Returning true here just means "let the `middleware` function above
      // decide" — actual authorization happens there so we can redirect to
      // a specific callbackUrl rather than a generic 401.
      authorized: ({ token, req }) => {
        const protectedPaths = ["/admin", "/supplier/dashboard", "/supplier/onboarding", "/buyer/dashboard", "/account"];
        const isProtected = protectedPaths.some((p) => req.nextUrl.pathname.startsWith(p));
        if (!isProtected) return true;
        return !!token;
      },
    },
    pages: {
      signIn: "/auth/signin",
    },
  }
);

export const config = {
  matcher: ["/admin/:path*", "/supplier/dashboard/:path*", "/supplier/onboarding", "/buyer/dashboard/:path*", "/account/:path*"],
};
