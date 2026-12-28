import express from "express";
import {
  createUser,
  loginUser,
  getUsers,
  updateUser,
  deleteUser,
  forgetPassword,
  createMetaSignUp,
  getMetaSignUp,
  sendMetaMessageLog,
  rechargeMetaWallet,
  getWalletTransactionList,
  uploadMetaFiles
} from "../controllers/user.js";
import { validate } from "../middlewares/validate.js";
import { authenticateJWT } from "../middlewares/authMiddleware.js";
import {
  createUserSchema,
  updateUserSchema,
  forgetPasswordSchema
} from "../validations/userValidation.js";
import { DocUploadV2 } from "../middlewares/multerMiddleware.js";

const router = express.Router();

// Public routes
router.post("/", validate(createUserSchema), createUser);
router.post("/login", loginUser);

// Protected routes
router.get("/", getUsers);
router.put("/", validate(updateUserSchema), updateUser);
router.put('/forgetPassword', validate(forgetPasswordSchema), forgetPassword);
router.delete("/:UserId", authenticateJWT, deleteUser);

// MetaSignup
router.post("/createMetaSignUp", DocUploadV2, createMetaSignUp);
router.post("/sendMetaMessageLog", sendMetaMessageLog);
router.post("/rechargeMetaWallet", rechargeMetaWallet);
router.get("/getMetaSignUp", getMetaSignUp);
router.get("/getWalletTransactionList", getWalletTransactionList);
router.post("/uploadMetaFiles", DocUploadV2, uploadMetaFiles);

export default router;
