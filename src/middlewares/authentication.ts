import { NextFunction, Request, Response } from "express";

const jwt = require("jsonwebtoken");
export const checkLogin = (...allowedSecrets: string[]) => {
    return (req:Request, res:Response, next:NextFunction) => {
        try {
            let token = req.headers["authorization"];
            if (!token) {
                throw new Error("Token not found!");
            }

            let decodedToken = null;
            let valid = false;

            for (const secretKey of allowedSecrets) {
                try {
                    decodedToken = jwt.verify(token, secretKey);
                    valid = true;
                    break;
                } catch (err) {
                    // continue trying next secret
                }
            }

            if (!valid) {
                throw new Error("Unauthorized user");
            }

            (req as any).id = decodedToken.id;
            next();
        } catch (error) {
            throw error;
        }
    };
};
