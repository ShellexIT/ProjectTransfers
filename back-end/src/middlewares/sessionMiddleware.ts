import { Request, Response, NextFunction } from "express";

const ALLOWED_ORIGINS = [
  // Docker internal
  "http://sda-front-end:7000",

  // Document creation service origins
  "http://document-creation-service:8000",
  "http://localhost:8000",
  // Front-end dev server
  "http://localhost:5173",

  // Production/Staging
  "https://shellex.sda-cloud.tech",
  "https://staging.sda-cloud.tech",
];

function isPrivateLanHostname(hostname: string): boolean {
  // localhost / loopback
  if (hostname === "localhost" || hostname === "127.0.0.1") return true;

  // RFC1918 private ranges
  // 10.0.0.0/8
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;

  // 172.16.0.0/12 (172.16.0.0 - 172.31.255.255)
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;

  // 192.168.0.0/16
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true;

  return false;
}

function isLocalOrPrivateLanOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return isPrivateLanHostname(url.hostname);
  } catch {
    return false;
  }
}

// Helper function to validate origin for non-GET requests
function validateOrigin(
  originHeader: string | undefined,
  hostHeader: string | undefined,
  res: Response
): boolean {
  // Allow internal service calls / same-origin / server-to-server calls with no Origin
  if (!originHeader || originHeader.startsWith("http://document-creation-service")) {
    return true;
  }

  // Allow ANY private LAN / localhost origins (any port, http/https)
  // In production we still require host validation, so only short  docker compose -f docker-compose.test.yml run --rm sda-back-end-testduction environments.
  if (isLocalOrPrivateLanOrigin(originHeader)) {
    if (process.env.NODE_ENV !== "production") return true;
    // otherwise fall through so host validation below will run
  }

  // Otherwise require allowlist
  if (!ALLOWED_ORIGINS.includes(originHeader)) {
    res.status(403).json({ error: "Forbidden: CORS policy violation" });
    return false;
  }

  // Validate host header in production (not applied to private LAN; returned above)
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

export function sessionCookieMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.path === "/" || req.path === "/health") return next();

  if (req.method === "GET") {
    const token = req.cookies["session"] ?? null;

    if (token) {
      res.cookie("session", token, {
        httpOnly: true,
        path: "/",
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 30 * 1000, // 30 days
      });
    }
  } else {
    if (!validateOrigin(req.headers.origin, req.headers.host, res)) return;
  }

  next();
}