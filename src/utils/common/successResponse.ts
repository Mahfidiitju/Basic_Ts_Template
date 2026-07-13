import { Response } from "express";
import { StatusCodes } from "http-status-codes";

export function successResponse(res: Response, message: string, data: any) {
    res.status(StatusCodes.OK).json({
        message: message,
        data: data,
        success: true,
    })
}