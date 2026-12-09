import { Hono } from 'hono'
import users from "./routes/users";
import dashboard from "./routes/dashboard"
import schedules from "./routes/schedules";
import companies from "./routes/companies";

const app = new Hono();

app.route("/api/v1/users",users);
app.route("/api/v1/dashboard",dashboard)
app.route("/api/v1/schedules", schedules);
app.route("/api/v1/companies", companies);
export default app
