import mongoose from "mongoose";

const alertSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  hatId: { type: mongoose.Schema.Types.ObjectId, ref: "Hat" },
  lat: Number,
  lng: Number,
  timestamp: { type: Date, default: Date.now },
  status: { type: String, default: "Delivered to contacts (simulated)" }
});

export default mongoose.model("Alert", alertSchema);
