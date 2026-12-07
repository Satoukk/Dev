import { Hono } from 'hono'
import users from "./routes/users";
import dashboard from "./routes/dashboard"
import schedules from "./routes/schedules";

const app = new Hono();

app.route("/api/v1/users",users);
app.route("/api/v1/dashboard",dashboard)
app.route("/api/v1/schedules", schedules);
export default app
