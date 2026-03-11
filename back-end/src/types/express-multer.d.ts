import type { File as MulterFile } from 'multer';
import "express-session";

declare global {
  namespace Express {
    interface Request {
      file?: MulterFile;
      files?: MulterFile[];
    }
  }
}

declare module "express-session" {
  interface SessionData {
    user: {
      id: number;
      email: string;
      username: string;
      role: string;

    };
  }
}

export type { MulterFile };