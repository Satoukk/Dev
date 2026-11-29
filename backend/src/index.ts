import { Hono } from 'hono'
import users from "./routes/users";

const app = new Hono();

app.route("/api/v1/users",users);

export default app
