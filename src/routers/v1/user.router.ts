import express from 'express';
import { createuserHandler, findAllUsersHandler, findUserByEmailHandler } from '../../controllers/user.controller';
import { userSchema } from '../../validators/user.validator';
import { validateRequestBody } from '../../validators';
import { serverConfig } from '../../config';
import { checkLogin } from '../../middlewares/authentication';


const userRouter = express.Router();

userRouter.post(
    '/', 
    validateRequestBody(userSchema),
    createuserHandler); 

userRouter.get(
    '/:email',
    findUserByEmailHandler);

userRouter.get(
    '/',
    checkLogin(serverConfig.USER_ACCESS_TOKEN_SECRET),
    findAllUsersHandler);

userRouter.get('/mock/:slug', (req, res) => {
    console.log(req.params.slug);
    res.status(200).send('OK');
})

export default userRouter;