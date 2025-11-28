import { Request, Response, NextFunction } from "express";

const ALLOWED_ORIGINS = [
  // Local development
  "http://localhost:5173",   // Vite dev on host
  "http://localhost:7000",   // Docker frontend exposed port
  "http://127.0.0.1:7000",   // sometimes used by browsers
  "http://localhost:7001",   // Some people use this port
  "http://127.0.0.1:7000",   // sometimes used by browsers

  // Docker internal 
  "http://sda-front-end:7000",
  // Document creation service origins
  "http://document-creation-service:8000",  // Docker service name
  "http://localhost:8000", // If running locally

  // Production domains (Maybe needed, not sure)
  "https://shellex.sda-cloud.tech",

  // Staging domain
  "https://staging.sda-cloud.tech",

  //Alvaro's weird dev setup:
  "http://192.168.2.48:7000",
  "http://192.168.2.48:7000"
];

// Helper function to validate origin for non-GET requests
function validateOrigin(originHeader: string | undefined, hostHeader: string | undefined, res: Response): boolean {
  // Allow internal services
  if (!originHeader || originHeader.startsWith("http://document-creation-service")) {
    return true;
  }

  // Check if origin is allowed
  if (!ALLOWED_ORIGINS.includes(originHeader)) {
    res.status(403).json({ error: "Forbidden: CORS policy violation" });
    return false;
  }

  // Validate host header in production
  if (process.env.NODE_ENV === "production") {
    try {
      const url = new URL(originHeader);
      if (url.host !== hostHeader) {
        res.status(403).json({ error: "Forbidden: Host mismatch" });
        return false;
      }
    } catch {
      res.status(403).json({ error: "Forbidden: Invalid origin" });
      return false;
    }
  }

  return true;
}

export function sessionCookieMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (req.path === "/" || req.path === "/health") {
    return next();
  }

  if (req.method === "GET") {
    const token = req.cookies["session"] ?? null;
    if (token) {
      res.cookie("session", token, {
        httpOnly: true,
        path: "/",
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 30 * 1000, 
      });
    }
  } else {
    if (!validateOrigin(req.headers.origin, req.headers.host, res)) {
      return;
    }
  }

  next(); 
}