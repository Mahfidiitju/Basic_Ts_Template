import User from '../db/models/user';
import { BaseRepository, IRepository } from './base.repository';


export interface IUserRepository extends IRepository<User> {
    findByEmail(email: string): Promise<User | null>;
}


export class UserRepository extends BaseRepository<User> implements IUserRepository {
    constructor() {
        super(User);
    }

    async findByEmail(email: string): Promise<User | null> {
        return this.model.findOne({
            where: { email }
        });
    }
    

}
