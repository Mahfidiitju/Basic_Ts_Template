import { QueryInterface } from "sequelize"

export default{
  async up (queryInterface: QueryInterface) {
    await queryInterface.sequelize.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      phone VARCHAR(255) NOT NULL,
      password VARCHAR(255) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );`)
  },
  async down (queryInterface: QueryInterface) {
    await queryInterface.sequelize.query(`
    DROP TABLE IF EXISTS users;`)
  }
}