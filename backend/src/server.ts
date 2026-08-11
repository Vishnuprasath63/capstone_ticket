import app from "./app.js";
import { connectDB } from "./config/Team_01/db.js";
import { env } from "./config/Team_01/env.js";
import { bootstrap } from "./config/Team_01/bootstrap.js";

const startServer = async () => {
  try {
    await connectDB();

    await bootstrap();

    app.listen(env.PORT, () => {
      console.log(`Server is running on port ${env.PORT}`);
    });

  } catch (error) {
    console.error("Error starting the server:", error);
    process.exit(1);
  }
};

startServer();