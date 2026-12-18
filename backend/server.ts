import { app } from "./app";

const port = Number(process.env.PORT || 3000);
app.listen(port, process.env.HOST || "0.0.0.0", () => {
  console.log("Restaurant API listening on port " + port);
});
