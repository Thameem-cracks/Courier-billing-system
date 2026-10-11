import dotenv from "dotenv";
import mongoose from "mongoose";

import connectDB from "../src/config/db.js";
import User from "../src/models/User.js";

dotenv.config();

const createSuperAdmin = async () => {
  try {
    await connectDB();

    console.log("");
    console.log("Creating Super Admin...");
    console.log("---------------------------------------");

    const {
      SUPER_ADMIN_NAME,
      SUPER_ADMIN_EMAIL,
      SUPER_ADMIN_MOBILE,
      SUPER_ADMIN_PASSWORD,
    } = process.env;

    if (
      !SUPER_ADMIN_NAME ||
      !SUPER_ADMIN_EMAIL ||
      !SUPER_ADMIN_MOBILE ||
      !SUPER_ADMIN_PASSWORD
    ) {
      throw new Error(
        "Super Admin environment variables are missing."
      );
    }

    const normalizedEmail =
      SUPER_ADMIN_EMAIL.toLowerCase().trim();

    const normalizedMobile =
      SUPER_ADMIN_MOBILE.trim();

    const existingUser = await User.findOne({
      $or: [
        { email: normalizedEmail },
        { mobile: normalizedMobile },
      ],
    });

    if (existingUser) {
      console.log("");
      console.log(
        "Super Admin/User already exists."
      );
      console.log(`Name   : ${existingUser.name}`);
      console.log(`Email  : ${existingUser.email}`);
      console.log(`Role   : ${existingUser.role}`);
      console.log(
        `Status : ${existingUser.approvalStatus}`
      );

      return;
    }

    const superAdmin = await User.create({
      name: SUPER_ADMIN_NAME.trim(),
      email: normalizedEmail,
      mobile: normalizedMobile,
      password: SUPER_ADMIN_PASSWORD,

      role: "SUPER_ADMIN",

      approvalStatus: "APPROVED",

      isActive: true,

      approvedAt: new Date(),
    });

    console.log("");
    console.log("---------------------------------------");
    console.log(
      " Super Admin Created Successfully"
    );
    console.log("---------------------------------------");
    console.log(`Name   : ${superAdmin.name}`);
    console.log(`Email  : ${superAdmin.email}`);
    console.log(`Mobile : ${superAdmin.mobile}`);
    console.log(`Role   : ${superAdmin.role}`);
    console.log(
      `Status : ${superAdmin.approvalStatus}`
    );
    console.log("---------------------------------------");
  } catch (error) {
    console.error("");
    console.error("---------------------------------------");
    console.error(
      " Failed to Create Super Admin"
    );
    console.error("---------------------------------------");

    if (error.code === 11000) {
      console.error(
        "Email or mobile number already exists."
      );
    } else {
      console.error(error.message);
    }
  } finally {
    await mongoose.connection.close();

    console.log("");
    console.log("MongoDB connection closed.");

    process.exit(0);
  }
};

createSuperAdmin();