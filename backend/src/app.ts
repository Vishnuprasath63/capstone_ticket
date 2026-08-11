import express from 'express';
import authRoutes from "./routes/Team_01/authRoutes.js"
import userRoutes from "./routes/Team_01/userRoutes.js"
const app = express();


app.use(express.json());
app.use("/auth",authRoutes);
app.use("/users",userRoutes);

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Backend is running 🚀",
  });
});
export default app;