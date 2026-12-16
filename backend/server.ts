import express from "express";
import menuRoutes from "./routes/menuRoutes";

const app = express();
app.use("/menu", menuRoutes);

app.listen(3000, "127.0.0.1", () => {
  console.log("Open http://127.0.0.1:3000/menu");
});
