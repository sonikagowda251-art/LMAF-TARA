
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../Models/User");

async function checkAdmin() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const users = await User.find({})
      .select("name email role")
      .lean();

    console.log("Registered user roles:");

    users.forEach((user) => {
      console.log({
        name: user.name,
        email: user.email,
        role: user.role,
      });
    });
  } catch (error) {
    console.error("Error:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

checkAdmin();
