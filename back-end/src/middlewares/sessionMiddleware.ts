import { Request, Response, NextFunction } from "express";

const ALLOWED_ORIGINS = [
  // Local development
  "http://localhost:5173",   // Vite dev on host
  "http://localhost:7001",   // Docker frontend exposed port
  "http://127.0.0.1:7001",   // sometimes used by browsers
  "http://localhost:7001",   // Some people use this port
  "http://127.0.0.1:7001",   // sometimes used by browsers

  // Docker internal 
  "http://sda-front-end:7001",
  // Document creation service origins
  "http://document-creation-service:8000",  // Docker service name
  "http://localhost:8000", // If running locally

 
  // Production domains (Maybe needed, not sure)
  "https://shellex.sda-cloud.tech",

  //Alvaro's weird dev setup:
  "http://192.168.2.48:7001",
  "http://192.168.2.48:7001"
];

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
    const originHeader = req.headers.origin;
    // if (!originHeader || !ALLOWED_ORIGINS.includes(originHeader)) {
    //   res.status(403).json({ error: "Forbidden: CORS policy violation" });
    //   return;
    // }
    // Allow requests from trusted backend services even without Origin
    const internalServices = ["sda-document-creation", "sda-document-creation:8000"];

    if (!originHeader || originHeader.startsWith("http://document-creation-service")) {
      return next();
    }

    if (!ALLOWED_ORIGINS.includes(originHeader)) {
        res.status(403).json({ error: "Forbidden: CORS policy violation" });
        return; // return void
}


    // allow different host headers in development
    const hostHeader = req.headers.host;
    if (process.env.NODE_ENV === "production") {
      try {
        const url = new URL(originHeader);
        if (url.host !== hostHeader) {
          res.status(403).json({ error: "Forbidden: Host mismatch" });
          return;
        }
      } catch {
        res.status(403).json({ error: "Forbidden: Invalid origin" });
        return;
      }
    }
  }

  next(); 
}