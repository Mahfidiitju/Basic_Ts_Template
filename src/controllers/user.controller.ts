import { Request, Response } from "express";
import { UserRepository } from "../repositories/user.repository";
import { UserService } from "../services/user.service";
import { successResponse } from "../utils/common/successResponse";

const userRepository = new UserRepository();
const userService = new UserService(userRepository);

export async function createuserHandler(req: Request, res: Response) {
    const userResponse = await userService.create(req.body);
    successResponse(res, "user created successfully", userResponse);
}

export async function findUserByEmailHandler(req: Request, res: Response) {
    const userResponse = await userService.findByEmail(req.params.email);
    successResponse(res, "user found successfully", userResponse);
}

export async function findAllUsersHandler(req: Request, res: Response) {
    console.log("findAllUsersHandler",(req as any).id);
    const userResponse = await userService.findAllUsers();
    successResponse(res, "users found successfully", userResponse);
}

