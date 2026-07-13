import express from 'express';

const pingRouter = express.Router();


pingRouter.get('/health', (req, res) => {
    res.status(200).send('OK');
});

export default pingRouter;