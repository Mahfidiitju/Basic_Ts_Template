import { serverConfig } from "../../config";

const jwt = require('jsonwebtoken');

export const generateToken = (payload: any, key: string) => {
    return jwt.sign(payload, key, { expiresIn: serverConfig.JWT_EXPIRY });
}