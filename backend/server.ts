// Load Express and create the server application.
import express from "express";

const app = express();

// Listen for requests on this computer.
app.listen(3000, "127.0.0.1", () => {
  console.log("Open http://127.0.0.1:3000/menu");
});


