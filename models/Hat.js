import mongoose from "mongoose";

const hatSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  serial: String,
  status: { type: String, default: "Online" },
  battery: { type: Number, default: 100 },
  lastSeen: { type: Date, default: Date.now }
});

export default mongoose.model("Hat", hatSchema);
