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

const menu: MenuItem[] = [
  { id: 1, name: "Beef Burger", category: "Burgers", description: "Beef, lettuce and tomato", price: 85, image: "burger.jpg" },
  { id: 2, name: "Lemonade", category: "Drinks", description: "Fresh lemon and mint", price: 25, image: "lemonade.jpg" }
];

app.get("/menu", (req, res) => {
  res.json(menu);
});

// Listen for requests on this computer.
app.listen(3000, "127.0.0.1", () => {
  console.log("Open http://127.0.0.1:3000/menu");
});


