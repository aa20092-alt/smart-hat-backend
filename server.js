import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import mongoose from "mongoose";
import dotenv from "dotenv";
import nodemailer from "nodemailer";

import User from "./models/User.js";
import Contact from "./models/Contact.js";
import Hat from "./models/Hat.js";
import Alert from "./models/Alert.js";

dotenv.config();

console.log("Loaded ENV:", {
  EMAIL_USER: process.env.EMAIL_USER,
  EMAIL_FROM: process.env.EMAIL_FROM,
  EMAIL_HOST: process.env.EMAIL_HOST
});

const app = express();
app.use(cors());
app.use(bodyParser.json());

// ------------------------- EMAIL SENDER SETUP -------------------------
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// ---------------------------- MIDDLEWARE ------------------------------
async function getUser(req, res, next) {
  const userId = req.header("x-user-id");
  if (!userId) return res.status(401).json({ message: "Missing user id" });

  try {
    const user = await User.findById(userId);
    if (!user) return res.status(401).json({ message: "Invalid user" });

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid user id" });
  }
}

// ------------------------------ AUTH ---------------------------------
app.post("/api/auth/register", async (req, res) => {
  const { name, email, password, phone } = req.body;

  if (!email || !password)
    return res.status(400).json({ message: "Email and password required" });

  try {
    const existing = await User.findOne({ email });
    if (existing)
      return res.status(400).json({ message: "Email already used" });

    const user = await User.create({ name, email, password, phone });
    res.json({ userId: user._id });
  } catch (err) {
    console.error("REGISTER ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email, password });
    if (!user)
      return res.status(401).json({ message: "Invalid email or password" });

    res.json({ userId: user._id });
  } catch (err) {
    console.error("LOGIN ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// --------------------------- CONTACTS --------------------------------
app.get("/api/contacts", getUser, async (req, res) => {
  const list = await Contact.find({ userId: req.user._id });
  res.json(list);
});

app.post("/api/contacts", getUser, async (req, res) => {
  try {
    const newContact = await Contact.create({
      userId: req.user._id,
      name: req.body.name,
      email: req.body.email,
      phone: req.body.phone
    });

    res.json(newContact);
  } catch (err) {
    console.error("CONTACT CREATE ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.delete("/api/contacts/:id", getUser, async (req, res) => {
  try {
    const deleted = await Contact.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!deleted) return res.status(404).json({ message: "Not found" });

    res.json({ success: true });
  } catch (err) {
    console.error("CONTACT DELETE ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// ------------------------------- HATS --------------------------------
app.get("/api/hats", getUser, async (req, res) => {
  const list = await Hat.find({ userId: req.user._id });
  res.json(list);
});

app.post("/api/hats", getUser, async (req, res) => {
  try {
    const newHat = await Hat.create({
      userId: req.user._id,
      serial: req.body.serial,
      status: "Online",
      battery: Math.floor(Math.random() * 50) + 50,
      lastSeen: Date.now()
    });

    res.json(newHat);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

// -------------------------- ALERTS (EMAIL ONLY) -----------------------
app.post("/api/device/alert", async (req, res) => {
  const { userId, hatSerial, lat, lng } = req.body;

  try {
    const user = await User.findById(userId);
    if (!user) return res.status(400).json({ message: "Unknown user" });

    const hat = await Hat.findOne({ userId, serial: hatSerial });
    if (!hat) return res.status(400).json({ message: "Unknown hat" });

    const contacts = await Contact.find({ userId });

    // --------------------------
    // Custom Link to AlertViewer
    // --------------------------
    const link = `https://marvelous-frangipane-00f245.netlify.app/alert-viewer?lat=36.19&lng=44.01
`;

    // Send email to ALL contacts
    for (const c of contacts) {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: c.email,
        subject: `🚨 ${user.name} Needs Help!`,
        text: `
SOS ALERT!

${user.name} has pressed the emergency button.

Click here to view their LIVE location:
${link}

Stay safe,
Smart Hat System
`
      });
    }

    // Save alert in database
    const alert = await Alert.create({
      userId,
      hatId: hat._id,
      lat,
      lng,
      timestamp: Date.now(),
      status: "Delivered via EMAIL"
    });

    res.json(alert);
  } catch (err) {
    console.error("ALERT ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// --------------------------- START SERVER ----------------------------
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB Connected");

    app.listen(process.env.PORT || 4000, () => {
      console.log("Backend running on http://localhost:4000");
    });
  })
  .catch((err) => console.error("MongoDB Error:", err));
