import { serverConfig } from "../config";
import User from "../db/models/user";
import { createUserDTO } from "../dto/user.dto";
import { UserRepository } from "../repositories/user.repository";
import { generateToken } from "../utils/common/genarateToken";

export interface IUserService {
    create(data: createUserDTO): Promise<User>;
}

export class UserService implements IUserService {
    constructor(private readonly userRepository: UserRepository) {}

    async create(data: createUserDTO): Promise<any> {
        const user = await this.userRepository.create(data);
        const key = this.getSecretKey('user');
        const token = await generateToken({ id: user.id, role: 'user' }, key);
        const { password, ...userWithoutPassword } = user.toJSON();
        return {
            ...userWithoutPassword,
            token
        };
    }

    async findByEmail(email: string): Promise<User | null> {
        try {
            const user = await this.userRepository.findByEmail(email);
            if (!user) {
                throw new Error(`User not found with email: ${email}`);
            }
            return user;
        } catch (error) {
            throw error;
        }
    }


    async findAllUsers(): Promise<User[]> {
        try {
            return this.userRepository.findAll();
        } catch (error) {
            throw error;
        }
    }

    public getSecretKey(role: string): string
    {
        switch (role) {
            case 'admin':
                return serverConfig.ADMIN_ACCESS_TOKEN_SECRET;
            case 'user':
                return serverConfig.USER_ACCESS_TOKEN_SECRET;
            default:
                throw new Error(`Invalid role: ${role}`);
        }
    }
}