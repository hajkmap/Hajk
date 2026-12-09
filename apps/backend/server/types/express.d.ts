// eslint-disable-next-line
import * as express from "express";

declare global {
  namespace Express {
    interface User {
      id: string;
      fullName: string;
      email: string;
    }

    interface Request {
      user?: User;
    }
  }
}
