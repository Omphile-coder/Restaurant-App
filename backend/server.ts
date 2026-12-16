// Load Express and create the server application.
import express from "express";

const app = express();

// Each object in this array represents one menu item.
type MenuItem = {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  image: string;
};

// Listen for requests on this computer.
app.listen(3000, "127.0.0.1", () => {
  console.log("Open http://127.0.0.1:3000/menu");
});


