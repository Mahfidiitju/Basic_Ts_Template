import { z } from "zod";
const bangladeshiPhoneNumberRegex = /^(?:\+880|01)[3-9]\d{8}$/;
export const userSchema = z.object({
    name : z.string().min(1),
    email : z.string().min(1).email(),
    phone : z.string().regex(bangladeshiPhoneNumberRegex,
        {
            message : "Invalid Bangladeshi phone number"
        }
    ),
    password : z.string().min(6)
});