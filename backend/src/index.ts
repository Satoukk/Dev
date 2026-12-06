import { Hono } from 'hono'
import users from "./routes/users";
import dashboard from "./routes/dashboard"

const app = new Hono();

app.route("/api/v1/users",users);
app.route("/api/v1/dashboard",dashboard)
export default app
