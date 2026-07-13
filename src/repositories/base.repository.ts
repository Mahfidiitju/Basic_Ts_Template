import {
    Model,
    ModelStatic,
    CreationAttributes,
    WhereOptions
} from 'sequelize';

/**
 * Repository contract
 */
export interface IRepository<T extends Model> {
    findById(id: number): Promise<T | null>;
    findAll(): Promise<T[]>;
    create(data: CreationAttributes<T>): Promise<T>;
    update(id: number, data: Partial<T>): Promise<T | null>;
    delete(whereOptions: WhereOptions<T>): Promise<void>;
}

/**
 * Base Sequelize repository
 */
export abstract class BaseRepository<T extends Model>
    implements IRepository<T> {
    protected readonly model: ModelStatic<T>;

    constructor(model: ModelStatic<T>) {
        this.model = model;
    }

    async findById(id: number): Promise<T | null> {
        return this.model.findByPk(id);
    }

    async findAll(): Promise<T[]> {
        return this.model.findAll();
    }

    async create(data: CreationAttributes<T>): Promise<T> {
        return this.model.create(data);
    }

    async update(id: number, data: Partial<T>): Promise<T | null> {
        const record = await this.model.findByPk(id);

        if (!record) {
            throw new Error(`Record with id ${id} not found`);
        }

        Object.assign(record, data);
        await record.save();

        return record;
    }

    async delete(whereOptions: WhereOptions<T>): Promise<void> {
        const deletedCount = await this.model.destroy({
            where: { ...whereOptions }
        });

        if (deletedCount === 0) {
            throw new Error(
                `Record not found for deletion with options: ${JSON.stringify(whereOptions)}`
            );
        }
    }
}
